"""
Sales models
"""

import uuid
from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal


class Sale(models.Model):
    """Sale transaction model"""
    
    PAYMENT_CHOICES = [
        ('cash', 'Cash'),
        ('momo', 'Mobile Money'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    branch = models.ForeignKey(
        'users.Branch',
        on_delete=models.CASCADE,
        related_name='sales'
    )
    product = models.ForeignKey(
        'products.Product',
        on_delete=models.PROTECT,
        related_name='sales'
    )
    attendant = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='sales',
        limit_choices_to={'role': 'attendant'}
    )
    quantity = models.IntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))]
    )
    total_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))]
    )
    payment_type = models.CharField(max_length=10, choices=PAYMENT_CHOICES, default='cash')
    sale_date = models.DateTimeField(auto_now_add=True)
    synced = models.BooleanField(default=False, help_text="Synced from offline storage")
    is_voided = models.BooleanField(default=False, help_text="Sale was voided/cancelled")
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        db_table = 'sales'
        ordering = ['-sale_date']
        indexes = [
            models.Index(fields=['branch', '-sale_date']),
            models.Index(fields=['-sale_date']),
            models.Index(fields=['attendant', '-sale_date']),
        ]
    
    def __str__(self):
        return f"{self.product.name} x{self.quantity} - ₵{self.total_price} at {self.branch.name}"
    
    def save(self, *args, **kwargs):
        """Override save to auto-calculate total_price"""
        if not self.total_price or self.total_price == 0:
            self.total_price = Decimal(str(self.quantity)) * self.unit_price
        super().save(*args, **kwargs)
