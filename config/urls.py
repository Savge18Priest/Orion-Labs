"""
URL configuration for PharmTrack project.
"""

from django.contrib import admin
from django.urls import path, include
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from apps.core.admin_dashboard import admin_dashboard

urlpatterns = [
    # Admin Dashboard (must come before admin.site.urls)
    path('admin/dashboard/', admin_dashboard, name='admin-dashboard'),
    
    # Admin
    path('admin/', admin.site.urls),
    
    # API Documentation
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    
    # API endpoints
    path('api/auth/', include('apps.users.urls')),
    path('api/products/', include('apps.products.urls')),
    path('api/', include('apps.sales.urls')),
]
