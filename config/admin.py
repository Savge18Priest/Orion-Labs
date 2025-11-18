"""
Custom Django Admin Site Configuration
"""

from django.contrib import admin
from django.urls import reverse
from django.utils.html import format_html


class HappyPharmacyAdminSite(admin.AdminSite):
    """
    Custom admin site for HappyPharmacy.
    Customizes the admin interface for system maintainer.
    """
    
    site_header = '🏥 HappyPharmacy System Admin'
    site_title = 'HappyPharmacy Admin'
    index_title = 'System Management Dashboard'
    
    def index(self, request, extra_context=None):
        """
        Override the default admin index to redirect to custom dashboard.
        """
        extra_context = extra_context or {}
        
        # Add link to custom dashboard
        extra_context['dashboard_url'] = reverse('admin:dashboard')
        extra_context['show_dashboard_link'] = True
        
        return super().index(request, extra_context)
    
    def each_context(self, request):
        """
        Add custom context to all admin pages.
        """
        context = super().each_context(request)
        context['dashboard_url'] = reverse('admin:dashboard')
        return context


# Create custom admin site instance
admin_site = HappyPharmacyAdminSite(name='admin')
