"""
Django signals for sales app
"""

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.db import transaction

from .models import Sale
from apps.products.models import StockLevel
from apps.users.models import AuditLog


@receiver(post_save, sender=Sale)
def reduce_stock_on_sale(sender, instance, created, **kwargs):
    """
    Reduce stock level when a sale is created
    Trigger low stock alert if needed
    """
    import logging
    logger = logging.getLogger(__name__)
    
    if created and not instance.is_voided:
        try:
            logger.info(f"Processing sale {instance.id}: {instance.quantity} units of {instance.product.name}")
            
            with transaction.atomic():
                # Get or create stock level
                stock, stock_created = StockLevel.objects.get_or_create(
                    branch=instance.branch,
                    product=instance.product,
                    defaults={'quantity': 0}
                )
                
                old_quantity = stock.quantity
                
                # Reduce stock
                stock.quantity -= instance.quantity
                
                # Ensure stock doesn't go negative
                if stock.quantity < 0:
                    stock.quantity = 0
                
                stock.save()
                
                logger.info(f"Stock updated: {instance.product.name} from {old_quantity} to {stock.quantity}")
                
                # Create audit log for sale
                AuditLog.objects.create(
                    user=instance.attendant,
                    action='sale',
                    table_name='sales',
                    record_id=instance.id,
                    details={
                        'product': instance.product.name,
                        'quantity': instance.quantity,
                        'total_price': float(instance.total_price),
                        'payment_type': instance.payment_type,
                        'branch': instance.branch.name,
                        'stock_after_sale': stock.quantity
                    }
                )
                
                # Check if stock is low and trigger Telegram alert
                if stock.is_low_stock:
                    # Import here to avoid circular imports
                    from apps.notifications.tasks import send_low_stock_alert
                    
                    # Trigger async task
                    send_low_stock_alert.delay(
                        stock_id=str(stock.id),
                        product_name=instance.product.name,
                        branch_name=instance.branch.name,
                        remaining_quantity=stock.quantity,
                        minimum_stock=stock.low_stock_threshold,
                        owner_phone=None  # Not used for Telegram
                    )
        
        except Exception as e:
            # Log error but don't fail the sale
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Error reducing stock for sale {instance.id}: {str(e)}")
