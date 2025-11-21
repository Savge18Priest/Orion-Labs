# System Optimization & Scaling Guide

## Current Architecture Analysis

### ✅ What's Already Optimized
1. **Database Connection Pooling**: `conn_max_age=600` (10 minutes)
2. **Query Optimization**: Some views use `select_related('branch')` for efficient joins
3. **Celery Integration**: Background task processing for notifications
4. **Redis Backend**: Ready for caching and async operations
5. **JWT Authentication**: Stateless, scalable authentication
6. **IndexedDB**: Offline-first capability reduces server load

---

## Optimization Strategies by User Growth Stage

### 🔵 Stage 1: 10-100 Users (Current)
**Status**: Basic optimizations needed

#### Immediate Improvements

1. **Add Database Indexes**
```python
# apps/users/models.py
class User(AbstractBaseUser):
    email = models.EmailField(unique=True, db_index=True)  # Add index
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, db_index=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, db_index=True)
    
    class Meta:
        indexes = [
            models.Index(fields=['email', 'is_active']),
            models.Index(fields=['branch', 'role']),
        ]

# apps/sales/models.py
class Sale(models.Model):
    class Meta:
        indexes = [
            models.Index(fields=['sale_date', 'branch']),
            models.Index(fields=['attendant', 'sale_date']),
            models.Index(fields=['product', 'sale_date']),
            models.Index(fields=['-sale_date']),  # Descending for recent sales
        ]

# apps/products/models.py
class Product(models.Model):
    class Meta:
        indexes = [
            models.Index(fields=['name', 'branch']),
            models.Index(fields=['branch', 'current_stock']),
            models.Index(fields=['is_low_stock', 'branch']),
        ]
```

2. **Enable Django Caching**
```python
# config/settings/base.py
CACHES = {
    'default': {
        'BACKEND': 'django_redis.cache.RedisCache',
        'LOCATION': config('REDIS_URL', default='redis://localhost:6379/1'),
        'OPTIONS': {
            'CLIENT_CLASS': 'django_redis.client.DefaultClient',
            'CONNECTION_POOL_KWARGS': {'max_connections': 50},
            'SOCKET_CONNECT_TIMEOUT': 5,
            'SOCKET_TIMEOUT': 5,
        },
        'KEY_PREFIX': 'pharmtrack',
        'TIMEOUT': 300,  # 5 minutes default
    }
}

# Add cache to views
from django.views.decorators.cache import cache_page
from django.utils.decorators import method_decorator

@method_decorator(cache_page(60 * 5), name='dispatch')  # 5 min cache
class ProductViewSet(viewsets.ModelViewSet):
    # ... existing code
```

3. **Optimize QuerySets Everywhere**
```python
# apps/users/views.py - Add to ALL viewsets
def get_queryset(self):
    return User.objects.select_related('branch').prefetch_related('sales_set')

# apps/sales/views.py
def get_queryset(self):
    return Sale.objects.select_related(
        'product', 'branch', 'attendant'
    ).order_by('-sale_date')

# apps/products/views.py
def get_queryset(self):
    return Product.objects.select_related('branch').prefetch_related('sales')
```

4. **Add Pagination Settings**
```python
# config/settings/base.py
REST_FRAMEWORK = {
    # ... existing settings
    'PAGE_SIZE': 50,
    'MAX_PAGE_SIZE': 100,
}
```

---

### 🟢 Stage 2: 100-1,000 Users
**Focus**: Database optimization, caching strategy

#### Required Changes

1. **Switch to PostgreSQL** (if not already)
```bash
# .env
DATABASE_URL=postgresql://user:password@localhost:5432/pharmtrack
```

2. **Implement Query Result Caching**
```python
# apps/sales/views.py
from django.core.cache import cache

class SaleViewSet(viewsets.ModelViewSet):
    def list(self, request, *args, **kwargs):
        cache_key = f'sales_list_{request.user.id}_{request.query_params}'
        cached_data = cache.get(cache_key)
        
        if cached_data:
            return Response(cached_data)
        
        response = super().list(request, *args, **kwargs)
        cache.set(cache_key, response.data, timeout=300)  # 5 min
        return response
```

