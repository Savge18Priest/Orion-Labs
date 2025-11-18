"""
Admin configuration for products app
"""

from django.contrib import admin
from django.db.models import Sum, Count
from django.utils.html import format_html
from .models import Product, StockLevel


class StockLevelInline(admin.TabularInline):
    """Inline display of stock levels across branches"""
    model = StockLevel
    extra = 0
    fields = ['branch', 'quantity', 'low_stock_threshold', 'is_low_stock', 'updated_at']
    readonly_fields = ['is_low_stock', 'updated_at']
    can_delete = False


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    """Admin configuration for Product model"""
    
    list_display = [
        'name', 'category', 'price', 'total_stock_display', 
        'branches_count_display', 'is_active', 'created_at'
    ]
    list_filter = ['category', 'is_active', 'created_at']
    search_fields = ['name', 'category']
    ordering = ['name']
    readonly_fields = ['created_at', 'updated_at', 'total_stock', 'branches_carrying']
    date_hierarchy = 'created_at'
    inlines = [StockLevelInline]
    
    fieldsets = (
        (None, {'fields': ('name', 'category', 'price')}),
        ('Status', {'fields': ('is_active',)}),
        ('Statistics', {
            'fields': ('total_stock', 'branches_carrying'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )
    
    def total_stock_display(self, obj):
        """Display total stock across all branches"""
        total = StockLevel.objects.filter(product=obj).aggregate(
            total=Sum('quantity')
        )['total'] or 0
        return format_html('<strong>{}</strong> units', total)
    total_stock_display.short_description = 'Total Stock'
    
    def branches_count_display(self, obj):
        """Display number of branches carrying this product"""
        count = StockLevel.objects.filter(product=obj).count()
        return format_html('<strong>{}</strong> branches', count)
    branches_count_display.short_description = 'Availability'
    
    def total_stock(self, obj):
        """Get total stock for readonly field"""
        total = StockLevel.objects.filter(product=obj).aggregate(
            total=Sum('quantity')
        )['total'] or 0
        return f'{total} units'
    total_stock.short_description = 'Total Stock Across All Branches'
    
    def branches_carrying(self, obj):
        """Get branches carrying this product"""
        return StockLevel.objects.filter(product=obj).count()
    branches_carrying.short_description = 'Number of Branches'


@admin.register(StockLevel)
class StockLevelAdmin(admin.ModelAdmin):
    """Admin configuration for StockLevel model"""
    
    list_display = [
        'product', 'branch', 'quantity_display', 'low_stock_threshold', 
        'is_low_stock_display', 'updated_at'
    ]
    list_filter = ['branch', 'product__category', 'updated_at']
    search_fields = ['product__name', 'branch__name']
    ordering = ['-updated_at']
    readonly_fields = ['created_at', 'updated_at', 'is_low_stock']
    date_hierarchy = 'updated_at'
    
    fieldsets = (
        (None, {'fields': ('branch', 'product', 'quantity', 'low_stock_threshold')}),
        ('Status', {'fields': ('is_low_stock',)}),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )
    
    def quantity_display(self, obj):
        """Display quantity with color coding"""
        if obj.quantity <= obj.low_stock_threshold:
            return format_html(
                '<strong style="color: #dc3545;">{}</strong> units',
                obj.quantity
            )
        return format_html('<strong>{}</strong> units', obj.quantity)
    quantity_display.short_description = 'Quantity'
    
    def is_low_stock_display(self, obj):
        """Display low stock status with icon"""
        if obj.is_low_stock:
            return format_html(
                '<span style="color: #dc3545; font-weight: bold;">⚠ Low Stock</span>'
            )
        return format_html(
            '<span style="color: #28a745;">✓ Good</span>'
        )
    is_low_stock_display.short_description = 'Status'
    is_low_stock_display.admin_order_field = 'quantity'
    
    def is_low_stock(self, obj):
        """Display low stock status"""
        return obj.is_low_stock
    is_low_stock.boolean = True
    is_low_stock.short_description = 'Low Stock'
