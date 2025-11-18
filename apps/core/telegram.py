"""
Telegram notification service
"""
from decouple import config
import requests
import logging

logger = logging.getLogger(__name__)


class TelegramService:
    """Service for sending Telegram messages"""
    
    def __init__(self):
        self.bot_token = config('TELEGRAM_BOT_TOKEN', default=None)
        self.chat_id = config('TELEGRAM_CHAT_ID', default=None)
        
        if self.bot_token:
            self.enabled = True
            self.api_url = f"https://api.telegram.org/bot{self.bot_token}"
        else:
            self.enabled = False
            self.api_url = None
            logger.warning("Telegram notifications disabled: Bot token not configured")
    
    def send_message(self, message, chat_id=None, parse_mode='HTML'):
        """
        Send a Telegram message
        
        Args:
            message (str): Message content
            chat_id (str): Optional chat ID, defaults to configured TELEGRAM_CHAT_ID
            parse_mode (str): Message formatting (HTML or Markdown)
            
        Returns:
            bool: True if sent successfully, False otherwise
        """
        if not self.enabled:
            logger.info(f"Telegram disabled. Would send: {message}")
            return False
        
        # Use provided chat_id or fall back to configured one
        target_chat_id = chat_id or self.chat_id
        
        if not target_chat_id:
            logger.warning("No chat ID provided and TELEGRAM_CHAT_ID not configured")
            return False
        
        try:
            url = f"{self.api_url}/sendMessage"
            
            payload = {
                "chat_id": target_chat_id,
                "text": message,
                "parse_mode": parse_mode
            }
            
            response = requests.post(url, json=payload)
            response.raise_for_status()
            
            logger.info(f"Telegram message sent successfully to {target_chat_id}")
            return True
            
        except requests.exceptions.RequestException as e:
            logger.error(f"Failed to send Telegram message: {str(e)}")
            if hasattr(e, 'response') and e.response is not None:
                logger.error(f"Response: {e.response.text}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error sending Telegram message: {str(e)}")
            return False
    
    def send_low_stock_alert(self, product_name, current_stock, minimum_stock, branch_name, chat_id=None):
        """Send low stock alert"""
        message = f"""
🚨 <b>Low Stock Alert</b>

<b>Product:</b> {product_name}
<b>Branch:</b> {branch_name}
<b>Current Stock:</b> {current_stock} units
<b>Minimum Required:</b> {minimum_stock} units

⚠️ Please restock soon!

<i>- HappyPharmacy System</i>
        """.strip()
        
        return self.send_message(message, chat_id)
    
    def send_daily_summary(self, total_sales, transaction_count, items_sold, branch_name, date, chat_id=None):
        """Send daily sales summary"""
        message = f"""
📊 <b>Daily Sales Summary</b>

<b>Date:</b> {date}
<b>Branch:</b> {branch_name}

💰 <b>Total Sales:</b> ₵{total_sales:.2f}
📦 <b>Items Sold:</b> {items_sold}
🧾 <b>Transactions:</b> {transaction_count}

<i>- HappyPharmacy System</i>
        """.strip()
        
        return self.send_message(message, chat_id)
    
    def send_weekly_summary(self, total_sales, transaction_count, items_sold, top_product, branch_name, period, chat_id=None):
        """Send weekly sales summary"""
        message = f"""
📈 <b>Weekly Sales Summary</b>

<b>Period:</b> {period}
<b>Branch:</b> {branch_name}

💰 <b>Total Sales:</b> ₵{total_sales:.2f}
📦 <b>Items Sold:</b> {items_sold}
🧾 <b>Transactions:</b> {transaction_count}
🏆 <b>Top Product:</b> {top_product}

<i>- HappyPharmacy System</i>
        """.strip()
        
        return self.send_message(message, chat_id)
    
    def send_high_value_sale_alert(self, product_name, amount, employee_name, branch_name, chat_id=None):
        """Send alert for high-value sales"""
        message = f"""
💎 <b>High Value Sale Alert</b>

<b>Product:</b> {product_name}
<b>Amount:</b> ₵{amount:.2f}
<b>Employee:</b> {employee_name}
<b>Branch:</b> {branch_name}

<i>- HappyPharmacy System</i>
        """.strip()
        
        return self.send_message(message, chat_id)
    
    def send_new_employee_notification(self, employee_name, role, branch_name, chat_id=None):
        """Notify when new employee is added"""
        message = f"""
👤 <b>New Employee Added</b>

<b>Name:</b> {employee_name}
<b>Role:</b> {role.capitalize()}
<b>Branch:</b> {branch_name}

<i>- HappyPharmacy System</i>
        """.strip()
        
        return self.send_message(message, chat_id)


# Global instance
telegram_service = TelegramService()
