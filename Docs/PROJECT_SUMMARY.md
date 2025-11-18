# PharmTrack - Project Summary

## Overview

PharmTrack is a complete pharmacy sales and inventory management system designed specifically for pharmacies in Ghana. It features offline-first architecture, automatic WhatsApp notifications, and mobile-optimized interfaces.

## Project Structure

```
HappyPharmacy/
├── backend/
│   ├── config/                     # Django project settings
│   │   ├── settings/
│   │   │   ├── base.py            # Base settings (JWT, Celery, CORS)
│   │   │   ├── development.py     # Dev settings
│   │   │   └── production.py      # Production settings
│   │   ├── celery.py              # Celery configuration
│   │   └── urls.py                # Main URL routing
│   │
│   ├── apps/
│   │   ├── users/                 # User management
│   │   │   ├── models.py          # User, Branch, AuditLog models
│   │   │   ├── serializers.py     # User serializers
│   │   │   ├── views.py           # Auth endpoints
│   │   │   └── admin.py           # Admin interface
│   │   │
│   │   ├── products/              # Product & inventory
│   │   │   ├── models.py          # Product, StockLevel models
│   │   │   ├── serializers.py     # Product serializers
│   │   │   ├── views.py           # Product CRUD, stock views
│   │   │   └── management/
│   │   │       └── commands/
│   │   │           └── populate_products.py  # 36 Ghana products
│   │   │
│   │   ├── sales/                 # Sales tracking
│   │   │   ├── models.py          # Sale model
│   │   │   ├── serializers.py     # Sale serializers
│   │   │   ├── views.py           # Sales CRUD, dashboard stats
│   │   │   └── signals.py         # Auto stock reduction
│   │   │
│   │   └── notifications/         # WhatsApp integration
│   │       ├── tasks.py           # Celery tasks (alerts, summaries)
│   │       └── whatsapp.py        # WhatsApp Cloud API service
│   │
│   ├── requirements.txt           # Python dependencies
│   └── manage.py                  # Django management script
│
├── frontend/                       # React Progressive Web App
│   ├── public/
│   │   └── manifest.json          # PWA manifest
│   │
│   ├── src/
│   │   ├── components/            # Reusable components
│   │   │   ├── Header.jsx         # App header with user info
│   │   │   ├── ProtectedRoute.jsx # Auth route guard
│   │   │   └── SyncStatus.jsx     # Offline/online indicator
│   │   │
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx    # Global auth state
│   │   │
│   │   ├── pages/
│   │   │   ├── Login.jsx          # Login page
│   │   │   ├── SalesEntry.jsx     # Main sales interface
│   │   │   └── Dashboard.jsx      # Owner dashboard
│   │   │
│   │   ├── services/
│   │   │   ├── api.js             # Axios HTTP client
│   │   │   ├── db.js              # IndexedDB wrapper
│   │   │   └── syncService.js     # Background sync service
│   │   │
│   │   ├── App.jsx                # Main app component
│   │   ├── main.jsx               # Entry point
│   │   └── index.css              # Global styles
│   │
│   ├── package.json               # npm dependencies
│   ├── vite.config.js             # Vite + PWA configuration
│   ├── tailwind.config.js         # TailwindCSS config
│   └── README.md                  # Frontend docs
│
├── docs/
│   ├── README.md                  # Main documentation
│   ├── SETUP.md                   # Complete setup guide
│   ├── DEPLOYMENT.md              # Production deployment
│   └── API_DOCS.md                # API reference
│
├── scripts/
│   ├── start-dev.sh               # Linux/Mac startup script
│   ├── stop-dev.sh                # Linux/Mac cleanup script
│   ├── start-dev.ps1              # Windows startup script
│   └── stop-dev.ps1               # Windows cleanup script
│
└── .env.example                   # Environment variables template
```

## Key Features Implemented

### 1. Backend (Django REST API)

#### Authentication & Authorization
- Custom User model with email-based authentication
- JWT tokens (24h access, 30d refresh)
- Role-based permissions (Owner, Attendant)
- Ghana phone number validation

#### Product Management
- Product catalog with 36 pre-populated items
- Stock level tracking per branch
- Low stock threshold monitoring
- Product search and filtering

#### Sales Tracking
- Sale creation with automatic stock reduction
- Payment type tracking (Cash, Mobile Money)
- Sale voiding (within 1 hour)
- Offline sync endpoint for batch uploads

#### Notifications
- WhatsApp low stock alerts (< threshold)
- Daily sales summary at 7 PM (Celery Beat)
- WhatsApp Cloud API integration

