"""
Product serializers
"""

from rest_framework import serializers
from .models import Product, StockLevel
from apps.core.utils.sanitization import sanitize_text_input, validate_numeric_id


class ProductSerializer(serializers.ModelSerializer):
    """Serializer for Product model"""
    
    branch_name = serializers.CharField(source='branch.pharmacy_name', read_only=True)
    
    class Meta:
        model = Product
        fields = [
            'id', 'branch', 'branch_name', 'name', 'category', 'price', 
            'opening_stock', 'is_custom', 'is_active', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'branch', 'branch_name', 'is_custom', 'created_at', 'updated_at']


class ProductCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating products"""
    
    opening_stock = serializers.IntegerField(
        required=False,
        min_value=0,
        help_text="Initial stock quantity for user's branch"
    )
    
    class Meta:
        model = Product
        fields = ['name', 'category', 'price', 'opening_stock']
    
    def validate_name(self, value):
        """Validate and sanitize product name"""
        # Sanitize input to prevent XSS
        sanitized_value = sanitize_text_input(value, max_length=200, allow_special_chars=False)
        
        if len(sanitized_value.strip()) < 2:
            raise serializers.ValidationError("Product name must be at least 2 characters")
        return sanitized_value.strip()
    
    def validate_price(self, value):
        """Validate price is positive"""
        if value <= 0:
            raise serializers.ValidationError("Price must be greater than 0")
        return value
    
    def create(self, validated_data):
        """Create product without opening_stock field"""
        # Remove opening_stock from validated_data as it's not a Product field
        validated_data.pop('opening_stock', None)
        return super().create(validated_data)


class StockLevelSerializer(serializers.ModelSerializer):
    """Serializer for StockLevel model"""
    
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_price = serializers.DecimalField(
        source='product.price',
        max_digits=10,
        decimal_places=2,
        read_only=True
    )
    product_category = serializers.CharField(source='product.category', read_only=True)
    branch_name = serializers.CharField(source='branch.name', read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)
    
    class Meta:
        model = StockLevel
        fields = [
            'id', 'branch', 'branch_name', 'product', 'product_name',
            'product_price', 'product_category', 'quantity',
            'low_stock_threshold', 'is_low_stock', 'updated_at', 'created_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'is_low_stock']


class StockUpdateSerializer(serializers.Serializer):
    """Serializer for updating stock levels"""
    
    quantity = serializers.IntegerField(min_value=0, required=True)
    reason = serializers.CharField(max_length=200, required=False, allow_blank=True)
    
    def validate_quantity(self, value):
        """Validate quantity is non-negative"""
        if value < 0:
            raise serializers.ValidationError("Quantity cannot be negative")
        return value


class ProductWithStockSerializer(serializers.ModelSerializer):
    """Serializer for Product with current stock level"""
    
    current_stock = serializers.SerializerMethodField()
    is_low_stock = serializers.SerializerMethodField()
    
    class Meta:
        model = Product
        fields = [
            'id', 'name', 'category', 'price',
            'current_stock', 'is_low_stock', 'is_active'
        ]
    
    def get_current_stock(self, obj):
        """Get current stock for user's branch"""
        request = self.context.get('request')
        if request and request.user.branch:
            stock = StockLevel.objects.filter(
                product=obj,
                branch=request.user.branch
            ).first()
            return stock.quantity if stock else 0
        return 0
    
    def get_is_low_stock(self, obj):
        """Check if stock is low for user's branch"""
        request = self.context.get('request')
        if request and request.user.branch:
            stock = StockLevel.objects.filter(
                product=obj,
                branch=request.user.branch
            ).first()
            return stock.is_low_stock if stock else True
        return True