3. **Add Database Read Replicas**
```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'pharmtrack',
        'USER': 'master_user',
        'PASSWORD': 'password',
        'HOST': 'master.db.server',
        'PORT': '5432',
        'OPTIONS': {
            'connect_timeout': 10,
        },
    },
    'replica': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'pharmtrack',
        'USER': 'replica_user',
        'PASSWORD': 'password',
        'HOST': 'replica.db.server',
        'PORT': '5432',
        'OPTIONS': {
            'connect_timeout': 10,
        },
    }
}

# Use replica for reads
class DatabaseRouter:
    def db_for_read(self, model, **hints):
        return 'replica'
    
    def db_for_write(self, model, **hints):
        return 'default'
```

4. **Implement Background Tasks for Heavy Operations**
```python
# apps/sales/tasks.py
from celery import shared_task

@shared_task
def generate_daily_report(branch_id, date):
    """Generate sales report asynchronously"""
    # Heavy computation here
    pass

@shared_task
def sync_offline_sales():
    """Process offline sales in background"""
    pass

# Use in views
def generate_report(request):
    generate_daily_report.delay(branch_id, date)
    return Response({'message': 'Report generation started'})
```

5. **Add API Response Compression**
```python
# config/settings/base.py
MIDDLEWARE = [
    'django.middleware.gzip.GZipMiddleware',  # Add at top
    # ... other middleware
]
```

---

### 🟡 Stage 3: 1,000-10,000 Users
**Focus**: Distributed architecture, CDN, load balancing

#### Infrastructure Changes

1. **Load Balancer Setup**
```nginx
# nginx.conf
upstream django_app {
    least_conn;
    server app1.pharmtrack.com:8000 weight=3;
    server app2.pharmtrack.com:8000 weight=3;
    server app3.pharmtrack.com:8000 weight=2;
}

server {
    listen 80;
    server_name pharmtrack.com;
    
    location / {
        proxy_pass http://django_app;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    
    location /static/ {
        alias /var/www/static/;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
```

2. **CDN for Static Assets**
```python
# config/settings/production.py
AWS_STORAGE_BUCKET_NAME = 'pharmtrack-static'
AWS_S3_REGION_NAME = 'us-east-1'
AWS_S3_CUSTOM_DOMAIN = f'{AWS_STORAGE_BUCKET_NAME}.s3.amazonaws.com'

STATICFILES_STORAGE = 'storages.backends.s3boto3.S3Boto3Storage'
STATIC_URL = f'https://{AWS_S3_CUSTOM_DOMAIN}/static/'
```

3. **Redis Cluster for Caching**
```python
CACHES = {
    'default': {
        'BACKEND': 'django_redis.cache.RedisCache',
        'LOCATION': [
            'redis://redis1:6379/1',
            'redis://redis2:6379/1',
            'redis://redis3:6379/1',
        ],
        'OPTIONS': {
            'CLIENT_CLASS': 'django_redis.client.ShardClient',
        }
    }
}
```

4. **Database Connection Pooling (PgBouncer)**
```ini
# pgbouncer.ini
[databases]
pharmtrack = host=postgres.server dbname=pharmtrack

[pgbouncer]
pool_mode = transaction
max_client_conn = 1000
default_pool_size = 25
reserve_pool_size = 5
```

5. **Implement Rate Limiting per User**
```python
REST_FRAMEWORK = {
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.AnonRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'user': '1000/hour',
        'anon': '100/hour',
    }
}
```

---

### 🔴 Stage 4: 10,000+ Users
**Focus**: Microservices, message queues, horizontal scaling

#### Advanced Architecture

1. **Separate Services**
```
┌─────────────────┐
│  Load Balancer  │
└────────┬────────┘
         │
    ┌────┴────┐
    │         │
┌───▼────┐ ┌──▼──────┐
│Auth API│ │Sales API│
└───┬────┘ └──┬──────┘
    │         │
    └────┬────┘
         │
    ┌────▼─────────┐
    │PostgreSQL DB │
    │  (Sharded)   │
    └──────────────┘
```

2. **Database Sharding by Branch**
```python
class BranchShardRouter:
    def db_for_read(self, model, **hints):
        if 'branch_id' in hints:
            return f'shard_{hints["branch_id"] % 4}'
        return 'default'
```

