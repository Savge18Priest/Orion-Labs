# WhatsApp Notifications Setup Guide

This guide explains how to set up WhatsApp notifications for HappyPharmacy.

## Prerequisites

1. A Facebook Business account
2. WhatsApp Business API access
3. A verified phone number

## Setup Steps

### 1. Get WhatsApp Business API Access

1. Go to [Facebook Business](https://business.facebook.com/)
2. Create a business account if you don't have one
3. Go to [Meta for Developers](https://developers.facebook.com/)
4. Create a new app and select "Business" as the app type
5. Add "WhatsApp" product to your app

### 2. Get Your Credentials

From your WhatsApp Business API dashboard:

- **Access Token**: Found in the WhatsApp > Getting Started section
- **Phone Number ID**: Listed under your WhatsApp phone number
- **API URL**: Default is `https://graph.facebook.com/v18.0`

### 3. Configure Environment Variables

Add these to your `.env` file:

```bash
WHATSAPP_TOKEN=your-permanent-access-token-here
WHATSAPP_PHONE_ID=your-phone-number-id-here
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
```

**Important**: 
- Use a **permanent token** (not the temporary 24-hour token)
- Phone numbers should be in format: `233XXXXXXXXX` (without +)
- Ensure your WhatsApp Business number is verified

### 4. Test the Integration

Run the test command:

```bash
python manage.py test_whatsapp --phone 233XXXXXXXXX --type simple
```

Available test types:
- `simple` - Basic test message
- `low_stock` - Low stock alert
- `daily_summary` - Daily sales summary
- `high_value` - High value sale alert

## Usage Examples

### Send Low Stock Alert

```python
from apps.core.whatsapp import whatsapp_service

whatsapp_service.send_low_stock_alert(
    owner_phone='233XXXXXXXXX',
    product_name='Paracetamol 500mg',
    current_stock=5,
    minimum_stock=20,
    branch_name='Osu Branch'
)
```

### Send Daily Summary

```python
whatsapp_service.send_daily_summary(
    owner_phone='233XXXXXXXXX',
    total_sales=1250.50,
    transaction_count=35,
    items_sold=120,
    branch_name='Osu Branch',
    date='2025-11-15'
)
```

### Send High Value Sale Alert

```python
whatsapp_service.send_high_value_sale_alert(
    owner_phone='233XXXXXXXXX',
    product_name='Insulin 100IU',
    amount=450.00,
    employee_name='Kwame Mensah',
    branch_name='Osu Branch'
)
```

## Notification Types

### 1. Low Stock Alerts
Automatically sent when product stock falls below minimum threshold

### 2. Daily Sales Summary
Can be scheduled to send at end of day

### 3. Weekly Sales Summary
Summary of weekly performance

### 4. High Value Sale Alerts
Sent when a sale exceeds a certain threshold (e.g., ₵500)

### 5. New Employee Notifications
Alert when new employee is added to system

## Automated Notifications

To enable automatic notifications, you can:

1. **Use Django Signals** - Trigger notifications on model events
2. **Use Celery Tasks** - Schedule periodic summaries
3. **Use Django Management Commands** - Run via cron jobs

Example with signals:

```python
from django.db.models.signals import post_save
from django.dispatch import receiver
from apps.products.models import StockLevel
from apps.core.whatsapp import whatsapp_service

@receiver(post_save, sender=StockLevel)
def check_low_stock(sender, instance, **kwargs):
    if instance.quantity < instance.minimum_stock:
        owner = instance.branch.owner
        if owner.phone:
            whatsapp_service.send_low_stock_alert(
                owner_phone=owner.phone,
                product_name=instance.product.name,
                current_stock=instance.quantity,
                minimum_stock=instance.minimum_stock,
                branch_name=instance.branch.name
            )
```

## Troubleshooting

### Messages Not Sending

1. Check credentials are correct in `.env`
2. Verify phone number format (233XXXXXXXXX without +)
3. Check WhatsApp Business API dashboard for errors
4. Ensure phone number is verified in WhatsApp Business

### Rate Limits

- Free tier: 1000 messages per month
- For higher volume, upgrade to paid tier

### Common Errors

- `Invalid phone number`: Check format (no + or spaces)
- `Authentication failed`: Verify access token
- `Phone ID not found`: Check WHATSAPP_PHONE_ID is correct

## Best Practices

1. **Don't spam**: Only send important notifications
2. **Respect time zones**: Don't send notifications at night
3. **Keep messages concise**: WhatsApp messages should be brief
4. **Include branding**: Add "- HappyPharmacy System" at the end
5. **Test thoroughly**: Always test in sandbox first

## Cost Considerations

- WhatsApp Business API charges per conversation
- First 1000 messages/month are free
- After that, costs vary by country (Ghana: ~$0.04 per conversation)
- A "conversation" lasts 24 hours from first message

## Next Steps

1. Set up automatic low stock alerts
2. Schedule daily/weekly summaries
3. Configure high-value sale thresholds
4. Add employee notification preferences
