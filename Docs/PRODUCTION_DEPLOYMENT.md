# Production Deployment Security Checklist

This comprehensive checklist ensures your HappyPharmacy application is secure and ready for production deployment.

## 📋 Pre-Deployment Security Checklist

### 1. Environment Variables Configuration

#### Critical Settings
- [ ] **SECRET_KEY**: Generate a new cryptographically secure key
  ```bash
  python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
  ```
  - **Never** reuse development or staging keys in production
  - Store securely (use environment variables, not `.env` files in production)
  - Minimum 50 characters, completely random

- [ ] **DEBUG**: Set to `False`
  ```env
  DEBUG=False
  ```
  - Prevents exposure of stack traces and sensitive information
  - Critical for security

- [ ] **ALLOWED_HOSTS**: Configure with your production domain(s)
  ```env
  ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
  ```
  - Never use `*` (wildcard) in production
  - Include all domains that will serve the application

#### Telegram Bot Security
- [ ] **TELEGRAM_BOT_TOKEN**: Create a production-specific bot
  - Create a new bot via [@BotFather](https://t.me/BotFather)
  - Use a different bot token than development
  - Store securely, never commit to version control
  - Revoke old tokens if compromised

- [ ] **TELEGRAM_CHAT_ID**: Verify correct chat/group ID
  - Test notifications before going live
  - Ensure only authorized users receive alerts

#### Database
- [ ] **DATABASE_URL**: Configure production database
  - Use PostgreSQL for production (not SQLite)
  - Use strong database passwords (16+ characters, mixed case, numbers, symbols)
  - Enable SSL connections
  - Restrict database access by IP address
  - Regular backups configured

#### CORS Configuration
- [ ] **CORS_ALLOWED_ORIGINS**: Whitelist only trusted domains
  ```env
  CORS_ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
  ```
  - Use HTTPS URLs only
  - Never use wildcards or allow all origins
  - Include only your frontend domain(s)

### 2. Django Security Settings

#### SSL/HTTPS Configuration
- [ ] **SECURE_SSL_REDIRECT**: Redirect all HTTP to HTTPS
  ```python
  SECURE_SSL_REDIRECT = True
  ```

- [ ] **SECURE_HSTS_SECONDS**: Enable HTTP Strict Transport Security
  ```python
  SECURE_HSTS_SECONDS = 31536000  # 1 year
  SECURE_HSTS_INCLUDE_SUBDOMAINS = True
  SECURE_HSTS_PRELOAD = True
  ```

#### Cookie Security
- [ ] **SESSION_COOKIE_SECURE**: Require HTTPS for session cookies
  ```python
  SESSION_COOKIE_SECURE = True
  SESSION_COOKIE_HTTPONLY = True
  SESSION_COOKIE_SAMESITE = 'Strict'
  ```

- [ ] **CSRF_COOKIE_SECURE**: Require HTTPS for CSRF cookies
  ```python
  CSRF_COOKIE_SECURE = True
  CSRF_COOKIE_HTTPONLY = True
  CSRF_COOKIE_SAMESITE = 'Strict'
  ```

#### Content Security
- [ ] **SECURE_CONTENT_TYPE_NOSNIFF**: Prevent MIME sniffing
  ```python
  SECURE_CONTENT_TYPE_NOSNIFF = True
  ```

- [ ] **SECURE_BROWSER_XSS_FILTER**: Enable XSS filter
  ```python
  SECURE_BROWSER_XSS_FILTER = True
  ```

- [ ] **X_FRAME_OPTIONS**: Prevent clickjacking
  ```python
  X_FRAME_OPTIONS = 'DENY'
  ```

### 3. Rate Limiting & Throttling

- [ ] **Verify throttle rates** are appropriate for production load
  - Login: 5 attempts/minute (configured)
  - Registration: 3 attempts/minute (configured)
  - Anonymous users: 100 requests/day (configured)
  - Authenticated users: 1000 requests/day (configured)

- [ ] **Test rate limiting** with actual load patterns
- [ ] **Monitor throttle logs** for potential attacks
- [ ] **Adjust rates** based on legitimate usage patterns

### 4. Authentication & Authorization

- [ ] **JWT Token Configuration**
  - Access token lifetime: 24 hours (adjust if needed)
  - Refresh token lifetime: 30 days (adjust if needed)
  - Token blacklisting enabled
  - Token rotation enabled

- [ ] **Password Requirements**
  - Minimum 8 characters (configured)
  - Complexity requirements enabled
  - Common password validation enabled

- [ ] **User Permissions**
  - Review all role-based access controls
  - Test owner vs attendant permissions
  - Verify branch-level data isolation

### 5. Audit Logging

- [ ] **Enable audit logging** in production
  ```env
  AUDIT_LOG_ENABLED=True
  ```

- [ ] **Configure log rotation** to prevent disk space issues
  ```bash
  # Install logrotate configuration
  # Example: /etc/logrotate.d/happypharmacy
  ```

- [ ] **Review audit logs regularly** for suspicious activity
- [ ] **Set up alerts** for critical security events:
  - Multiple failed login attempts
  - Password reset requests
  - Administrative actions
  - Unusual API access patterns

### 6. Security Headers

The following security headers are automatically added by `SecurityHeadersMiddleware`:
- [ ] **X-Content-Type-Options**: nosniff (configured)
- [ ] **X-Frame-Options**: DENY (configured)
- [ ] **X-XSS-Protection**: 1; mode=block (configured)
- [ ] **Referrer-Policy**: strict-origin-when-cross-origin (configured)
- [ ] **Content-Security-Policy**: Configured (review and adjust)
- [ ] **Permissions-Policy**: Configured (review and adjust)

**Action Required**: Review and customize CSP directives in `apps/core/middleware/security.py`

### 7. Input Sanitization

- [ ] **Verify sanitization** is applied to user inputs:
  - Product names (configured)
  - User profile data
  - Search queries
  - File uploads (if implemented)

- [ ] **Test XSS prevention** with malicious inputs
- [ ] **Test SQL injection prevention** (Django ORM provides this)

### 8. Database Security

- [ ] **Use connection pooling** for performance
- [ ] **Enable query logging** for audit trail
- [ ] **Configure backup strategy**:
  - Daily automated backups
  - Test restoration process
  - Off-site backup storage
  - Backup encryption

- [ ] **Restrict database user permissions**:
  - Application user: Only CRUD on specific tables
  - No DROP, TRUNCATE, or admin privileges
  - Separate admin user for maintenance

### 9. File & Static Assets

- [ ] **Static files collected** and served securely
  ```bash
  python manage.py collectstatic --noinput
  ```

- [ ] **Media files** (if applicable):
  - Stored outside web root
  - Access controlled by Django views
  - File type validation
  - Size limits enforced

- [ ] **WhiteNoise configured** for static file serving (already in MIDDLEWARE)

### 10. Celery & Background Tasks

- [ ] **Redis security**:
  - Password protection enabled
  - Bind to localhost only (if on same server)
  - No public access

- [ ] **Celery workers**:
  - Running as non-root user
  - Auto-restart on failure
  - Process supervision (systemd/supervisor)

- [ ] **Task monitoring**:
  - Celery beat scheduler running
  - Failed task alerts configured
  - Task execution logs reviewed

### 11. Server & Infrastructure

#### Web Server
- [ ] **Use production WSGI server** (Gunicorn/uWSGI)
  ```bash
  # Example Gunicorn command
  gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3
  ```

- [ ] **Configure reverse proxy** (Nginx/Apache)
  - SSL/TLS certificate installed (Let's Encrypt recommended)
  - Rate limiting at reverse proxy level
  - DDoS protection
  - Request size limits

#### Operating System
- [ ] **System updates** applied
- [ ] **Firewall configured**:
  - Only necessary ports open (80, 443, SSH)
  - SSH on non-standard port (optional)
  - Fail2ban or similar installed

- [ ] **Security monitoring** tools:
  - Intrusion detection system (IDS)
  - Log monitoring (fail2ban, ossec)
  - System resource monitoring

### 12. Third-Party Services

- [ ] **Telegram Bot**:
  - Webhook configured (if used)
  - Bot commands reviewed and secured
  - Rate limits understood

- [ ] **API integrations**:
  - All API keys rotated for production
  - Keys stored in environment variables
  - API rate limits understood

### 13. Code Security

- [ ] **Dependency vulnerabilities** checked
  ```bash
  pip install safety
  safety check
  ```

- [ ] **Remove debug packages** from production
  - django-debug-toolbar
  - Any development-only packages

- [ ] **Code review completed**:
  - No hardcoded credentials
  - No commented-out sensitive code
  - No debug print statements

### 14. Monitoring & Alerting

- [ ] **Error tracking** configured (Sentry, Rollbar, etc.)
- [ ] **Uptime monitoring** configured (UptimeRobot, Pingdom, etc.)
- [ ] **Performance monitoring** (New Relic, Datadog, etc.)
- [ ] **Log aggregation** (ELK stack, CloudWatch, etc.)

- [ ] **Alerts configured for**:
  - Application errors (500 errors)
  - High error rates
  - Downtime
  - Disk space usage
  - High CPU/memory usage
  - Failed background tasks

### 15. Backup & Recovery

- [ ] **Backup strategy documented**
- [ ] **Backup restoration tested**
- [ ] **Database backups**:
  - Frequency: Daily (minimum)
  - Retention: 30 days (minimum)
  - Encryption: Enabled
  - Off-site storage: Configured

- [ ] **Code backups**:
  - Git repository backed up
  - Tagged releases for each deployment

- [ ] **Disaster recovery plan** documented

### 16. Compliance & Legal

- [ ] **Privacy policy** published (if collecting personal data)
- [ ] **Terms of service** published
- [ ] **Data retention policy** defined and implemented
- [ ] **GDPR compliance** reviewed (if serving EU users)
- [ ] **Local regulations** reviewed (Ghana data protection laws)

### 17. Testing

- [ ] **Security testing completed**:
  - [ ] Penetration testing
  - [ ] Vulnerability scanning
  - [ ] XSS testing
  - [ ] CSRF testing
  - [ ] SQL injection testing
  - [ ] Authentication bypass testing

- [ ] **Load testing** completed:
  - Expected concurrent users tested
  - Database performance under load
  - API endpoints under load

- [ ] **Backup restoration** tested

### 18. Documentation

- [ ] **Deployment procedures** documented
- [ ] **Rollback procedures** documented
- [ ] **Incident response plan** documented
- [ ] **Contact information** for emergencies
- [ ] **Architecture diagrams** created
- [ ] **API documentation** current

### 19. Team Readiness

- [ ] **Team trained** on security best practices
- [ ] **Incident response roles** assigned
- [ ] **On-call schedule** established
- [ ] **Escalation procedures** defined

---

## 🚀 Deployment Steps

### Step 1: Prepare Environment

```bash
# 1. Set up production environment variables
cp .env.example .env.production

# 2. Generate new SECRET_KEY
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"

# 3. Update .env.production with all production values
nano .env.production
```

### Step 2: Database Setup

```bash
# 1. Create production database
createdb happypharmacy_production

# 2. Run migrations
python manage.py migrate --settings=config.settings.production

# 3. Create superuser
python manage.py createsuperuser --settings=config.settings.production

# 4. Collect static files
python manage.py collectstatic --noinput --settings=config.settings.production
```

### Step 3: Start Services

```bash
# 1. Start Gunicorn (with supervisor/systemd)
gunicorn config.wsgi:application \
  --bind 0.0.0.0:8000 \
  --workers 3 \
  --timeout 120 \
  --access-logfile /var/log/happypharmacy/access.log \
  --error-logfile /var/log/happypharmacy/error.log

# 2. Start Celery worker
celery -A config worker \
  --loglevel=info \
  --logfile=/var/log/happypharmacy/celery.log

# 3. Start Celery beat (scheduler)
celery -A config beat \
  --loglevel=info \
  --logfile=/var/log/happypharmacy/celery-beat.log
```

### Step 4: Verify Deployment

```bash
# 1. Check application health
curl https://yourdomain.com/api/health/

# 2. Check database connectivity
python manage.py dbshell --settings=config.settings.production

# 3. Check Celery tasks
python manage.py shell --settings=config.settings.production
# >>> from apps.notifications.tasks import send_daily_summary
# >>> send_daily_summary.delay()

# 4. Check logs
tail -f /var/log/happypharmacy/error.log
tail -f /var/log/happypharmacy/audit.log
```

### Step 5: Post-Deployment

- [ ] Test all critical user flows
- [ ] Verify Telegram notifications work
- [ ] Check audit logs are being written
- [ ] Verify rate limiting is active
- [ ] Monitor error rates for first 24 hours
- [ ] Review and document any issues

---

## 🔧 Post-Deployment Maintenance

### Daily
- [ ] Review error logs
- [ ] Check audit logs for suspicious activity
- [ ] Monitor uptime and performance metrics

### Weekly
- [ ] Review security alerts
- [ ] Check backup integrity
- [ ] Review failed Celery tasks
- [ ] Update security patches

### Monthly
- [ ] Dependency updates (with testing)
- [ ] Security audit review
- [ ] Performance optimization review
- [ ] Backup restoration test

### Quarterly
- [ ] Full security audit
- [ ] Penetration testing
- [ ] Disaster recovery drill
- [ ] Review and update security policies

---

## 🚨 Incident Response

### If Credentials Are Compromised

1. **Immediately**:
   - Regenerate all affected credentials
   - Rotate SECRET_KEY (will invalidate all sessions)
   - Revoke and regenerate Telegram bot token
   - Change database passwords
   - Update application configuration

2. **Within 1 Hour**:
   - Review access logs for unauthorized activity
   - Notify affected users if personal data accessed
   - Document the incident

3. **Within 24 Hours**:
   - Conduct post-mortem
   - Update security procedures
   - Implement additional safeguards

### If Under Attack

1. **DDoS**: Enable CloudFlare or similar protection
2. **Brute Force**: Verify rate limiting is active, temporarily lower limits
3. **Data Breach**: Follow incident response plan, notify authorities if required

---

## 📞 Emergency Contacts

Document key contacts:
- [ ] System Administrator: 
- [ ] Database Administrator: 
- [ ] Security Lead: 
- [ ] Hosting Provider Support: 
- [ ] On-Call Developer: 

---

## ✅ Final Pre-Launch Checklist

Before going live:
- [ ] All items in this checklist completed
- [ ] Penetration testing completed and issues resolved
- [ ] Load testing completed successfully
- [ ] Backup and recovery tested
- [ ] Team trained and ready
- [ ] Monitoring and alerts configured
- [ ] Documentation complete and accessible
- [ ] Incident response plan reviewed
- [ ] Customer support ready
- [ ] Marketing/announcement materials ready

---

## 📚 Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Django Security Best Practices](https://docs.djangoproject.com/en/stable/topics/security/)
- [Django Deployment Checklist](https://docs.djangoproject.com/en/stable/howto/deployment/checklist/)
- [NIST Cybersecurity Framework](https://www.nist.gov/cyberframework)

---

**Last Updated**: 2025-11-17  
**Version**: 1.0  
**Maintained By**: Development Team
