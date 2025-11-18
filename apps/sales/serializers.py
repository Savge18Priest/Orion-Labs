"""
Sales serializers
"""

from rest_framework import serializers
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal

from .models import Sale
from apps.products.models import Product, StockLevel


class SaleSerializer(serializers.ModelSerializer):
    """Serializer for Sale model"""
    
    product_name = serializers.CharField(source='product.name', read_only=True)
    branch_name = serializers.CharField(source='branch.name', read_only=True)
    attendant_name = serializers.SerializerMethodField()
    
    class Meta:
        model = Sale
        fields = [
            'id', 'branch', 'branch_name', 'product', 'product_name',
            'attendant', 'attendant_name', 'quantity', 'unit_price',
            'total_price', 'payment_type', 'sale_date', 'synced',
            'is_voided', 'created_at'
        ]
        read_only_fields = ['id', 'sale_date', 'created_at', 'synced', 'is_voided']
    
    def get_attendant_name(self, obj):
        return obj.attendant.get_full_name() if obj.attendant else "Unknown"
    
    def validate(self, attrs):
        """Validate sale data"""
        quantity = attrs.get('quantity')
        product = attrs.get('product')
        branch = attrs.get('branch')
        
        # Check if product is active
        if not product.is_active:
            raise serializers.ValidationError({"product": "This product is not active"})
        
        # Check stock availability
        try:
            stock = StockLevel.objects.get(branch=branch, product=product)
            if stock.quantity < quantity:
                raise serializers.ValidationError({
                    "quantity": f"Insufficient stock. Only {stock.quantity} units available"
                })
        except StockLevel.DoesNotExist:
            raise serializers.ValidationError({
                "product": "This product has no stock record for this branch"
            })
        
        # Auto-set unit_price from product if not provided
        if not attrs.get('unit_price'):
            attrs['unit_price'] = product.price
        
        # Auto-calculate total_price
        attrs['total_price'] = Decimal(str(quantity)) * attrs['unit_price']
        
        return attrs
    
    def create(self, validated_data):
        """Create sale and set attendant"""
        request = self.context.get('request')
        if request and request.user:
            validated_data['attendant'] = request.user
            validated_data['branch'] = request.user.branch
        
        return super().create(validated_data)


class SaleCreateSerializer(serializers.ModelSerializer):
    """Simplified serializer for creating sales (for offline sync)"""
    
    class Meta:
        model = Sale
        fields = [
            'id', 'branch', 'product', 'attendant', 'quantity',
            'unit_price', 'total_price', 'payment_type', 'synced'
        ]
    
    def validate(self, attrs):
        """Basic validation for synced sales"""
        quantity = attrs.get('quantity')
        unit_price = attrs.get('unit_price')
        
        # Calculate total_price
        if not attrs.get('total_price'):
            attrs['total_price'] = Decimal(str(quantity)) * unit_price
        
        return attrs


class SaleSyncSerializer(serializers.Serializer):
    """Serializer for batch syncing sales"""
    
    sales = SaleCreateSerializer(many=True)
    
    def validate_sales(self, value):
        """Validate sales list is not empty"""
        if not value:
            raise serializers.ValidationError("Sales list cannot be empty")
        return value
    
    def create(self, validated_data):
        """Batch create sales"""
        sales_data = validated_data.get('sales', [])
        created_sales = []
        errors = []
        
        for sale_data in sales_data:
            try:
                # Check if sale already exists (idempotent)
                sale_id = sale_data.get('id')
                if Sale.objects.filter(id=sale_id).exists():
                    continue
                
                # Mark as synced
                sale_data['synced'] = True
                
                # Create sale
                sale = Sale.objects.create(**sale_data)
                created_sales.append(sale)
            
            except Exception as e:
                errors.append({
                    'id': sale_data.get('id'),
                    'error': str(e)
                })
        
        return {
            'created': created_sales,
            'errors': errors
        }


class DailySummarySerializer(serializers.Serializer):
    """Serializer for daily sales summary"""
    
    date = serializers.DateField()
    total_sales = serializers.DecimalField(max_digits=10, decimal_places=2)
    total_items = serializers.IntegerField()
    cash_sales = serializers.DecimalField(max_digits=10, decimal_places=2)
    momo_sales = serializers.DecimalField(max_digits=10, decimal_places=2)
    transaction_count = serializers.IntegerField()
    top_products = serializers.ListField()


class WeeklySummarySerializer(serializers.Serializer):
    """Serializer for weekly sales summary"""
    
    start_date = serializers.DateField()
    end_date = serializers.DateField()
    total_sales = serializers.DecimalField(max_digits=10, decimal_places=2)
    total_items = serializers.IntegerField()
    transaction_count = serializers.IntegerField()
    daily_breakdown = serializers.ListField()
    top_products = serializers.ListField()
