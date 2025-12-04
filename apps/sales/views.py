"""
Sales views
"""

from rest_framework import viewsets, status, serializers
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from drf_spectacular.utils import extend_schema, extend_schema_view
from django.db.models import Sum, Count, Q
from django.utils import timezone
from datetime import timedelta, datetime

from .models import Sale
from .serializers import (
    SaleSerializer, SaleSyncSerializer, DailySummarySerializer,
    WeeklySummarySerializer
)
from apps.users.models import AuditLog
from apps.products.models import StockLevel


@extend_schema_view(
    list=extend_schema(description="List all sales", tags=["Sales"]),
    retrieve=extend_schema(description="Get sale details", tags=["Sales"]),
    create=extend_schema(description="Create new sale", tags=["Sales"]),
)
class SaleViewSet(viewsets.ModelViewSet):
    """ViewSet for Sale CRUD operations"""
    
    queryset = Sale.objects.filter(is_voided=False)
    serializer_class = SaleSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['branch', 'product', 'attendant', 'payment_type']
    ordering_fields = ['sale_date', 'total_price']
    ordering = ['-sale_date']
    http_method_names = ['get', 'post', 'delete']
    
    def get_queryset(self):
        """Filter sales by user's branch"""
        user = self.request.user
        queryset = Sale.objects.filter(is_voided=False)
        
        # Filter by period if provided
        period_param = self.request.query_params.get('period')
        if period_param:
            today = timezone.now().date()
            if period_param == 'today':
                queryset = queryset.filter(sale_date__date=today)
            elif period_param == 'yesterday':
                yesterday = today - timedelta(days=1)
                queryset = queryset.filter(sale_date__date=yesterday)
            elif period_param == 'weekly':
                # Get sales from the last 7 days
                start_date = today - timedelta(days=7)
                queryset = queryset.filter(sale_date__date__gte=start_date)
            elif period_param == 'monthly':
                # Get sales from the last 30 days
                start_date = today - timedelta(days=30)
                queryset = queryset.filter(sale_date__date__gte=start_date)
            elif period_param == 'quarterly':
                # Get sales from the last 90 days (quarter)
                start_date = today - timedelta(days=90)
                queryset = queryset.filter(sale_date__date__gte=start_date)
            elif period_param == 'half_year':
                # Get sales from the last 180 days (6 months)
                start_date = today - timedelta(days=180)
                queryset = queryset.filter(sale_date__date__gte=start_date)
            elif period_param == 'yearly':
                # Get sales from the last 365 days (year)
                start_date = today - timedelta(days=365)
                queryset = queryset.filter(sale_date__date__gte=start_date)
        
        # Filter by date if provided (overrides period)
        date_param = self.request.query_params.get('date')
        if date_param:
            try:
                date = datetime.strptime(date_param, '%Y-%m-%d').date()
                queryset = queryset.filter(sale_date__date=date)
            except ValueError:
                pass
        
        if user.role == 'owner':
            # Owners see all sales for their branches
            return queryset.filter(branch__owner=user)
        else:
            # Attendants only see their branch's sales
            if user.branch:
                return queryset.filter(branch=user.branch)
            return queryset.none()
    
    def perform_destroy(self, instance):
        """Void sale instead of deleting (only within 1 hour)"""
        # Check if sale is within 1 hour
        time_diff = timezone.now() - instance.sale_date
        if time_diff > timedelta(hours=1):
            raise serializers.ValidationError("Cannot void sale after 1 hour")
        
        # Void the sale
        instance.is_voided = True
        instance.save()
        
        # Restore stock
        try:
            stock = StockLevel.objects.get(
                branch=instance.branch,
                product=instance.product
            )
            stock.quantity += instance.quantity
            stock.save()
        except StockLevel.DoesNotExist:
            pass
        
        # Create audit log
        AuditLog.objects.create(
            user=self.request.user,
            action='delete',
            table_name='sales',
            record_id=instance.id,
            details={
                'product': instance.product.name,
                'quantity': instance.quantity,
                'total_price': float(instance.total_price),
                'reason': 'voided'
            }
        )
    
    @extend_schema(
        description="Get today's sales total for current user's branch",
        tags=["Sales"],
        responses={200: {"type": "object", "properties": {"total": {"type": "number"}}}}
    )
    @action(detail=False, methods=['get'])
    def today_total(self, request):
        """Get today's sales total"""
        user = request.user
        today = timezone.now().date()
        
        queryset = Sale.objects.filter(
            sale_date__date=today,
            is_voided=False
        )
        
        if user.role == 'attendant' and user.branch:
            queryset = queryset.filter(branch=user.branch)
        elif user.role == 'owner':
            queryset = queryset.filter(branch__owner=user)
        
        total = queryset.aggregate(total=Sum('total_price'))['total'] or 0
        count = queryset.count()
        
        return Response({
            'total': float(total),
            'count': count,
            'date': str(today)
        })
    
    @extend_schema(
        description="Get recent sales (last 5)",
        tags=["Sales"],
        responses={200: SaleSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def recent(self, request):
        """Get recent sales"""
        queryset = self.filter_queryset(self.get_queryset())[:5]
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        description="Get current user's sales history with optional date filtering",
        tags=["Sales"],
        responses={200: SaleSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def my_sales(self, request):
        """Get sales made by current user"""
        user = request.user
        
        # Base queryset - only sales by this user
        queryset = Sale.objects.filter(
            attendant=user,
            is_voided=False
        ).select_related('product', 'branch')
        
        # Date range filtering
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        
        if start_date:
            try:
                start = datetime.strptime(start_date, '%Y-%m-%d').date()
                queryset = queryset.filter(sale_date__date__gte=start)
            except ValueError:
                pass
        
        if end_date:
            try:
                end = datetime.strptime(end_date, '%Y-%m-%d').date()
                queryset = queryset.filter(sale_date__date__lte=end)
            except ValueError:
                pass
        
        # Search by product name
        search = request.query_params.get('search')
        if search:
            queryset = queryset.filter(product__name__icontains=search)
        
        # Order by most recent first
        queryset = queryset.order_by('-sale_date')
        
        # Calculate summary stats
        summary = queryset.aggregate(
            total_revenue=Sum('total_price'),
            total_items=Sum('quantity'),
            total_transactions=Count('id')
        )
        
        serializer = self.get_serializer(queryset, many=True)
        
        return Response({
            'sales': serializer.data,
            'summary': {
                'total_revenue': float(summary['total_revenue'] or 0),
                'total_items': summary['total_items'] or 0,
                'total_transactions': summary['total_transactions'] or 0
            }
        })
    
    @extend_schema(
        description="Export current user's sales to CSV",
        tags=["Sales"],
        responses={200: {"type": "string", "format": "binary"}}
    )
    @action(detail=False, methods=['get'])
    def export_my_sales(self, request):
        """Export user's sales history as CSV"""
        import csv
        from django.http import HttpResponse
        
        user = request.user
        
        # Get sales with same filtering as my_sales
        queryset = Sale.objects.filter(
            attendant=user,
            is_voided=False
        ).select_related('product', 'branch')
        
        # Apply date filters
        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        
        if start_date:
            try:
                start = datetime.strptime(start_date, '%Y-%m-%d').date()
                queryset = queryset.filter(sale_date__date__gte=start)
            except ValueError:
                pass
        
        if end_date:
            try:
                end = datetime.strptime(end_date, '%Y-%m-%d').date()
                queryset = queryset.filter(sale_date__date__lte=end)
            except ValueError:
                pass
        
        # Search filter
        search = request.query_params.get('search')
        if search:
            queryset = queryset.filter(product__name__icontains=search)
        
        queryset = queryset.order_by('-sale_date')
        
        # Create CSV response
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="my_sales_{timezone.now().strftime("%Y%m%d_%H%M%S")}.csv"'
        
        writer = csv.writer(response)
        writer.writerow(['Date', 'Time', 'Product', 'Quantity', 'Unit Price', 'Total', 'Payment Type'])
        
        for sale in queryset:
            writer.writerow([
                sale.sale_date.strftime('%Y-%m-%d'),
                sale.sale_date.strftime('%H:%M:%S'),
                sale.product.name,
                sale.quantity,
                f'{sale.unit_price:.2f}',
                f'{sale.total_price:.2f}',
                sale.payment_type.upper()
            ])
        
        return response


@extend_schema(
    description="Batch sync offline sales",
    tags=["Sync"],
    request=SaleSyncSerializer,
    responses={200: {"type": "object"}}
)
@api_view(['POST'])
@permission_classes([IsAuthenticated])
def sync_sales(request):
    """Batch sync sales from offline storage"""
    serializer = SaleSyncSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    
    result = serializer.save()
    
    return Response({
        'created_count': len(result['created']),
        'error_count': len(result['errors']),
        'errors': result['errors']
    }, status=status.HTTP_200_OK)


@extend_schema(
    description="Get today's dashboard summary",
    tags=["Dashboard"],
    responses={200: DailySummarySerializer}
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_today(request):
    """Get today's sales summary"""
    user = request.user
    today = timezone.now().date()
    
    queryset = Sale.objects.filter(
        sale_date__date=today,
        is_voided=False
    )
    
    if user.role == 'owner':
        queryset = queryset.filter(branch__owner=user)
    elif user.branch:
        queryset = queryset.filter(branch=user.branch)
    
    # Calculate summary
    summary = queryset.aggregate(
        total_sales=Sum('total_price'),
        total_items=Sum('quantity'),
        transaction_count=Count('id'),
        cash_sales=Sum('total_price', filter=Q(payment_type='cash')),
        momo_sales=Sum('total_price', filter=Q(payment_type='momo'))
    )
    
    # Calculate percentages
    total = float(summary['total_sales'] or 0)
    cash = float(summary['cash_sales'] or 0)
    momo = float(summary['momo_sales'] or 0)
    cash_percentage = (cash / total * 100) if total > 0 else 0
    momo_percentage = (momo / total * 100) if total > 0 else 0
    
    # Get top products
    top_products = []
    for product in queryset.values(
        'product_id',
        'product__name'
    ).annotate(
        quantity_sold=Sum('quantity'),
        total_revenue=Sum('total_price')
    ).order_by('-quantity_sold')[:5]:
        top_products.append({
            'product_id': product['product_id'],
            'product_name': product['product__name'],
            'quantity_sold': product['quantity_sold'],
            'total_revenue': float(product['total_revenue'] or 0)
        })
    
    return Response({
        'date': str(today),
        'total_sales': total,
        'items_sold': summary['total_items'] or 0,
        'cash_sales': cash,
        'momo_sales': momo,
        'cash_percentage': cash_percentage,
        'momo_percentage': momo_percentage,
        'transaction_count': summary['transaction_count'],
        'top_products': top_products
    })


@extend_schema(
    description="Get weekly dashboard summary",
    tags=["Dashboard"],
    responses={200: WeeklySummarySerializer}
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_week(request):
    """Get weekly sales summary"""
    user = request.user
    today = timezone.now().date()
    week_ago = today - timedelta(days=7)
    
    queryset = Sale.objects.filter(
        sale_date__date__gte=week_ago,
        sale_date__date__lte=today,
        is_voided=False
    )
    
    if user.role == 'owner':
        queryset = queryset.filter(branch__owner=user)
    elif user.branch:
        queryset = queryset.filter(branch=user.branch)
    
    # Calculate summary
    summary = queryset.aggregate(
        total_sales=Sum('total_price'),
        total_items=Sum('quantity'),
        transaction_count=Count('id'),
        cash_sales=Sum('total_price', filter=Q(payment_type='cash')),
        momo_sales=Sum('total_price', filter=Q(payment_type='momo'))
    )
    
    # Calculate percentages
    total = float(summary['total_sales'] or 0)
    cash = float(summary['cash_sales'] or 0)
    momo = float(summary['momo_sales'] or 0)
    cash_percentage = (cash / total * 100) if total > 0 else 0
    momo_percentage = (momo / total * 100) if total > 0 else 0
    
    # Get daily breakdown
    daily_breakdown = []
    for i in range(7):
        day = today - timedelta(days=i)
        day_sales = queryset.filter(sale_date__date=day).aggregate(
            total=Sum('total_price'),
            count=Count('id')
        )
        daily_breakdown.append({
            'date': str(day),
            'total_sales': float(day_sales['total'] or 0),
            'count': day_sales['count']
        })
    
    # Reverse to show oldest to newest
    daily_breakdown.reverse()
    
    # Get top products
    top_products = []
    for product in queryset.values(
        'product_id',
        'product__name'
    ).annotate(
        quantity_sold=Sum('quantity'),
        total_revenue=Sum('total_price')
    ).order_by('-quantity_sold')[:5]:
        top_products.append({
            'product_id': product['product_id'],
            'product_name': product['product__name'],
            'quantity_sold': product['quantity_sold'],
            'total_revenue': float(product['total_revenue'] or 0)
        })
    
    return Response({
        'start_date': str(week_ago),
        'end_date': str(today),
        'total_sales': total,
        'items_sold': summary['total_items'] or 0,
        'cash_sales': cash,
        'momo_sales': momo,
        'cash_percentage': cash_percentage,
        'momo_percentage': momo_percentage,
        'transaction_count': summary['transaction_count'],
        'daily_breakdown': daily_breakdown,
        'top_products': top_products
    })


@extend_schema(
    description="Get branch-specific statistics",
    tags=["Dashboard"]
)
@api_view(['GET'])
@permission_classes([IsAuthenticated])
def dashboard_branch(request, branch_id):
    """Get branch-specific statistics"""
    user = request.user
    
    # Check permissions
    if user.role == 'attendant' and str(user.branch_id) != branch_id:
        return Response(
            {'error': 'You do not have permission to view this branch'},
            status=status.HTTP_403_FORBIDDEN
        )
    
    today = timezone.now().date()
    queryset = Sale.objects.filter(
        branch_id=branch_id,
        sale_date__date=today,
        is_voided=False
    )
    
    summary = queryset.aggregate(
        total_sales=Sum('total_price'),
        total_items=Sum('quantity'),
        transaction_count=Count('id')
    )
    
    return Response({
        'date': str(today),
        'branch_id': branch_id,
        'total_sales': float(summary['total_sales'] or 0),
        'total_items': summary['total_items'] or 0,
        'transaction_count': summary['transaction_count']
    })
