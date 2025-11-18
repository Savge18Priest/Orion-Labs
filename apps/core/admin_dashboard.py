"""
Custom Django Admin Dashboard for HappyPharmacy System
Provides system-wide statistics and monitoring for the platform maintainer
FOCUS: System health, user activity, and engagement metrics (NO FINANCIAL DATA)
"""

from django.contrib.admin.views.decorators import staff_member_required
from django.shortcuts import render
from django.db.models import Count, Q, F
from django.utils import timezone
from datetime import timedelta
import json
from apps.users.models import User, Branch, Attendance
from apps.products.models import Product, StockLevel
from apps.sales.models import Sale


@staff_member_required
def admin_dashboard(request):
    """
    Custom admin dashboard showing system-wide activity and health metrics.
    Only accessible by superusers and staff.
    
    NOTE: This dashboard deliberately excludes all financial/revenue data
    to maintain privacy and focus on system health and user engagement.
    """
    
    # Date ranges for statistics
    today = timezone.now().date()
    last_30_days = today - timedelta(days=30)
    last_7_days = today - timedelta(days=7)
    last_90_days = today - timedelta(days=90)
    
    # User Statistics
    total_users = User.objects.count()
    users_by_role = User.objects.values('role').annotate(count=Count('id')).order_by('role')
    
    # Add percentage to users_by_role
    users_by_role_with_percentage = []
    for role in users_by_role:
        percentage = (role['count'] / total_users * 100) if total_users > 0 else 0
        users_by_role_with_percentage.append({
            'role': role['role'],
            'count': role['count'],
            'percentage': round(percentage, 1)
        })
    
    active_users = User.objects.filter(is_active=True).count()
    inactive_users = total_users - active_users
    new_users_30_days = User.objects.filter(created_at__gte=last_30_days).count()
    new_users_7_days = User.objects.filter(created_at__gte=last_7_days).count()
    
    # Pharmacy Owner Statistics
    owners = User.objects.filter(role='owner').select_related('branch')
    total_owners = owners.count()
    active_owners = owners.filter(is_active=True).count()
    
    # Build owner details with branch and employee counts
    owner_details = []
    for owner in owners:
        owner_branches = Branch.objects.filter(owner=owner)
        branch_count = owner_branches.count()
        
        # Get all employees across all branches
        employee_count = User.objects.filter(
            branch__in=owner_branches
        ).exclude(id=owner.id).count()
        
        # Get employees by role
        employees_by_role = User.objects.filter(
            branch__in=owner_branches
        ).exclude(id=owner.id).values('role').annotate(count=Count('id'))
        
        role_breakdown = {item['role']: item['count'] for item in employees_by_role}
        
        owner_details.append({
            'owner': owner,
            'branch_count': branch_count,
            'employee_count': employee_count,
            'attendants': role_breakdown.get('attendant', 0),
            'cashiers': role_breakdown.get('cashier', 0),
            'managers': role_breakdown.get('manager', 0),
            'branches': owner_branches,
        })
    
    # Branch Statistics
    total_branches = Branch.objects.count()
    active_branches = Branch.objects.filter(is_active=True).count()
    inactive_branches = total_branches - active_branches
    new_branches_30_days = Branch.objects.filter(created_at__gte=last_30_days).count()
    
    # Product Statistics
    total_products = Product.objects.count()
    active_products = Product.objects.filter(is_active=True).count()
    low_stock_branches = StockLevel.objects.filter(
        quantity__lte=F('low_stock_threshold')
    ).values('branch').distinct().count()
    
    # Transaction Activity (Count only, NO revenue data)
    total_transactions = Sale.objects.filter(is_voided=False).count()
    transactions_30_days = Sale.objects.filter(
        is_voided=False,
        sale_date__gte=last_30_days
    ).count()
    transactions_7_days = Sale.objects.filter(
        is_voided=False,
        sale_date__gte=last_7_days
    ).count()
    
    # Payment method usage (distribution only, NO amounts)
    payment_method_usage = Sale.objects.filter(is_voided=False).values(
        'payment_type'
    ).annotate(count=Count('id')).order_by('-count')
    
    # Attendance Statistics
    attendance_today = Attendance.objects.filter(date=today)
    logged_in_today = attendance_today.count()
    currently_active = attendance_today.filter(logout_time__isnull=True).count()
    
    attendance_7_days = Attendance.objects.filter(date__gte=last_7_days).count()
    attendance_30_days = Attendance.objects.filter(date__gte=last_30_days).count()
    
    # System Activity Trends - User Growth
    user_growth_data = []
    for i in range(29, -1, -1):  # Last 30 days
        day = today - timedelta(days=i)
        count = User.objects.filter(created_at__date=day).count()
        user_growth_data.append({
            'date': day.strftime('%Y-%m-%d'),
            'count': count
        })
    
    # Branch Growth Trends
    branch_growth_data = []
    for i in range(29, -1, -1):  # Last 30 days
        day = today - timedelta(days=i)
        count = Branch.objects.filter(created_at__date=day).count()
        branch_growth_data.append({
            'date': day.strftime('%Y-%m-%d'),
            'count': count
        })
    
    # Transaction Activity Trends
    transaction_activity_data = []
    for i in range(29, -1, -1):  # Last 30 days
        day = today - timedelta(days=i)
        next_day = day + timedelta(days=1)
        count = Sale.objects.filter(
            is_voided=False,
            sale_date__gte=day,
            sale_date__lt=next_day
        ).count()
        transaction_activity_data.append({
            'date': day.strftime('%Y-%m-%d'),
            'count': count
        })
    
    # Most Active Branches (by transaction count, NOT revenue)
    most_active_branches = Branch.objects.annotate(
        transaction_count=Count('sales', filter=Q(sales__is_voided=False)),
        active_staff=Count('staff', filter=Q(staff__is_active=True))
    ).order_by('-transaction_count')[:10]
    
    # Recent Activity (Last 10 new users/branches)
    recent_users = User.objects.select_related('branch').order_by('-created_at')[:10]
    recent_branches = Branch.objects.select_related('owner').order_by('-created_at')[:10]
    
    # System Health Metrics
    inactive_owners = User.objects.filter(role='owner', is_active=False).count()
    branches_with_no_staff = Branch.objects.annotate(
        staff_count=Count('staff')
    ).filter(staff_count=0).count()
    
    context = {
        # User Stats
        'total_users': total_users,
        'users_by_role': users_by_role_with_percentage,
        'active_users': active_users,
        'inactive_users': inactive_users,
        'new_users_30_days': new_users_30_days,
        'new_users_7_days': new_users_7_days,
        
        # Owner Stats
        'total_owners': total_owners,
        'active_owners': active_owners,
        'inactive_owners': inactive_owners,
        'owner_details': owner_details,
        
        # Branch Stats
        'total_branches': total_branches,
        'active_branches': active_branches,
        'inactive_branches': inactive_branches,
        'new_branches_30_days': new_branches_30_days,
        'branches_with_no_staff': branches_with_no_staff,
        
        # Product Stats
        'total_products': total_products,
        'active_products': active_products,
        'low_stock_branches': low_stock_branches,
        
        # Transaction Activity (Count only - NO revenue)
        'total_transactions': total_transactions,
        'transactions_30_days': transactions_30_days,
        'transactions_7_days': transactions_7_days,
        'payment_method_usage': payment_method_usage,
        
        # Attendance
        'logged_in_today': logged_in_today,
        'currently_active': currently_active,
        'attendance_7_days': attendance_7_days,
        'attendance_30_days': attendance_30_days,
        
        # Growth Trends (for charts) - JSON encoded for safe JavaScript usage
        'user_growth_data': user_growth_data,
        'user_growth_data_json': json.dumps(user_growth_data),
        'branch_growth_data': branch_growth_data,
        'transaction_activity_data': transaction_activity_data,
        'transaction_activity_data_json': json.dumps(transaction_activity_data),
        
        # Chart data in JSON format
        'users_by_role_json': json.dumps(list(users_by_role_with_percentage)),
        'payment_method_usage_json': json.dumps(list(payment_method_usage)),
        
        # Recent Activity
        'recent_users': recent_users,
        'recent_branches': recent_branches,
        'most_active_branches': most_active_branches,
        
        # Current user
        'user': request.user,
    }
    
    return render(request, 'admin/dashboard.html', context)
