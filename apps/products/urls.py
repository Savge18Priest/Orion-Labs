"""
URL configuration for products app
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter

from . import views

# Create routers
router = DefaultRouter()
router.register(r'stock-levels', views.StockLevelViewSet, basename='stock-levels')
router.register(r'', views.ProductViewSet, basename='products')

urlpatterns = [
    path('', include(router.urls)),
]
