"""
Product and Stock models
"""

import uuid
from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal


class Product(models.Model):
    """Product catalog model - Each branch has its own independent product catalog"""
    
    CATEGORY_CHOICES = [
        ('Pain Relief', 'Pain Relief'),
        ('Antibiotics', 'Antibiotics'),
        ('Antimalarial', 'Antimalarial'),
        ('Hydration', 'Hydration'),
        ('Supplements', 'Supplements'),
        ('Cold & Flu', 'Cold & Flu'),
        ('Allergy', 'Allergy'),
        ('Other', 'Other'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    branch = models.ForeignKey(
        'users.Branch',
        on_delete=models.CASCADE,
        related_name='products',
        help_text="Branch that owns this product"
    )
    name = models.CharField(max_length=255, db_index=True)
    category = models.CharField(max_length=100, choices=CATEGORY_CHOICES, default='Other')
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))]
    )
    opening_stock = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)],
        help_text="Initial stock quantity when product is added"
    )
    is_custom = models.BooleanField(default=False, help_text="Product added by user")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        db_table = 'products'
        ordering = ['name']
        unique_together = [['branch', 'name']]  # Same product name can exist in different branches
        indexes = [
            models.Index(fields=['branch', 'name']),
            models.Index(fields=['branch', 'category']),
            models.Index(fields=['branch', 'is_active']),
        ]

    def __str__(self):
        return f"{self.name} - ₵{self.price} ({self.branch.pharmacy_name})"


class StockLevel(models.Model):
    """Stock level tracking for branches"""
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    branch = models.ForeignKey(
        'users.Branch',
        on_delete=models.CASCADE,
        related_name='stock_levels'
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='stock_levels'
    )
    quantity = models.IntegerField(
        default=0,
        validators=[MinValueValidator(0)]
    )
    low_stock_threshold = models.IntegerField(
        default=5,
        validators=[MinValueValidator(0)]
    )
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'stock_levels'
        ordering = ['-updated_at']
        unique_together = [['branch', 'product']]
        indexes = [
            models.Index(fields=['branch', 'product']),
            models.Index(fields=['-updated_at']),
        ]
    
    def __str__(self):
        return f"{self.product.name} at {self.branch.name}: {self.quantity} units"
    
    @property
    def is_low_stock(self):
        """Check if stock is below threshold"""
        return self.quantity <= self.low_stock_threshold
