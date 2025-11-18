"""
Admin configuration for users app
"""

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.db.models import Count
from django.utils.html import format_html
from .models import User, Branch, AuditLog, Attendance


class EmployeeInline(admin.TabularInline):
    """Inline display of employees for a branch"""
    model = User
    fk_name = 'branch'
    extra = 0
    fields = ['email', 'first_name', 'last_name', 'role', 'phone', 'is_active']
    readonly_fields = ['email', 'first_name', 'last_name', 'role', 'phone']
    can_delete = False
    
    def has_add_permission(self, request, obj=None):
        return False


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    """Admin configuration for User model"""
    
    list_display = [
        'email', 'full_name_display', 'phone', 'role', 
        'branch_display', 'employee_count_display', 'is_active', 'created_at'
    ]
    list_filter = ['role', 'is_active', 'is_staff', 'branch', 'created_at']
    search_fields = ['email', 'phone', 'first_name', 'last_name']
    ordering = ['-created_at']
    date_hierarchy = 'created_at'
    
    fieldsets = (
        (None, {'fields': ('email', 'password')}),
        ('Personal info', {'fields': ('first_name', 'last_name', 'phone')}),
        ('Role & Branch', {'fields': ('role', 'branch')}),
        ('Permissions', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions'),
            'classes': ('collapse',)
        }),
        ('Important dates', {'fields': ('last_login', 'created_at', 'updated_at')}),
    )
    
    readonly_fields = ['created_at', 'updated_at', 'last_login']
    
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('email', 'phone', 'first_name', 'last_name', 'role', 'branch', 'password1', 'password2'),
        }),
    )
    
    actions = ['activate_users', 'deactivate_users']
    
    def full_name_display(self, obj):
        """Display full name"""
        return obj.get_full_name()
    full_name_display.short_description = 'Name'
    
    def branch_display(self, obj):
        """Display branch name with pharmacy name"""
        if obj.branch:
            return format_html(
                '{} - {}',
                obj.branch.pharmacy_name,
                obj.branch.name
            )
        return '-'
    branch_display.short_description = 'Branch'
    
    def employee_count_display(self, obj):
        """Display employee count for owners"""
        if obj.role == 'owner':
            branches = Branch.objects.filter(owner=obj)
            employee_count = User.objects.filter(
                branch__in=branches
            ).exclude(id=obj.id).count()
            branch_count = branches.count()
            
            if branch_count > 0:
                return format_html(
                    '<strong>{}</strong> employees in <strong>{}</strong> branch(es)',
                    employee_count, branch_count
                )
            return format_html('<span style="color: #999;">No branches</span>')
        return '-'
    employee_count_display.short_description = 'Team Size'
    
    def activate_users(self, request, queryset):
        """Activate selected users"""
        updated = queryset.update(is_active=True)
        self.message_user(request, f'{updated} user(s) activated successfully.')
    activate_users.short_description = 'Activate selected users'
    
    def deactivate_users(self, request, queryset):
        """Deactivate selected users"""
        updated = queryset.update(is_active=False)
        self.message_user(request, f'{updated} user(s) deactivated successfully.')
    deactivate_users.short_description = 'Deactivate selected users'


@admin.register(Branch)
class BranchAdmin(admin.ModelAdmin):
    """Admin configuration for Branch model"""
    
    list_display = [
        'full_name_display', 'owner_display', 'location', 'phone', 
        'employee_count_display', 'sales_count_display', 'is_active', 'created_at'
    ]
    list_filter = ['is_active', 'created_at', 'owner']
    search_fields = ['pharmacy_name', 'name', 'location', 'phone', 'owner__email', 'owner__first_name', 'owner__last_name']
    ordering = ['-created_at']
    readonly_fields = ['created_at', 'updated_at', 'employee_count', 'total_sales', 'total_revenue']
    date_hierarchy = 'created_at'
    inlines = [EmployeeInline]
    
    fieldsets = (
        ('Branch Information', {'fields': ('pharmacy_name', 'name', 'owner', 'location', 'phone')}),
        ('Status', {'fields': ('is_active',)}),
        ('Statistics', {
            'fields': ('employee_count', 'total_sales', 'total_revenue'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {'fields': ('created_at', 'updated_at')}),
    )
    
    def full_name_display(self, obj):
        """Display pharmacy name and branch name"""
        return format_html(
            '<strong>{}</strong><br/><small style="color: #666;">{}</small>',
            obj.pharmacy_name,
            obj.name
        )
    full_name_display.short_description = 'Pharmacy / Branch'
    
    def owner_display(self, obj):
        """Display owner name and email"""
        return format_html(
            '<strong>{}</strong><br/><small>{}</small>',
            obj.owner.get_full_name(),
            obj.owner.email
        )
    owner_display.short_description = 'Owner'
    
    def employee_count_display(self, obj):
        """Display employee count"""
        count = User.objects.filter(branch=obj).exclude(id=obj.owner_id).count()
        if count > 0:
            return format_html('<strong>{}</strong> employees', count)
        return format_html('<span style="color: #999;">No employees</span>')
    employee_count_display.short_description = 'Employees'
    
    def sales_count_display(self, obj):
        """Display total sales count"""
        from apps.sales.models import Sale
        count = Sale.objects.filter(branch=obj, is_voided=False).count()
        return format_html('<strong>{}</strong> sales', count)
    sales_count_display.short_description = 'Total Sales'
    
    def employee_count(self, obj):
        """Get employee count for readonly field"""
        return User.objects.filter(branch=obj).exclude(id=obj.owner_id).count()
    employee_count.short_description = 'Total Employees'
    
    def total_sales(self, obj):
        """Get total sales count"""
        from apps.sales.models import Sale
        return Sale.objects.filter(branch=obj, is_voided=False).count()
    total_sales.short_description = 'Total Transactions'
    
    def total_revenue(self, obj):
        """Get total revenue"""
        from apps.sales.models import Sale
        from django.db.models import Sum
        revenue = Sale.objects.filter(branch=obj, is_voided=False).aggregate(
            total=Sum('total_price')
        )['total'] or 0
        return f'GH₵ {revenue:.2f}'
    total_revenue.short_description = 'Total Revenue'


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    """Admin configuration for AuditLog model"""
    
    list_display = ['user', 'action', 'table_name', 'record_id', 'created_at']
    list_filter = ['action', 'table_name', 'created_at']
    search_fields = ['user__email', 'table_name', 'record_id']
    ordering = ['-created_at']
    readonly_fields = ['user', 'action', 'table_name', 'record_id', 'details', 'created_at']
    
    def has_add_permission(self, request):
        """Disable manual creation"""
        return False
    
    def has_change_permission(self, request, obj=None):
        """Disable editing"""
        return False


@admin.register(Attendance)
class AttendanceAdmin(admin.ModelAdmin):
    """Admin configuration for Attendance model"""
    
    list_display = ['user', 'branch', 'date', 'login_time', 'logout_time', 'get_duration', 'status']
    list_filter = ['date', 'branch', 'user__role']
    search_fields = ['user__email', 'user__first_name', 'user__last_name']
    ordering = ['-login_time']
    readonly_fields = ['login_time', 'date']
    date_hierarchy = 'date'
    
    fieldsets = (
        (None, {'fields': ('user', 'branch', 'date')}),
        ('Time', {'fields': ('login_time', 'logout_time')}),
    )
    
    def get_duration(self, obj):
        """Display duration in hours"""
        if obj.duration:
            return f"{obj.duration} hrs"
        return "Active"
    get_duration.short_description = 'Duration'
    
    def has_add_permission(self, request):
        """Disable manual creation"""
        return False
