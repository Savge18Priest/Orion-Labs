# PharmTrack - Pharmacy Sales & Inventory Management System

A simple, offline-capable web application for pharmacy attendants in Ghana to record sales and track inventory with automatic WhatsApp notifications for owners.

## 🎯 Features

- **Sales Entry**: Quick and easy sales recording with product search
- **Offline Support**: Works without internet, syncs when connection returns
- **Automatic Stock Reduction**: Stock levels update automatically after each sale
- **WhatsApp Notifications**: 
  - Low stock alerts when inventory runs low
  - Daily sales summaries at 7 PM
- **Mobile-First Design**: Optimized for phone usage
- **Role-Based Access**: Separate views for owners and attendants

## 🏗️ Tech Stack

### Backend
- Django 5.0+
- Django REST Framework
- PostgreSQL
- Celery + Redis (background tasks)
- WhatsApp Cloud API

### Frontend
- React 18+
- TailwindCSS
- React Query
- IndexedDB (offline storage)
- Progressive Web App (PWA)

## 📋 Prerequisites

- Python 3.10+
- Node.js 18+
- PostgreSQL 14+
- Redis 6+

## 🚀 Quick Start

### Option 1: Automated Setup (Recommended)

**Windows (PowerShell):**
```powershell
.\start-dev.ps1
```

**Linux/Mac:**
```bash
chmod +x start-dev.sh
./start-dev.sh
```

