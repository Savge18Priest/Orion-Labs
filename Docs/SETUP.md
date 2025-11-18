# PharmTrack Setup Guide

Complete setup instructions for the pharmacy sales and inventory management system.

## Prerequisites

- Python 3.11+
- PostgreSQL 14+
- Redis 7+
- Node.js 18+
- WhatsApp Business Account (for notifications)

## Backend Setup

### 1. Database Setup

```bash
# Install PostgreSQL and create database
sudo -u postgres psql

CREATE DATABASE pharmtrack_db;
CREATE USER pharmtrack_user WITH PASSWORD 'your_secure_password';
ALTER ROLE pharmtrack_user SET client_encoding TO 'utf8';
ALTER ROLE pharmtrack_user SET default_transaction_isolation TO 'read committed';
ALTER ROLE pharmtrack_user SET timezone TO 'UTC';
GRANT ALL PRIVILEGES ON DATABASE pharmtrack_db TO pharmtrack_user;
\q
```

### 2. Redis Setup

```bash
# Install Redis (Ubuntu/Debian)
sudo apt-get update
sudo apt-get install redis-server

# Start Redis
sudo systemctl start redis-server
sudo systemctl enable redis-server

# Verify Redis is running
redis-cli ping
# Should return: PONG
```

### 3. Python Environment

```bash
# Create and activate virtual environment
cd HappyPharmacy
python -m venv pharm
source pharm/bin/activate  # On Windows: pharm\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 4. Environment Configuration

Create `.env` file in project root:

```env
# Django Settings
SECRET_KEY=your-super-secret-key-change-this-in-production
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Database
DB_NAME=pharmtrack_db
DB_USER=pharmtrack_user
DB_PASSWORD=your_secure_password
DB_HOST=localhost
DB_PORT=5432

# Redis
REDIS_URL=redis://localhost:6379/0

# WhatsApp Cloud API
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_ACCESS_TOKEN=your_permanent_access_token

# CORS (add your frontend URL)
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173

# JWT Settings (optional - defaults are fine)
JWT_ACCESS_TOKEN_LIFETIME_MINUTES=1440
JWT_REFRESH_TOKEN_LIFETIME_DAYS=30
```

### 5. Database Migration

```bash
# Run migrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser
# Enter: email, password, role (owner), branch (leave blank for now)
```

### 6. Load Sample Data

```bash
# Create a branch first via Django admin or shell
python manage.py shell

from apps.users.models import Branch
branch = Branch.objects.create(name="Main Branch", location="Accra")
branch.save()
exit()

# Populate products
python manage.py populate_products
# This adds 36 common Ghana pharmacy products
```

### 7. Start Backend Services

Open 3 terminal windows:

**Terminal 1 - Django Server:**
```bash
source pharm/bin/activate
python manage.py runserver
# Runs on http://localhost:8000
```

**Terminal 2 - Celery Worker:**
```bash
source pharm/bin/activate
celery -A config worker -l info
# Processes background tasks (WhatsApp notifications)
```

**Terminal 3 - Celery Beat:**
```bash
source pharm/bin/activate
celery -A config beat -l info
# Schedules daily summary at 7 PM
```

### 8. Verify Backend

Visit http://localhost:8000/admin and login with superuser credentials.

Check API: http://localhost:8000/api/products/

## Frontend Setup

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Environment Configuration

Create `.env` file in `frontend/` directory:

```env
VITE_API_URL=http://localhost:8000
```

### 3. Start Development Server

```bash
npm run dev
# Runs on http://localhost:5173
```

### 4. Access Application

Open http://localhost:5173 in your browser.

**Default Login:**
- Email: your superuser email
- Password: your superuser password

## WhatsApp Setup (Optional)

### 1. Create Meta Developer Account

1. Go to https://developers.facebook.com
2. Create a new app → Business type
3. Add WhatsApp product

### 2. Get Credentials

1. **Phone Number ID**: 
   - Go to WhatsApp → API Setup
   - Copy "Phone number ID"

2. **Access Token**:
   - Go to WhatsApp → API Setup
   - Create a permanent token (System User)
   - Copy the token

3. Update `.env` with these values

### 3. Test WhatsApp

```bash
python manage.py shell

from apps.notifications.tasks import send_low_stock_alert
from apps.products.models import StockLevel

# Get a stock level
stock = StockLevel.objects.first()

# Test alert (replace with owner's phone)
send_low_stock_alert.delay(stock.id, '+233XXXXXXXXX')
```

## Production Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed production setup instructions.

### Quick Checklist

- [ ] Set `DEBUG=False`
- [ ] Use strong `SECRET_KEY`
- [ ] Configure proper `ALLOWED_HOSTS`
- [ ] Use PostgreSQL (not SQLite)
- [ ] Setup Redis for production
- [ ] Configure HTTPS
- [ ] Setup process manager (systemd/supervisor)
- [ ] Configure Nginx/Apache reverse proxy
- [ ] Setup log rotation
- [ ] Configure backup strategy

## Testing the System

### 1. Create Test Users

```bash
python manage.py shell