#### Dashboard & Reports
- Today's sales total and count
- Weekly sales breakdown
- Top selling products
- Payment method analytics
- Low stock items list

### 2. Frontend (React PWA)

#### Offline Capabilities
- IndexedDB storage for pending sales
- Background sync service (30s interval)
- Online/offline status indicator
- Manual sync trigger
- Automatic retry on connection restore

#### Sales Entry Interface
- Product autocomplete search
- Quantity selector with stock validation
- Payment method toggle (Cash/MoMo)
- Stock level warnings
- Today's total display
- Recent sales history

#### Owner Dashboard
- Sales overview (today/weekly)
- Cash vs MoMo breakdown
- Top selling products
- Low stock alerts
- Daily breakdown chart

#### Progressive Web App
- Installable on mobile devices
- Service worker for offline support
- App manifest for native-like experience
- Touch-optimized interface

### 3. Infrastructure

#### Celery + Redis
- Background task processing
- Scheduled tasks (Beat)
- WhatsApp notification queue
- Task retry logic

#### Database
- PostgreSQL for production
- UUID primary keys
- Proper foreign key relationships
- Database-level constraints

#### Security
- HTTPS in production
- CORS configuration
- JWT token refresh
- Environment variable configuration
- Role-based access control

## API Endpoints

### Authentication
- `POST /api/token/` - Login (get tokens)
- `POST /api/token/refresh/` - Refresh access token
- `POST /api/users/register/` - User registration

### Products
- `GET /api/products/` - List products
- `GET /api/products/{id}/` - Product details
- `GET /api/products/with-stock/` - Products with stock levels
- `GET /api/products/low-stock/` - Low stock items

### Sales
- `GET /api/sales/` - List sales
- `POST /api/sales/` - Create sale
- `GET /api/sales/{id}/` - Sale details
- `DELETE /api/sales/{id}/` - Void sale
- `GET /api/sales/today-total/` - Today's summary
- `GET /api/sales/recent/` - Recent sales
- `POST /api/sales/sync/` - Batch sync offline sales

### Dashboard
- `GET /api/dashboard/summary/` - Sales summary (today/weekly)

## Technology Stack

### Backend
| Technology | Version | Purpose |
|------------|---------|---------|
| Python | 3.11+ | Backend language |
| Django | 5.0.1 | Web framework |
| Django REST Framework | 3.14+ | API framework |
| PostgreSQL | 14+ | Database |
| Redis | 7+ | Cache & Celery broker |
| Celery | 5.3+ | Task queue |
| JWT | - | Authentication |
| WhatsApp Cloud API | v18.0 | Notifications |

### Frontend
| Technology | Version | Purpose |
|------------|---------|---------|
| React | 18.2.0 | UI framework |
| Vite | 5.0.8 | Build tool |
| TailwindCSS | 3.3.6 | CSS framework |
| React Query | 5.14.2 | Server state |
| React Router | 6.20.1 | Routing |
| IndexedDB (idb) | 8.0.0 | Offline storage |
| Axios | 1.6.2 | HTTP client |
| Lucide React | 0.294.0 | Icons |
| Vite PWA | 0.17.4 | Service worker |

## Data Models

### User
- Email (unique)
- Password (hashed)
- First name, Last name
- Role (owner/attendant)
- Phone (Ghana format)
- Branch (foreign key)
- Active status

### Branch
- Name
- Location
- Created/updated timestamps

### Product
- Name
- Category
- Price (decimal)
- Description

### StockLevel
- Product (foreign key)
- Branch (foreign key)
- Current stock (integer)
- Minimum stock threshold
- Last restocked date

### Sale
- Branch (foreign key)
- Product (foreign key)
- Attendant (foreign key)
- Quantity
- Unit price
- Total price (auto-calculated)
- Payment type (cash/momo)
- Sale date (auto)
- Voided status

### AuditLog
- User (foreign key)
- Action
- Timestamp
- IP address
- Details (JSON)

## Workflow

### 1. Sale Recording Flow
```
User searches product
  → Selects from results
  → Adjusts quantity
  → Chooses payment method
  → Submits sale
  → If online:
      → POST to /api/sales/
      → Stock reduced via signal
      → If stock < threshold → WhatsApp alert
  → If offline:
      → Save to IndexedDB
      → Queue for sync
      → When online → Batch POST to /api/sales/sync/
```

### 2. Stock Reduction Flow
```
Sale created
  → post_save signal triggered
  → Stock level updated (atomic transaction)
  → Check if stock < minimum_stock
  → If yes → send_low_stock_alert.delay()
  → Celery task sends WhatsApp message
```

