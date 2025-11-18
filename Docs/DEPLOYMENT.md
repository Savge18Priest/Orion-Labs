Due to character limits, I'll create a comprehensive deployment guide:

# PharmTrack Deployment Guide

Complete guide for deploying PharmTrack to production.

## 🎯 Deployment Stack

- **Frontend**: Vercel or Netlify
- **Backend**: Railway.app or Render
- **Database**: Neon.tech (PostgreSQL)
- **Redis**: Upstash
- **WhatsApp**: Meta Cloud API

---

## 📦 Pre-Deployment Checklist

- [ ] All tests passing
- [ ] Environment variables configured
- [ ] Database migrations ready
- [ ] WhatsApp API credentials obtained
- [ ] Domain name ready (optional)

---

## 1️⃣ Database Setup (Neon.tech)

### Step 1: Create Neon Account
1. Go to [neon.tech](https://neon.tech)
2. Sign up with GitHub/Google
3. Create new project: "PharmTrack"

### Step 2: Get Connection String
1. Click on your project
2. Copy the connection string:
```
postgresql://user:password@ep-cool-name-123456.us-east-2.aws.neon.tech/pharmtrack?sslmode=require
```

### Step 3: Save for Later
Save this DATABASE_URL for backend deployment.

---

## 2️⃣ Redis Setup (Upstash)

### Step 1: Create Upstash Account
1. Go to [upstash.com](https://upstash.com)
2. Sign up and create Redis database
3. Select region closest to your backend server

### Step 2: Get Redis URL
1. Go to database details
2. Copy connection string:
```
redis://default:password@region.upstash.io:6379
```

---

## 3️⃣ WhatsApp Cloud API Setup

### Step 1: Create Meta Developer Account
1. Go to [developers.facebook.com](https://developers.facebook.com)
2. Create developer account
3. Create new app → Business → WhatsApp

### Step 2: Setup WhatsApp Business
1. Go to WhatsApp → Getting Started
2. Add phone number (will receive code)
3. Verify phone number

### Step 3: Get Credentials
1. Copy **Temporary Access Token** (valid 24h)
2. Copy **Phone Number ID**
3. Copy **WhatsApp Business Account ID**

### Step 4: Generate Permanent Token
1. Go to Settings → Business Settings
2. Create System User
3. Generate permanent token with `whatsapp_business_messaging` permission

### Important: Add Recipient Numbers
In development mode, you can only send to verified numbers:
1. Go to WhatsApp → API Setup
2. Add recipient phone numbers
3. They'll receive verification code

---

## 4️⃣ Backend Deployment (Railway.app)

### Step 1: Prepare Repository
```powershell
# Initialize git (if not already)
git init
git add .
git commit -m "Initial commit"

# Push to GitHub
git remote add origin https://github.com/yourusername/pharmtrack.git
git push -u origin main
```

### Step 2: Create Railway Account
1. Go to [railway.app](https://railway.app)
2. Sign up with GitHub
3. Click "New Project" → "Deploy from GitHub repo"

### Step 3: Configure Service
1. Select your repository
2. Railway will auto-detect Django
3. Add environment variables:

```env
# Django
SECRET_KEY=<generate-secure-key>
DEBUG=False
ALLOWED_HOSTS=pharmtrack-production.up.railway.app
DJANGO_SETTINGS_MODULE=config.settings.production

# Database (from Neon)
DATABASE_URL=postgresql://user:password@neon-host/pharmtrack?sslmode=require

# Redis (from Upstash)
REDIS_URL=redis://default:password@upstash-host:6379
CELERY_BROKER_URL=redis://default:password@upstash-host:6379
CELERY_RESULT_BACKEND=redis://default:password@upstash-host:6379

# WhatsApp
WHATSAPP_TOKEN=your-permanent-token
WHATSAPP_PHONE_ID=your-phone-number-id
WHATSAPP_API_URL=https://graph.facebook.com/v18.0

# CORS (update after frontend deployment)
CORS_ALLOWED_ORIGINS=https://your-frontend.vercel.app
```

### Step 4: Create Procfile
Create `Procfile` in root:
```
web: gunicorn config.wsgi --bind 0.0.0.0:$PORT
worker: celery -A config worker -l info
beat: celery -A config beat -l info
```

### Step 5: Deploy
1. Click "Deploy"
2. Wait for build to complete
3. Copy your Railway URL: `https://pharmtrack-production.up.railway.app`

### Step 6: Run Migrations
In Railway dashboard:
1. Go to your service
2. Click "Variables" → "RAW Editor"
3. Add: `RAILWAY_RUN_MIGRATIONS=true`
4. Or use Railway CLI:
```powershell
railway run python manage.py migrate
railway run python manage.py populate_products
railway run python manage.py createsuperuser
```

### Step 7: Setup Celery Services
Railway needs separate services for Celery:

1. **Add Worker Service**:
   - Click "New" → "Empty Service"
   - Name: "celery-worker"
   - Same repo, but change start command:
   ```
   celery -A config worker -l info
   ```

2. **Add Beat Service**:
   - Click "New" → "Empty Service"
   - Name: "celery-beat"
   - Same repo, change start command:
   ```
   celery -A config beat -l info
   ```

---

## 5️⃣ Frontend Deployment (Vercel)

### Step 1: Build Frontend
```powershell
cd frontend
npm run build
```

### Step 2: Create Vercel Account
1. Go to [vercel.com](https://vercel.com)
2. Sign up with GitHub
3. Click "Add New Project"

### Step 3: Import Repository
1. Select your GitHub repo
2. Framework Preset: Vite
3. Root Directory: `frontend` (if applicable)

### Step 4: Environment Variables
Add in Vercel dashboard:
```env
VITE_API_URL=https://pharmtrack-production.up.railway.app/api
```

### Step 5: Deploy
1. Click "Deploy"
2. Wait for deployment
3. Your app is live at: `https://pharmtrack.vercel.app`

### Step 6: Update Backend CORS
Go back to Railway and update:
```env
CORS_ALLOWED_ORIGINS=https://pharmtrack.vercel.app
ALLOWED_HOSTS=pharmtrack-production.up.railway.app,pharmtrack.vercel.app
```

---

## 6️⃣ Alternative: Render Deployment

### Backend on Render

1. **Create Web Service**:
   - Go to [render.com](https://render.com)
   - New → Web Service → Connect GitHub
   - Build Command: `pip install -r requirements.txt`
   - Start Command: `gunicorn config.wsgi:application`

2. **Add Environment Variables** (same as Railway)

3. **Create Worker Service** (for Celery):
   - New → Background Worker
   - Start Command: `celery -A config worker -l info`

4. **Create Cron Job** (for Celery Beat):
   - New → Cron Job
   - Schedule: `0 19 * * *` (7 PM daily)
   - Command: `python manage.py send_daily_summary`

---

## 7️⃣ Domain Setup (Optional)

### Custom Domain for Backend
1. In Railway: Settings → Domains → Add Custom Domain
2. Add CNAME record in your DNS:
   ```
   api.yourdomain.com → pharmtrack-production.up.railway.app
   ```

### Custom Domain for Frontend
1. In Vercel: Settings → Domains → Add
2. Add DNS records as instructed

---

## 8️⃣ Monitoring & Logs

### Railway Logs
```powershell
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# View logs
railway logs
```

### Vercel Logs
View in Vercel dashboard → Your Project → Deployments → Logs

---

## 9️⃣ SSL/HTTPS

Both Railway and Vercel provide **automatic SSL certificates**.

Ensure in Django settings:
```python
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
```

---

## 🔟 Post-Deployment

### 1. Test API
```powershell
# Test health endpoint
curl https://your-backend-url.railway.app/api/

# Test authentication
curl -X POST https://your-backend-url.railway.app/api/auth/login/ \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"yourpassword"}'
```

### 2. Test Frontend
1. Visit your Vercel URL
2. Try logging in
3. Record a test sale
4. Check if WhatsApp notification works

### 3. Monitor Celery
Check Railway logs for worker and beat services:
```
railway logs -s celery-worker
railway logs -s celery-beat
```

### 4. Setup Monitoring
- **Sentry** for error tracking
- **Uptime Robot** for uptime monitoring
- **LogRocket** for frontend monitoring

---

## 🚨 Troubleshooting

### Database Connection Failed
- Check DATABASE_URL has `?sslmode=require`
- Verify Neon database is active
- Check Railway has network access

### Redis Connection Failed
- Verify REDIS_URL format
- Check Upstash database is running
- Ensure connection string includes password

### Celery Not Running
- Check worker service is deployed
- Verify CELERY_BROKER_URL is correct
- Check Redis connection

### WhatsApp Not Sending
- Verify WHATSAPP_TOKEN is valid (not expired)
- Check recipient numbers are verified
- Review Railway worker logs for errors

### CORS Errors
- Update CORS_ALLOWED_ORIGINS with frontend URL
- Check ALLOWED_HOSTS includes both domains
- Restart Railway service

---

## 🔄 Continuous Deployment

### Automatic Deployments

Both Railway and Vercel support automatic deployments:

1. **Push to main branch**:
   ```powershell
   git add .
   git commit -m "Update feature"
   git push origin main
   ```

2. Railway and Vercel will automatically deploy

### Rollback
- **Railway**: Deployments → Select previous → Redeploy
- **Vercel**: Deployments → Select previous → Promote to Production

---

## 📊 Performance Optimization

### Backend
1. Enable Django caching
2. Use database connection pooling
3. Optimize database queries
4. Add Redis caching

### Frontend
1. Enable gzip compression
2. Optimize images
3. Use code splitting
4. Enable PWA caching

---

## 🔐 Security Checklist

- [ ] DEBUG=False in production
- [ ] Strong SECRET_KEY
- [ ] HTTPS enabled
- [ ] Secure cookies enabled
- [ ] Rate limiting configured
- [ ] Database backups enabled (Neon auto-backups)
- [ ] Environment variables secured
- [ ] Admin panel access restricted

---

## 💰 Cost Estimate (Monthly)

- **Neon** (PostgreSQL): Free tier (0.5GB storage)
- **Upstash** (Redis): Free tier (10k commands/day)
- **Railway**: $5/month (Hobby plan) + usage
- **Vercel**: Free tier (100GB bandwidth)
- **WhatsApp API**: Free (1000 conversations/month)

**Total**: ~$5-20/month depending on usage

---

## 📞 Support

For deployment issues:
- Railway: [docs.railway.app](https://docs.railway.app)
- Vercel: [vercel.com/docs](https://vercel.com/docs)
- Neon: [neon.tech/docs](https://neon.tech/docs)

---

**Deployment Complete! 🎉**

Your pharmacy management system is now live and ready to use.
