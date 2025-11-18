"""
URL configuration for sales app
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register(r'sales', views.SaleViewSet, basename='sales')

urlpatterns = [
    # Sale endpoints
    path('', include(router.urls)),
    
    # Sync endpoint
    path('sync/', views.sync_sales, name='sync-sales'),
    
    # Dashboard endpoints
    path('dashboard/today/', views.dashboard_today, name='dashboard-today'),
    path('dashboard/week/', views.dashboard_week, name='dashboard-week'),
    path('dashboard/branch/<uuid:branch_id>/', views.dashboard_branch, name='dashboard-branch'),
]
