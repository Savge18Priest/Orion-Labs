"""
Admin configuration for sales app
"""

from django.contrib import admin
from django.utils.html import format_html
from .models import Sale


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    """Admin configuration for Sale model"""
    
    list_display = [
        'id', 'product', 'branch_display', 'attendant_display', 'quantity',
        'total_price_display', 'payment_type_display', 'sale_date', 'status_display'
    ]
    list_filter = ['payment_type', 'synced', 'is_voided', 'sale_date', 'branch']
    search_fields = ['product__name', 'branch__name', 'attendant__email', 'attendant__first_name', 'attendant__last_name']
    ordering = ['-sale_date']
    readonly_fields = ['id', 'total_price', 'sale_date', 'created_at']
    date_hierarchy = 'sale_date'
    
    fieldsets = (
        ('Sale Info', {
            'fields': ('id', 'branch', 'product', 'attendant', 'quantity', 'unit_price', 'total_price')
        }),
        ('Payment', {
            'fields': ('payment_type',)
        }),
        ('Status', {
            'fields': ('synced', 'is_voided')
        }),
        ('Timestamps', {
            'fields': ('sale_date', 'created_at')
        }),
    )
    
    def branch_display(self, obj):
        """Display branch name"""
        return format_html('<strong>{}</strong>', obj.branch.name)
    branch_display.short_description = 'Branch'
    branch_display.admin_order_field = 'branch__name'
    
    def attendant_display(self, obj):
        """Display attendant name and role"""
        return format_html(
            '<strong>{}</strong><br/><small>{}</small>',
            obj.attendant.get_full_name(),
            obj.attendant.role.upper()
        )
    attendant_display.short_description = 'Attendant'
    attendant_display.admin_order_field = 'attendant__first_name'
    
    def total_price_display(self, obj):
        """Display formatted price"""
        # Convert to float first to ensure proper formatting
        price = float(obj.total_price)
        return format_html(
            '<strong style="color: #28a745;">GH₵ {}</strong>',
            f'{price:.2f}'
        )
    total_price_display.short_description = 'Total'
    total_price_display.admin_order_field = 'total_price'
    
    def payment_type_display(self, obj):
        """Display payment type with badge"""
        colors = {
            'cash': '#28a745',
            'momo': '#007bff',
        }
        color = colors.get(obj.payment_type.lower(), '#6c757d')
        return format_html(
            '<span style="background: {}; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px; font-weight: bold;">{}</span>',
            color, obj.payment_type.upper()
        )
    payment_type_display.short_description = 'Payment'
    payment_type_display.admin_order_field = 'payment_type'
    
    def status_display(self, obj):
        """Display status badges"""
        badges = []
        
        if obj.is_voided:
            badges.append('<span style="background: #dc3545; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px;">VOIDED</span>')
        else:
            badges.append('<span style="background: #28a745; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px;">ACTIVE</span>')
        
        if obj.synced:
            badges.append('<span style="background: #17a2b8; color: white; padding: 3px 8px; border-radius: 3px; font-size: 11px; margin-left: 5px;">SYNCED</span>')
        
        return format_html(' '.join(badges))
    status_display.short_description = 'Status'
    
    def has_delete_permission(self, request, obj=None):
        """Disable deletion from admin - use void instead"""
        return False
    
    def has_add_permission(self, request):
        """Disable manual creation - sales should come from the app"""
        return False
