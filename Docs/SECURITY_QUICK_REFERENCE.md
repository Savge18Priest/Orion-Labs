# Security Quick Reference

Quick reference for HappyPharmacy security features.

## 🔐 Rate Limits

```
Login:        5 attempts/minute
Registration: 3 attempts/minute  
Password:     3 attempts/hour
Anonymous:    100 requests/day
User:         1000 requests/day
```

## 🛡️ Security Headers (Auto-Applied)

- X-Content-Type-Options: nosniff
- X-Frame-Options: DENY
- X-XSS-Protection: 1; mode=block
- Referrer-Policy: strict-origin-when-cross-origin
- Content-Security-Policy: (configured)
- Permissions-Policy: geolocation=(), microphone=(), camera=()

## 📝 Audit Logs

**Location**: `logs/audit.log`

**View logs**:
```bash
tail -f logs/audit.log
```

**Search logs**:
```bash
# Failed logins
grep "status_code.*401" logs/audit.log

# Specific user
grep "user_id.*5" logs/audit.log
```

## 🧹 Input Sanitization

**Import**:
```python
from apps.core.utils.sanitization import (
    sanitize_text_input,
    sanitize_html,
    sanitize_email,
    sanitize_phone_number,
    sanitize_filename
)
```

**Usage**:
```python
# Sanitize text
clean_text = sanitize_text_input(user_input, max_length=200)

# Sanitize email
clean_email = sanitize_email(email_input)
```

## 🚦 Apply Throttling

**Method 1 - Function-based view**:
```python
from apps.users.throttles import LoginThrottle

@api_view(['POST'])
@throttle_classes([LoginThrottle])
def my_view(request):
    pass
```

**Method 2 - ViewSet**:
```python
class MyViewSet(viewsets.ModelViewSet):
    def get_throttles(self):
        if self.action == 'create':
            return [RegisterThrottle()]
        return super().get_throttles()
```

## 🔧 Environment Variables

**Production Required**:
```env
DEBUG=False
SECRET_KEY=<generate-secure-key>
ALLOWED_HOSTS=yourdomain.com
AUDIT_LOG_ENABLED=True
TELEGRAM_BOT_TOKEN=<production-token>
```

**Generate SECRET_KEY**:
```bash
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

## 🚨 Security Incidents

**If credentials exposed**:
1. Regenerate SECRET_KEY immediately
2. Revoke Telegram bot token (@BotFather)
3. Change database passwords
4. Review audit logs
5. Notify affected users

**If under attack**:
1. Check audit logs: `tail -f logs/audit.log`
2. Review rate limit violations
3. Block IPs if necessary (firewall/reverse proxy)
4. Temporarily lower throttle rates

## 📊 Health Checks

**Quick security check**:
```bash
# Test security headers
curl -I https://yourdomain.com/api/products/

# Check rate limiting
# (make 6 login attempts rapidly)

# View recent logs
tail -20 logs/audit.log
```

## 📞 Emergency Contacts

- System Admin: [Add contact]
- Security Lead: [Add contact]
- On-Call Dev: [Add contact]

## 📚 Documentation

- Full guide: `SECURITY_IMPLEMENTATION.md`
- Deployment: `PRODUCTION_DEPLOYMENT.md`
- Setup: `SECURITY_SETUP.md`
