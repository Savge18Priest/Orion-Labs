"""
Product views
"""

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters
from drf_spectacular.utils import extend_schema, extend_schema_view
from django.db.models import Q
from difflib import SequenceMatcher

from .models import Product, StockLevel
from .serializers import (
    ProductSerializer, StockLevelSerializer,
    StockUpdateSerializer, ProductWithStockSerializer,
    ProductCreateSerializer
)
from apps.users.models import AuditLog


@extend_schema_view(
    list=extend_schema(description="List all products", tags=["Products"]),
    retrieve=extend_schema(description="Get product details", tags=["Products"]),
    create=extend_schema(description="Create new product", tags=["Products"]),
)
class ProductViewSet(viewsets.ModelViewSet):
    """ViewSet for Product management"""
    
    queryset = Product.objects.filter(is_active=True)
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['category', 'is_active']
    search_fields = ['name', 'category']
    ordering_fields = ['name', 'price', 'created_at']
    ordering = ['name']
    http_method_names = ['get', 'post', 'patch', 'delete']
    
    def get_queryset(self):
        """Filter products by user's branch"""
        user = self.request.user
        queryset = Product.objects.filter(is_active=True)
        
        if user.role == 'owner':
            # Owners see all products for their branches
            return queryset.filter(branch__owner=user)
        else:
            # Attendants only see their branch's products
            if user.branch:
                return queryset.filter(branch=user.branch)
            return queryset.none()
    
    def get_serializer_class(self):
        """Return appropriate serializer"""
        if self.action == 'with_stock':
            return ProductWithStockSerializer
        elif self.action == 'create':
            return ProductCreateSerializer
        return ProductSerializer
    
    def create(self, request, *args, **kwargs):
        """Create product with duplicate check"""
        if not request.user.branch:
            return Response(
                {'detail': 'User must be assigned to a branch to create products'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        # Check for force flag
        force = request.data.get('force', False)
        
        if not force:
            # Check for similar products in the same branch only
            name = serializer.validated_data['name']
            similar_products = self._find_similar_products(name, request.user.branch)
            
            if similar_products:
                return Response({
                    'similar_products': ProductSerializer(similar_products, many=True).data,
                    'message': 'Similar products found in your branch. Set force=true to create anyway.'
                }, status=status.HTTP_409_CONFLICT)
        
        # Get opening_stock before creating product
        opening_stock = serializer.validated_data.get('opening_stock', 0)
        
        # Create product for user's branch
        product = serializer.save(
            branch=request.user.branch,
            is_custom=True
        )
        
        # Create stock level with opening_stock
        StockLevel.objects.create(
            branch=request.user.branch,
            product=product,
            quantity=opening_stock
        )
        
        # Log action
        AuditLog.objects.create(
            user=request.user,
            action='create',
            table_name='products',
            record_id=product.id,
            details={
                'name': product.name,
                'category': product.category,
                'price': str(product.price),
                'opening_stock': opening_stock
            }
        )
        
        return Response(
            ProductSerializer(product).data,
            status=status.HTTP_201_CREATED
        )
    
    def _find_similar_products(self, name, branch):
        """Find similar products using fuzzy matching within the same branch"""
        similar = []
        threshold = 0.7  # 70% similarity
        
        # Get all active products in the same branch only
        all_products = Product.objects.filter(is_active=True, branch=branch)
        
        for product in all_products:
            # Calculate similarity ratio
            ratio = SequenceMatcher(None, name.lower(), product.name.lower()).ratio()
            
            # Also check if first 4 characters match
            first_4_match = (
                len(name) >= 4 and 
                len(product.name) >= 4 and 
                name[:4].lower() == product.name[:4].lower()
            )
            
            if ratio >= threshold or first_4_match:
                similar.append(product)
        
        return similar
    
    @extend_schema(
        description="Get products with current stock levels for user's branch",
        tags=["Products"],
        responses={200: ProductWithStockSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def with_stock(self, request):
        """Get products with stock levels"""
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        
        if page is not None:
            serializer = self.get_serializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)
    
    @extend_schema(
        description="Batch create multiple products at once",
        tags=["Products"],
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'products': {
                        'type': 'array',
                        'items': {
                            'type': 'object',
                            'properties': {
                                'name': {'type': 'string'},
                                'category': {'type': 'string'},
                                'price': {'type': 'number'},
                                'opening_stock': {'type': 'integer'}
                            }
                        }
                    }
                }
            }
        },
        responses={200: {'description': 'Batch creation completed'}}
    )
    @action(detail=False, methods=['post'])
    def batch_create(self, request):
        """Create multiple products in one transaction"""
        products_data = request.data.get('products', [])
        
        if not products_data:
            return Response(
                {'detail': 'No products provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user = request.user
        if not user.branch:
            return Response(
                {'detail': 'User must be assigned to a branch'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        created_products = []
        errors = []
        
        for idx, product_data in enumerate(products_data):
            try:
                # Validate required fields
                name = product_data.get('name', '').strip()
                category = product_data.get('category', 'Other')
                price = product_data.get('price')
                opening_stock = product_data.get('opening_stock', 0)
                
                if not name:
                    errors.append(f"Row {idx + 1}: Product name is required")
                    continue
                
                if not price or float(price) <= 0:
                    errors.append(f"Row {idx + 1}: Valid price is required for '{name}'")
                    continue
                
                # Check for existing product with same name in branch
                existing = Product.objects.filter(
                    branch=user.branch,
                    name__iexact=name,
                    is_active=True
                ).first()
                
                if existing:
                    errors.append(f"Row {idx + 1}: Product '{name}' already exists in your branch")
                    continue
                
                # Create product
                product = Product.objects.create(
                    branch=user.branch,
                    name=name,
                    category=category,
                    price=price,
                    opening_stock=opening_stock,
                    is_custom=True
                )
                
                # Create stock level
                StockLevel.objects.create(
                    branch=user.branch,
                    product=product,
                    quantity=opening_stock
                )
                
                # Create audit log
                AuditLog.objects.create(
                    user=user,
                    action='create',
                    table_name='products',
                    record_id=product.id,
                    details={
                        'name': product.name,
                        'category': product.category,
                        'price': str(product.price),
                        'opening_stock': opening_stock,
                        'batch': True
                    }
                )
                
                created_products.append(ProductSerializer(product).data)
                
            except Exception as e:
                errors.append(f"Row {idx + 1}: {str(e)}")
        
        return Response({
            'success': len(created_products),
            'created': created_products,
            'errors': errors
        }, status=status.HTTP_200_OK if created_products else status.HTTP_400_BAD_REQUEST)


@extend_schema_view(
    list=extend_schema(description="List stock levels", tags=["Stock"]),
    retrieve=extend_schema(description="Get stock level details", tags=["Stock"]),
    partial_update=extend_schema(description="Update stock level", tags=["Stock"]),
)
class StockLevelViewSet(viewsets.ModelViewSet):
    """ViewSet for StockLevel management"""
    
    queryset = StockLevel.objects.all()
    serializer_class = StockLevelSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['branch', 'product']
    ordering_fields = ['updated_at', 'quantity']
    ordering = ['-updated_at']
    http_method_names = ['get', 'patch', 'post']
    
    def get_queryset(self):
        """Filter stock levels by user's branch"""
        user = self.request.user
        queryset = StockLevel.objects.all()
        
        if user.role == 'owner':
            # Owners see all stock for their branches
            return queryset.filter(branch__owner=user)
        else:
            # Attendants only see their branch's stock
            if user.branch:
                return queryset.filter(branch=user.branch)
            return queryset.none()
    
    def perform_create(self, serializer):
        """Create stock level and log action"""
        stock = serializer.save()
        
        # Create audit log
        AuditLog.objects.create(
            user=self.request.user,
            action='stock_in',
            table_name='stock_levels',
            record_id=stock.id,
            details={
                'product': stock.product.name,
                'quantity': stock.quantity,
                'branch': stock.branch.name
            }
        )
    
    @extend_schema(
        description="Get low stock items (including out of stock)",
        tags=["Stock"],
        responses={200: StockLevelSerializer(many=True)}
    )
    @action(detail=False, methods=['get'])
    def low(self, request):
        """Get low stock items including products with no stock records"""
        user = request.user
        
        # Get existing stock levels that are low
        queryset = self.filter_queryset(self.get_queryset())
        low_stock_items = [stock for stock in queryset if stock.is_low_stock]
        
        # Find products without stock records (out of stock)
        if user.role == 'owner':
            products_with_no_stock = Product.objects.filter(
                is_active=True,
                branch__owner=user,
                stock_levels__isnull=True
            )
        else:
            products_with_no_stock = Product.objects.filter(
                is_active=True,
                branch=user.branch,
                stock_levels__isnull=True
            ) if user.branch else Product.objects.none()
        
        # Create and save stock level records for products without stock
        # This ensures they appear in the low stock list
        for product in products_with_no_stock:
            stock_level, created = StockLevel.objects.get_or_create(
                branch=product.branch,
                product=product,
                defaults={
                    'quantity': 0,
                    'low_stock_threshold': 5
                }
            )
            if stock_level.is_low_stock:
                low_stock_items.append(stock_level)
        
        page = self.paginate_queryset(low_stock_items)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = self.get_serializer(low_stock_items, many=True)
        return Response(serializer.data)
    
    @extend_schema(
        description="Update stock quantity",
        tags=["Stock"],
        request=StockUpdateSerializer,
        responses={200: StockLevelSerializer}
    )
    @action(detail=True, methods=['post'])
    def update_quantity(self, request, pk=None):
        """Update stock quantity with audit log"""
        stock = self.get_object()
        serializer = StockUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        old_quantity = stock.quantity
        new_quantity = serializer.validated_data['quantity']
        
        stock.quantity = new_quantity
        stock.save()
        
        # Create audit log
        AuditLog.objects.create(
            user=request.user,
            action='stock_in' if new_quantity > old_quantity else 'edit',
            table_name='stock_levels',
            record_id=stock.id,
            details={
                'product': stock.product.name,
                'old_quantity': old_quantity,
                'new_quantity': new_quantity,
                'reason': serializer.validated_data.get('reason', ''),
                'branch': stock.branch.name
            }
        )
        
        return Response(
            StockLevelSerializer(stock).data,
            status=status.HTTP_200_OK
        )
    
    @extend_schema(
        description="Batch restock multiple products at once",
        tags=["Stock"],
        request={
            'application/json': {
                'type': 'object',
                'properties': {
                    'items': {
                        'type': 'array',
                        'items': {
                            'type': 'object',
                            'properties': {
                                'product_id': {'type': 'string'},
                                'quantity_to_add': {'type': 'integer'}
                            }
                        }
                    },
                    'reason': {'type': 'string'}
                }
            }
        },
        responses={200: {'description': 'Batch restock completed'}}
    )
    @action(detail=False, methods=['post'])
    def batch_restock(self, request):
        """Restock multiple products in one transaction"""
        items = request.data.get('items', [])
        reason = request.data.get('reason', 'Batch restock')
        
        if not items:
            return Response(
                {'detail': 'No items provided'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user = request.user
        if not user.branch:
            return Response(
                {'detail': 'User must be assigned to a branch'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        updated_stocks = []
        errors = []
        
        for item in items:
            product_id = item.get('product_id')
            quantity_to_add = item.get('quantity_to_add', 0)
            
            if not product_id or quantity_to_add <= 0:
                errors.append(f"Invalid item: {item}")
                continue
            
            try:
                # Get or create stock level
                stock, created = StockLevel.objects.get_or_create(
                    branch=user.branch,
                    product_id=product_id,
                    defaults={'quantity': 0, 'low_stock_threshold': 5}
                )
                
                old_quantity = stock.quantity
                stock.quantity += quantity_to_add
                stock.save()
                
                # Create audit log
                AuditLog.objects.create(
                    user=user,
                    action='stock_in',
                    table_name='stock_levels',
                    record_id=stock.id,
                    details={
                        'product': stock.product.name,
                        'old_quantity': old_quantity,
                        'new_quantity': stock.quantity,
                        'added': quantity_to_add,
                        'reason': reason,
                        'branch': stock.branch.name,
                        'batch': True
                    }
                )
                
                updated_stocks.append(StockLevelSerializer(stock).data)
                
            except Product.DoesNotExist:
                errors.append(f"Product {product_id} not found")
            except Exception as e:
                errors.append(f"Error updating {product_id}: {str(e)}")
        
        return Response({
            'success': len(updated_stocks),
            'updated': updated_stocks,
            'errors': errors
        }, status=status.HTTP_200_OK if updated_stocks else status.HTTP_400_BAD_REQUEST)
