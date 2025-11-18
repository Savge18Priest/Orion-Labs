"""
WhatsApp notification utilities
"""

import requests
import logging
from django.conf import settings

logger = logging.getLogger(__name__)


class WhatsAppService:
    """Service for sending WhatsApp messages via Cloud API"""
    
    def __init__(self):
        self.token = settings.WHATSAPP_TOKEN
        self.phone_id = settings.WHATSAPP_PHONE_ID
        self.api_url = f"{settings.WHATSAPP_API_URL}/{self.phone_id}/messages"
    
    def send_message(self, to_phone, message):
        """
        Send WhatsApp message
        
        Args:
            to_phone: Recipient phone number (format: +233XXXXXXXXX)
            message: Message text
        
        Returns:
            bool: True if successful, False otherwise
        """
        if not self.token or not self.phone_id:
            logger.error("WhatsApp credentials not configured")
            return False
        
        # Clean phone number
        to_phone = to_phone.replace(' ', '').replace('-', '')
        if to_phone.startswith('0'):
            to_phone = '+233' + to_phone[1:]
        elif not to_phone.startswith('+'):
            to_phone = '+' + to_phone
        
        headers = {
            'Authorization': f'Bearer {self.token}',
            'Content-Type': 'application/json'
        }
        
        payload = {
            'messaging_product': 'whatsapp',
            'recipient_type': 'individual',
            'to': to_phone,
            'type': 'text',
            'text': {
                'body': message
            }
        }
        
        try:
            response = requests.post(
                self.api_url,
                headers=headers,
                json=payload,
                timeout=10
            )
            
            if response.status_code == 200:
                logger.info(f"WhatsApp message sent successfully to {to_phone}")
                return True
            else:
                logger.error(f"WhatsApp API error: {response.status_code} - {response.text}")
                return False
        
        except requests.exceptions.RequestException as e:
            logger.error(f"Error sending WhatsApp message: {str(e)}")
            return False


def format_low_stock_message(branch_name, product_name, remaining_quantity):
    """Format low stock alert message"""
    return f"""🔴 Low Stock Alert

Branch: {branch_name}
Product: {product_name}
Remaining: {remaining_quantity} units

Please restock soon."""


def format_daily_summary_message(branch_name, date, summary_data):
    """
    Format daily summary message
    
    Args:
        branch_name: Branch name
        date: Date string
        summary_data: Dictionary with summary statistics
    """
    message = f"""📊 Daily Summary - {branch_name}
Date: {date}

💰 Total Sales: ₵{summary_data['total_sales']:.2f}
💵 Cash: ₵{summary_data['cash_sales']:.2f}
📱 MoMo: ₵{summary_data['momo_sales']:.2f}
🛍️ Items Sold: {summary_data['total_items']}

📈 Top Sellers:"""
    
    for idx, product in enumerate(summary_data['top_products'][:5], 1):
        message += f"\n{idx}. {product['name']} - {product['quantity']} units"
    
    if summary_data.get('low_stock_items'):
        message += "\n\n⚠️ Low Stock Items:"
        for item in summary_data['low_stock_items'][:5]:
            message += f"\n• {item['name']} ({item['quantity']} left)"
    
    return message
