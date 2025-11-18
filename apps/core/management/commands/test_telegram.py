"""
Management command to test Telegram notifications
"""
from django.core.management.base import BaseCommand
from apps.core.telegram import telegram_service


class Command(BaseCommand):
    help = 'Test Telegram notification service'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--chat-id',
            type=str,
            help='Chat ID to send test message (get from @userinfobot)',
            required=False
        )
        parser.add_argument(
            '--type',
            type=str,
            choices=['simple', 'low_stock', 'daily_summary', 'high_value', 'new_employee'],
            default='simple',
            help='Type of test message to send'
        )
    
    def handle(self, *args, **options):
        chat_id = options.get('chat_id')
        msg_type = options['type']
        
        if not telegram_service.enabled:
            self.stdout.write(
                self.style.ERROR('Telegram service is not enabled. Please configure TELEGRAM_BOT_TOKEN.')
            )
            return
        
        if not chat_id and not telegram_service.chat_id:
            self.stdout.write(
                self.style.ERROR('Please provide --chat-id or set TELEGRAM_CHAT_ID in .env')
            )
            return
        
        self.stdout.write(f'Sending {msg_type} message to Telegram...')
        
        success = False
        
        if msg_type == 'simple':
            success = telegram_service.send_message(
                "🎉 Telegram notifications are working! This is a test message from HappyPharmacy.",
                chat_id=chat_id
            )
        
        elif msg_type == 'low_stock':
            success = telegram_service.send_low_stock_alert(
                product_name="Paracetamol 500mg",
                current_stock=5,
                minimum_stock=20,
                branch_name="Osu Branch",
                chat_id=chat_id
            )
        
        elif msg_type == 'daily_summary':
            success = telegram_service.send_daily_summary(
                total_sales=1250.50,
                transaction_count=35,
                items_sold=120,
                branch_name="Osu Branch",
                date="2025-11-15",
                chat_id=chat_id
            )
        
        elif msg_type == 'high_value':
            success = telegram_service.send_high_value_sale_alert(
                product_name="Insulin 100IU",
                amount=450.00,
                employee_name="Kwame Mensah",
                branch_name="Osu Branch",
                chat_id=chat_id
            )
        
        elif msg_type == 'new_employee':
            success = telegram_service.send_new_employee_notification(
                employee_name="Ama Serwaa",
                role="cashier",
                branch_name="Osu Branch",
                chat_id=chat_id
            )
        
        if success:
            self.stdout.write(self.style.SUCCESS('✓ Message sent successfully!'))
        else:
            self.stdout.write(self.style.ERROR('✗ Failed to send message'))