3. **Message Queue for Async Operations**
```python
# Use RabbitMQ/SQS for event-driven architecture
from kombu import Queue

CELERY_QUEUES = (
    Queue('high_priority', routing_key='high'),
    Queue('normal_priority', routing_key='normal'),
    Queue('low_priority', routing_key='low'),
)

# Route tasks
CELERY_ROUTES = {
    'sales.tasks.process_sale': {'queue': 'high_priority'},
    'reports.tasks.generate_report': {'queue': 'low_priority'},
}
```

4. **Elasticsearch for Search**
```python
# Replace database search with Elasticsearch
from elasticsearch_dsl import Document, Text, Date

class ProductDocument(Document):
    name = Text()
    category = Text()
    branch = Text()
    
    class Index:
        name = 'products'
```

---

## Monitoring & Performance Tracking

### Essential Metrics to Monitor

1. **Database Performance**
```python
# Install django-silk for profiling
INSTALLED_APPS += ['silk']
MIDDLEWARE += ['silk.middleware.SilkyMiddleware']

# Monitor slow queries
SILKY_PYTHON_PROFILER = True
SILKY_MAX_REQUEST_BODY_SIZE = 1024
```

2. **Application Performance Monitoring (APM)**
```python
# Use Sentry for error tracking
import sentry_sdk
from sentry_sdk.integrations.django import DjangoIntegration

sentry_sdk.init(
    dsn="your-sentry-dsn",
    integrations=[DjangoIntegration()],
    traces_sample_rate=0.1,  # 10% of transactions
)
```

3. **Key Metrics Dashboard**
- Request/Response times
- Database query count per request
- Cache hit/miss ratio
- Celery task queue length
- Active user sessions
- Error rates

---

## Quick Wins (Implement Now)

### 1. Add These Indexes (5 minutes)
```bash
python manage.py makemigrations
python manage.py migrate
```

### 2. Enable Query Optimization (10 minutes)
Add `select_related` and `prefetch_related` to all viewsets

### 3. Install Redis (15 minutes)
```bash
pip install django-redis
# Update settings.py with CACHES config
```

### 4. Enable Compression (2 minutes)
Add `GZipMiddleware` to settings

### 5. Database Connection Pooling (Already done!)
✅ `conn_max_age=600` already configured

---

## Estimated Capacity by Configuration

| Configuration | Max Concurrent Users | Response Time | Database |
|--------------|---------------------|---------------|----------|
| Current (SQLite) | 10-50 | ~200ms | SQLite |
| + Indexes | 50-200 | ~100ms | SQLite/PostgreSQL |
| + Redis Cache | 200-1,000 | ~50ms | PostgreSQL |
| + Load Balancer | 1,000-5,000 | ~30ms | PostgreSQL + Replica |
| + Microservices | 5,000-50,000 | ~20ms | PostgreSQL Cluster |
| + Full CDN/Sharding | 50,000+ | ~10ms | Distributed System |

---

## Cost Optimization

### Infrastructure Costs by Stage

**Stage 1 (10-100 users)**
- Single VPS: $10-20/month
- Database: Free tier
- Total: ~$20/month

**Stage 2 (100-1,000 users)**
- App Servers (2x): $40/month
- PostgreSQL: $15/month
- Redis: $10/month
- Total: ~$65/month

**Stage 3 (1,000-10,000 users)**
- Load Balancer: $20/month
- App Servers (3x): $120/month
- Database (managed): $100/month
- Redis Cluster: $50/month
- CDN: $30/month
- Total: ~$320/month

**Stage 4 (10,000+ users)**
- Cloud infrastructure: $1,000-5,000/month
- Depends on exact requirements

---

## Next Steps

1. ✅ Add database indexes (immediate)
2. ✅ Enable Redis caching (this week)
3. ⏳ Migrate to PostgreSQL (if not done)
4. ⏳ Add query optimization to all views
5. ⏳ Set up monitoring (Sentry + Prometheus)
6. ⏳ Load testing with Locust/JMeter

---

## Load Testing Command
```bash
# Install locust
pip install locust

# Create locustfile.py
locust -f tests/load_test.py --host=http://localhost:8000

# Test with 100 concurrent users
locust -f tests/load_test.py --users 100 --spawn-rate 10
```

---

**Remember**: Premature optimization is the root of all evil. Implement optimizations based on actual metrics and user growth, not speculation.
