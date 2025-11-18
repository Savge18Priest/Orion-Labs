"""
Development settings
"""

from .base import *

DEBUG = True

ALLOWED_HOSTS = ['localhost', '127.0.0.1']

# Database - inherit from base.py (uses .env DATABASE_URL or defaults to SQLite)
# No need to override DATABASES here - base.py handles it

# CORS - allow all origins in development
CORS_ALLOW_ALL_ORIGINS = True

# CSRF - Allow all trusted origins in development
CSRF_TRUSTED_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:3000']

# Email backend for development - Use SMTP to actually send emails
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'

# Disable some security features in development
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