from apps.users.models import User, Branch

branch = Branch.objects.first()

# Create owner
owner = User.objects.create_user(
    email='owner@test.com',
    password='testpass123',
    first_name='John',
    last_name='Owner',
    role='owner',
    branch=branch
)

# Create attendant
attendant = User.objects.create_user(
    email='attendant@test.com',
    password='testpass123',
    first_name='Mary',
    last_name='Attendant',
    role='attendant',
    branch=branch
)
```

### 2. Test Sales Flow

1. Login as attendant
2. Go to Sales Entry
3. Search for a product (e.g., "Para")
4. Select "Paracetamol 500mg"
5. Set quantity to 2
6. Choose payment method (Cash or MoMo)
7. Click "Record Sale"
8. Verify stock decreased in admin
9. Check if low stock WhatsApp sent (if stock < 5)

### 3. Test Offline Mode

1. Open DevTools → Network
2. Select "Offline"
3. Record a sale
4. Check IndexedDB has pending sale
5. Go back online
6. Wait 30 seconds or click "Sync Now"
7. Verify sale synced to backend

### 4. Test Dashboard

1. Login as owner
2. Go to Dashboard
3. Verify today's total shows
4. Switch to "This Week" view
5. Check top products display
6. Verify low stock items show

## Troubleshooting

### Backend Issues

**Port 8000 already in use:**
```bash
# Find process
lsof -ti:8000
# Kill it
kill -9 <PID>
# Or use different port
python manage.py runserver 8001
```

**Database connection error:**
- Check PostgreSQL is running: `sudo systemctl status postgresql`
- Verify credentials in `.env`
- Check `pg_hba.conf` allows local connections

**Celery not processing tasks:**
- Check Redis is running: `redis-cli ping`
- Verify `REDIS_URL` in `.env`
- Check Celery logs for errors

**WhatsApp not sending:**
- Verify tokens are correct
- Check phone number format: +233XXXXXXXXX
- Test with WhatsApp test number first
- Check Celery worker logs

### Frontend Issues

**Module not found errors:**
```bash
rm -rf node_modules package-lock.json
npm install
```

**Vite CORS errors:**
- Check backend `CORS_ALLOWED_ORIGINS` includes `http://localhost:5173`
- Verify Django CORS middleware is installed

**IndexedDB not working:**
- Check browser privacy settings
- Private mode may block IndexedDB
- Try different browser

**PWA not installing:**
- Must use HTTPS (or localhost)
- Check manifest.json is valid
- Verify service worker registered

### Common Errors

**"CSRF token missing":**
- JWT authentication is used, not sessions
- Ensure Authorization header is set

**"Invalid token" on refresh:**
- Access token expired (24h default)
- Frontend should auto-refresh
- Check network tab for /token/refresh/ call

**Sales not syncing offline:**
- Check IndexedDB in DevTools → Application
- Verify SyncService is running
- Check browser console for errors

## Health Checks

### Backend Health
```bash
curl http://localhost:8000/api/products/
# Should return JSON product list
```

### Redis Health
```bash
redis-cli ping
# Should return: PONG
```

### Celery Health
```bash
celery -A config inspect active
# Should show active workers
```

### Database Health
```bash
python manage.py dbshell
\dt  # List tables
\q   # Quit
```

## Next Steps

1. **Customize Products**: Add your specific inventory via admin
2. **Setup Staff**: Create user accounts for your team
3. **Configure Branches**: Add multiple locations if needed
4. **Test Notifications**: Verify WhatsApp alerts work
5. **Train Users**: Show attendants the sales entry process
6. **Monitor**: Check daily summaries arrive at 7 PM

## Support

For issues or questions:
1. Check logs: `tail -f logs/django.log`
2. Check Celery logs in terminal
3. Review browser console for frontend errors
4. Test API endpoints directly with curl/Postman

## Security Notes

- **Never commit `.env` files**
- **Change default SECRET_KEY in production**
- **Use HTTPS in production**
- **Regularly update dependencies**
- **Backup database daily**
- **Rotate WhatsApp tokens periodically**
- **Use strong passwords for all users**

## Performance Tips

- Use PostgreSQL connection pooling (pgBouncer)
- Enable Redis persistence
- Configure Nginx for static files
- Enable gzip compression
- Use CDN for static assets
- Monitor Celery queue length
- Setup database indexes for large datasets

---

✅ Your pharmacy management system is now ready to use!