This will automatically start:
- Django server (http://localhost:8000)
- Celery worker (background tasks)
- Celery beat (scheduled tasks)
- React frontend (http://localhost:5173)

To stop all services:
```powershell
.\stop-dev.ps1  # Windows
./stop-dev.sh   # Linux/Mac
```

### Option 2: Manual Setup

See [SETUP.md](SETUP.md) for detailed manual installation instructions.

## 📖 Documentation

- **[SETUP.md](SETUP.md)** - Complete setup guide with troubleshooting
- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Production deployment instructions
- **[API_DOCS.md](API_DOCS.md)** - API endpoints and examples
- **[frontend/README.md](frontend/README.md)** - Frontend-specific documentation

## 🎯 First Time Setup

After installation, follow these steps:

### Backend Setup

1. **Create and activate virtual environment**
```powershell
python -m venv pharm
.\pharm\Scripts\Activate.ps1  # Windows
source pharm/bin/activate      # Linux/Mac
```

3. **Install dependencies**
```powershell
pip install -r requirements.txt
```

4. **Create .env file**
```powershell
Copy-Item .env.example .env
```

Edit `.env` with your actual values:
```env
SECRET_KEY=your-secret-key-here
DEBUG=True
DATABASE_URL=postgresql://user:password@localhost:5432/pharmtrack
REDIS_URL=redis://localhost:6379/0
WHATSAPP_TOKEN=your-whatsapp-token
WHATSAPP_PHONE_ID=your-phone-number-id
```

5. **Create PostgreSQL database**
```powershell
# Using psql
psql -U postgres
CREATE DATABASE pharmtrack;
CREATE USER pharmuser WITH PASSWORD 'yourpassword';
GRANT ALL PRIVILEGES ON DATABASE pharmtrack TO pharmuser;
\q
```

6. **Run migrations**
```powershell
python manage.py makemigrations
python manage.py migrate
```

7. **Populate product catalog**
```powershell
python manage.py populate_products
```

8. **Create superuser**
```powershell
python manage.py createsuperuser
```

9. **Run development server**
```powershell
python manage.py runserver
```

### Celery Setup (Background Tasks)

Open separate terminal windows:

**Terminal 1 - Celery Worker:**
```powershell
celery -A config worker -l info
```

**Terminal 2 - Celery Beat (Scheduled Tasks):**
```powershell
celery -A config beat -l info
```

### Frontend Setup

1. **Navigate to frontend directory** (you'll create this in next step)
```powershell
cd frontend
```

2. **Install dependencies**
```powershell
npm install
```

3. **Create .env file**
```
VITE_API_URL=http://localhost:8000/api
```

4. **Run development server**
```powershell
npm run dev
```

## 📱 Usage

### For Pharmacy Attendants

1. **Login** with your credentials
2. **Record Sales**:
   - Search for product
   - Select quantity
   - Choose payment type (Cash/Mobile Money)
   - Submit
3. **Works Offline**: Sales are saved locally and synced when internet returns

### For Pharmacy Owners

1. **Login** with your credentials
2. **View Dashboard**:
   - Today's sales summary
   - Weekly trends
   - Low stock items
3. **Receive WhatsApp Notifications**:
   - Daily summaries at 7 PM
   - Low stock alerts immediately

## 🔐 Security Features

- JWT authentication
- Password hashing (PBKDF2)
- HTTPS only (production)
- Rate limiting on auth endpoints
- CSRF protection
- Input sanitization

## 🔧 Environment Variables

### Backend (.env)
```env
# Django Settings
SECRET_KEY=your-secret-key-here
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/pharmtrack

# Redis
REDIS_URL=redis://localhost:6379/0

# WhatsApp Cloud API
WHATSAPP_TOKEN=your-whatsapp-token
WHATSAPP_PHONE_ID=your-phone-number-id
WHATSAPP_API_URL=https://graph.facebook.com/v18.0

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173

# Celery
CELERY_BROKER_URL=redis://localhost:6379/0
CELERY_RESULT_BACKEND=redis://localhost:6379/0
```

### Frontend (.env)
```env
VITE_API_URL=http://localhost:8000/api
```

## 📊 API Endpoints

### Authentication
```
POST   /api/auth/login/          # Login user
POST   /api/auth/logout/         # Logout user
POST   /api/auth/refresh/        # Refresh token
```

### Products
```
GET    /api/products/            # List products
GET    /api/products/?search=    # Search products
GET    /api/products/with_stock/ # Products with stock levels
```

### Sales
```
POST   /api/sales/               # Create sale
GET    /api/sales/               # List sales
GET    /api/sales/today_total/   # Today's total
GET    /api/sales/recent/        # Recent sales
DELETE /api/sales/{id}/          # Void sale (within 1 hour)
```

### Stock
```
GET    /api/products/stock-levels/     # List stock levels
GET    /api/products/stock-levels/low/ # Low stock items
PATCH  /api/products/stock-levels/{id}/ # Update stock
```

### Dashboard
```
GET    /api/dashboard/today/     # Today's summary
GET    /api/dashboard/week/      # Weekly summary
GET    /api/dashboard/branch/{id}/ # Branch-specific stats
```

### Sync
```
POST   /api/sync/                # Batch sync offline sales
```

## 🧪 Testing

### Run Backend Tests
```powershell
pytest
pytest --cov=apps  # With coverage
```

### Run Frontend Tests
```powershell
npm test
npm run test:coverage
```

## 📖 API Documentation

Once the server is running, visit:
- **Swagger UI**: http://localhost:8000/api/docs/
- **OpenAPI Schema**: http://localhost:8000/api/schema/

## 🐛 Troubleshooting

### Database Connection Issues
```powershell
# Check PostgreSQL is running
Get-Service postgresql*

# Restart PostgreSQL
Restart-Service postgresql-x64-14
```

### Redis Connection Issues
```powershell
# Check Redis is running (if using Windows)
redis-cli ping  # Should return PONG
```

### Celery Not Running
```powershell
# Make sure Redis is running first
# Then restart Celery worker and beat
```

### Migration Issues
```powershell
# Reset migrations (WARNING: deletes all data)
python manage.py migrate --run-syncdb
```

## 📝 License

This project is private and proprietary.

## 👥 Support

For issues and questions, contact the development team.

## 🗺️ Roadmap

### Phase 1 (MVP) ✅
- [x] Sales entry
- [x] Automatic stock reduction
- [x] WhatsApp notifications
- [x] Offline sync
- [x] Dashboard

### Phase 2 (Future)
- [ ] Expiry date tracking
- [ ] Barcode scanning
- [ ] Multi-branch support
- [ ] Supplier management
- [ ] Invoice generation
