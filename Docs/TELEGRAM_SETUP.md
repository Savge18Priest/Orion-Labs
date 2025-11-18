# Telegram Notifications Setup

## Quick Setup

### 1. Get Your Chat ID

Send a message to your bot, then run:

```bash
# Get updates to find your chat ID
curl https://api.telegram.org/bot8236810639:AAE3BCwi1rY6Bltxoku4W_crH3edDPVeDZw/getUpdates
```

Or use this easier method:
1. Start a chat with [@userinfobot](https://t.me/userinfobot) on Telegram
2. Send `/start`
3. Copy your chat ID

### 2. Update .env File

Add your chat ID to `.env`:

```bash
TELEGRAM_BOT_TOKEN=8236810639:AAE3BCwi1rY6Bltxoku4W_crH3edDPVeDZw
TELEGRAM_CHAT_ID=your-chat-id-here
```

### 3. Test It

```bash
python manage.py test_telegram --type simple
```

Or specify a chat ID:

```bash
python manage.py test_telegram --chat-id YOUR_CHAT_ID --type simple
```

## Test Message Types

```bash
# Simple test message
python manage.py test_telegram --type simple

# Low stock alert
python manage.py test_telegram --type low_stock

# Daily sales summary
python manage.py test_telegram --type daily_summary

# High value sale alert
python manage.py test_telegram --type high_value

# New employee notification
python manage.py test_telegram --type new_employee
```

## Usage in Code

```python
from apps.core.telegram import telegram_service

# Send low stock alert
telegram_service.send_low_stock_alert(
    product_name='Paracetamol 500mg',
    current_stock=5,
    minimum_stock=20,
    branch_name='Osu Branch'
)

# Send daily summary
telegram_service.send_daily_summary(
    total_sales=1250.50,
    transaction_count=35,
    items_sold=120,
    branch_name='Osu Branch',
    date='2025-11-15'
)

# Send to different chat ID (optional)
telegram_service.send_message(
    "Custom message",
    chat_id='123456789'
)
```

## Features

✅ **Simple Setup** - Just bot token and chat ID
✅ **HTML Formatting** - Beautiful formatted messages
✅ **Multiple Chat Support** - Send to different chats
✅ **No Cost** - Telegram is completely free
✅ **Reliable** - No rate limits for moderate use
✅ **Instant** - Messages arrive in seconds

## Message Examples

### Low Stock Alert
```
🚨 Low Stock Alert

Product: Paracetamol 500mg
Branch: Osu Branch
Current Stock: 5 units
Minimum Required: 20 units

⚠️ Please restock soon!

- HappyPharmacy System
```

### Daily Summary
```
📊 Daily Sales Summary

Date: 2025-11-15
Branch: Osu Branch

💰 Total Sales: ₵1,250.50
📦 Items Sold: 120
🧾 Transactions: 35

- HappyPharmacy System
```

## Group Notifications

To send to a group:
1. Add your bot to the group
2. Make bot an admin (for sending messages)
3. Get the group chat ID (negative number like `-123456789`)
4. Use that as TELEGRAM_CHAT_ID

## Troubleshooting

**No messages received?**
- Check bot token is correct
- Verify chat ID is correct (get from @userinfobot)
- Make sure you've started a chat with the bot first
- Check logs for error messages

**Bot not responding?**
- Ensure bot token is valid
- Bot must be active (talk to @BotFather if issues)

## Next Steps

Integrate into your app:

1. **Low Stock Alerts** - Automatically notify when stock is low
2. **Daily Reports** - Schedule end-of-day summaries
3. **High Value Sales** - Alert on sales over ₵500
4. **Employee Actions** - Notify when employees are added/removed