### 3. Daily Summary Flow
```
7:00 PM daily (Celery Beat)
  → send_daily_summary.delay()
  → Aggregate today's sales
  → Format WhatsApp message
  → Send to all branch owners
```

### 4. Offline Sync Flow
```
Every 30 seconds (or manual trigger)
  → Check navigator.onLine
  → If online:
      → Get pending sales from IndexedDB
      → POST to /api/sales/sync/
      → Backend checks UUID for duplicates
      → On success → Remove from IndexedDB
      → Update UI
```

## Environment Configuration

### Backend (.env)
```env
SECRET_KEY=your-secret-key
DEBUG=True/False
ALLOWED_HOSTS=localhost,yourdomain.com
DB_NAME=pharmtrack_db
DB_USER=pharmtrack_user
DB_PASSWORD=secure_password
DB_HOST=localhost
DB_PORT=5432
REDIS_URL=redis://localhost:6379/0
WHATSAPP_API_URL=https://graph.facebook.com/v18.0
WHATSAPP_PHONE_NUMBER_ID=your_id
WHATSAPP_ACCESS_TOKEN=your_token
CORS_ALLOWED_ORIGINS=http://localhost:5173
```

### Frontend (.env)
```env
VITE_API_URL=http://localhost:8000
```

## Setup Commands

### Quick Start
```bash
# Windows
.\start-dev.ps1

# Linux/Mac
./start-dev.sh
```

### Manual Start
```bash
# Backend
python manage.py runserver
celery -A config worker -l info
celery -A config beat -l info

# Frontend
cd frontend
npm run dev
```

## Testing

### Backend Tests
```bash
pytest                          # Run all tests
pytest apps/sales/tests.py      # Test specific app
pytest --cov                    # With coverage
```

### Frontend Tests
```bash
cd frontend
npm test                        # Run tests
npm run test:coverage           # With coverage
```

### Manual Testing
1. Create test users (owner + attendant)
2. Populate products
3. Record sales
4. Test offline mode
5. Verify stock reduction
6. Check WhatsApp alerts
7. View dashboard stats

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for:
- Production server setup
- Nginx configuration
- SSL certificate setup
- Systemd service files
- Database backups
- Monitoring setup

## Performance Considerations

### Backend
- Database indexing on foreign keys
- Query optimization with select_related
- Caching with Redis
- Connection pooling
- Rate limiting on API endpoints

### Frontend
- Code splitting by route
- Lazy component loading
- Debounced search inputs
- Optimistic UI updates
- Service worker caching

## Security Measures

- HTTPS only in production
- JWT token expiry
- CORS configuration
- SQL injection prevention (Django ORM)
- XSS prevention (React escaping)
- CSRF protection
- Environment variable secrets
- Input validation
- Rate limiting

## Future Enhancements

### Planned Features
- [ ] Barcode scanning
- [ ] Receipt printing
- [ ] Multi-currency support
- [ ] Expense tracking
- [ ] Supplier management
- [ ] Purchase orders
- [ ] Advanced analytics
- [ ] SMS notifications (alternative to WhatsApp)
- [ ] Multi-language support (English + Twi)
- [ ] Dark mode

### Technical Improvements
- [ ] GraphQL API option
- [ ] Real-time updates (WebSockets)
- [ ] Enhanced PWA features
- [ ] Push notifications
- [ ] Biometric authentication
- [ ] Automated testing suite
- [ ] CI/CD pipeline
- [ ] Docker containerization
- [ ] Kubernetes deployment

## Known Limitations

1. **WhatsApp API**: Requires Business verification and approved message templates
2. **Offline Sync**: Large batch uploads may timeout (consider pagination)
3. **Real-time Updates**: No WebSocket support (polling every 30s)
4. **Reporting**: Limited to basic summaries (no PDF export)
5. **Multi-tenancy**: Not fully implemented (one organization only)
6. **Backup**: Manual database backups required

## Support & Maintenance

### Logs Location
- Django: `logs/django.log`
- Celery Worker: `logs/celery-worker.log`
- Celery Beat: `logs/celery-beat.log`
- Frontend: Browser console + `logs/frontend.log`

### Common Issues
See [SETUP.md](SETUP.md) troubleshooting section

### Updates
```bash
# Backend dependencies
pip install --upgrade -r requirements.txt
python manage.py migrate

# Frontend dependencies
cd frontend
npm update
```

## License

Proprietary - All rights reserved

## Contributors

- Initial MVP development by GitHub Copilot

---

**Version**: 1.0.0  
**Last Updated**: 2024  
**Status**: Production Ready
