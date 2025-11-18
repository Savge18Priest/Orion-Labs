"""
Celery tasks for notifications
"""

from celery import shared_task
from django.utils import timezone
from django.db.models import Sum, Count, Q
from datetime import timedelta
import logging

from .whatsapp import WhatsAppService, format_low_stock_message, format_daily_summary_message
from apps.core.telegram import telegram_service
from apps.users.models import Branch
from apps.sales.models import Sale
from apps.products.models import StockLevel

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_low_stock_alert(self, stock_id, product_name, branch_name, remaining_quantity, minimum_stock=20, owner_phone=None):
    """
    Send low stock alert via Telegram
    
    Args:
        stock_id: Stock level ID
        product_name: Product name
        branch_name: Branch name
        remaining_quantity: Remaining quantity
        minimum_stock: Minimum required stock (default: 20)
        owner_phone: Owner's phone number (not used for Telegram)
    """
    try:
        # Send Telegram notification
        success = telegram_service.send_low_stock_alert(
            product_name=product_name,
            current_stock=remaining_quantity,
            minimum_stock=minimum_stock,
            branch_name=branch_name
        )
        
        if not success:
            # Retry if failed
            raise Exception("Failed to send Telegram message")
        
        logger.info(f"Low stock alert sent via Telegram for {product_name} at {branch_name}")
        return True
    
    except Exception as exc:
        logger.error(f"Error sending low stock alert: {str(exc)}")
        # Retry task
        raise self.retry(exc=exc)


@shared_task
def send_daily_summary():
    """
    Send daily sales summary to all branch owners via Telegram
    Runs every day at 10:30 PM (configured in Celery Beat)
    """
    today = timezone.now().date()
    
    # Get all active branches
    branches = Branch.objects.filter(is_active=True)
    
    for branch in branches:
        try:
            # Calculate daily summary
            sales = Sale.objects.filter(
                branch=branch,
                sale_date__date=today,
                is_voided=False
            )
            
            summary = sales.aggregate(
                total_sales=Sum('total_price'),
                total_items=Sum('quantity'),
                cash_sales=Sum('total_price', filter=Q(payment_type='cash')),
                momo_sales=Sum('total_price', filter=Q(payment_type='momo'))
            )
            
            # Get top products
            top_products = sales.values('product__name').annotate(
                quantity=Sum('quantity')
            ).order_by('-quantity')[:5]
            
            # Get transaction count
            transaction_count = sales.count()
            
            # Send Telegram notification
            success = telegram_service.send_daily_summary(
                total_sales=float(summary['total_sales'] or 0),
                transaction_count=transaction_count,
                items_sold=summary['total_items'] or 0,
                branch_name=branch.name,
                date=today.strftime('%d %b %Y')
            )
            
            if success:
                logger.info(f"Daily summary sent via Telegram for {branch.name}")
            else:
                logger.error(f"Failed to send daily summary via Telegram for {branch.name}")
        
        except Exception as e:
            logger.error(f"Error sending daily summary for branch {branch.id}: {str(e)}")
            continue
    
    logger.info(f"Daily summary task completed for {branches.count()} branches")


@shared_task
def check_and_alert_low_stock():
    """
    Check all stock levels and send alerts for low stock items
    Can be run periodically or manually
    """
    stock_levels = StockLevel.objects.all()
    alerts_sent = 0
    
    for stock in stock_levels:
        if stock.is_low_stock:
            try:
                send_low_stock_alert.delay(
                    stock_id=str(stock.id),
                    product_name=stock.product.name,
                    branch_name=stock.branch.name,
                    remaining_quantity=stock.quantity,
                    owner_phone=stock.branch.owner.phone
                )
                alerts_sent += 1
            except Exception as e:
                logger.error(f"Error queuing low stock alert for {stock.id}: {str(e)}")
    
    logger.info(f"Queued {alerts_sent} low stock alerts")
    return alerts_sent
