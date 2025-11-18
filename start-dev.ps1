# PharmTrack Development Startup Script (Windows)
# Run this script to start all required services for local development

Write-Host "`n🚀 Starting PharmTrack Development Environment...`n" -ForegroundColor Blue

# Check if virtual environment exists
if (-Not (Test-Path "pharm")) {
    Write-Host "❌ Virtual environment not found!" -ForegroundColor Red
    Write-Host "Please run: python -m venv pharm"
    exit 1
}

# Activate virtual environment
Write-Host "✓ Activating virtual environment..." -ForegroundColor Green
& "pharm\Scripts\Activate.ps1"

# Check if .env exists
if (-Not (Test-Path ".env")) {
    Write-Host "❌ .env file not found!" -ForegroundColor Red
    Write-Host "Please create .env file (see .env.example)"
    exit 1
}

# Check if PostgreSQL is running
Write-Host "✓ Checking PostgreSQL..." -ForegroundColor Green
try {
    $pgStatus = Get-Service -Name "postgresql*" -ErrorAction Stop
    if ($pgStatus.Status -ne "Running") {
        Write-Host "❌ PostgreSQL is not running!" -ForegroundColor Red
        Write-Host "Please start PostgreSQL service"
        exit 1
    }
} catch {
    Write-Host "⚠ Could not verify PostgreSQL status" -ForegroundColor Yellow
}

# Check if Redis is running
Write-Host "✓ Checking Redis..." -ForegroundColor Green
try {
    $redisTest = redis-cli ping 2>&1
    if ($redisTest -ne "PONG") {
        Write-Host "❌ Redis is not responding!" -ForegroundColor Red
        Write-Host "Please start Redis server"
        exit 1
    }
} catch {
    Write-Host "⚠ Could not verify Redis status" -ForegroundColor Yellow
}

# Check if migrations are up to date
Write-Host "✓ Checking database migrations..." -ForegroundColor Green
python manage.py migrate --check 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) {
    Write-Host "ℹ Running migrations..." -ForegroundColor Blue
    python manage.py migrate
}

# Check if frontend dependencies are installed
if (-Not (Test-Path "frontend\node_modules")) {
    Write-Host "ℹ Installing frontend dependencies..." -ForegroundColor Blue
    Set-Location frontend
    npm install
    Set-Location ..
}

Write-Host "`n✅ All checks passed!`n" -ForegroundColor Green
Write-Host "Starting services...`n" -ForegroundColor Blue

# Create logs directory if it doesn't exist
if (-Not (Test-Path "logs")) {
    New-Item -ItemType Directory -Path "logs" | Out-Null
}

# Start Django
Write-Host "✓ Starting Django server on http://localhost:8000" -ForegroundColor Green
Start-Process -FilePath "python" -ArgumentList "manage.py", "runserver" -RedirectStandardOutput "logs\django.log" -RedirectStandardError "logs\django-error.log" -WindowStyle Hidden

# Start Celery worker
Write-Host "✓ Starting Celery worker" -ForegroundColor Green
Start-Process -FilePath "celery" -ArgumentList "-A", "config", "worker", "-l", "info", "--pool=solo" -RedirectStandardOutput "logs\celery-worker.log" -RedirectStandardError "logs\celery-worker-error.log" -WindowStyle Hidden

# Start Celery beat
Write-Host "✓ Starting Celery beat scheduler" -ForegroundColor Green
Start-Process -FilePath "celery" -ArgumentList "-A", "config", "beat", "-l", "info" -RedirectStandardOutput "logs\celery-beat.log" -RedirectStandardError "logs\celery-beat-error.log" -WindowStyle Hidden

# Start frontend
Write-Host "✓ Starting Frontend on http://localhost:5173" -ForegroundColor Green
Set-Location frontend
Start-Process -FilePath "npm" -ArgumentList "run", "dev" -RedirectStandardOutput "..\logs\frontend.log" -RedirectStandardError "..\logs\frontend-error.log" -WindowStyle Hidden
Set-Location ..

# Wait for services to start
Start-Sleep -Seconds 5

Write-Host "`n✅ All services started!`n" -ForegroundColor Green
Write-Host "═══════════════════════════════════════════════════════════════"
Write-Host "  📱 Frontend:  http://localhost:5173"
Write-Host "  🔧 Backend:   http://localhost:8000"
Write-Host "  👑 Admin:     http://localhost:8000/admin"
Write-Host "  📚 API Docs:  http://localhost:8000/api/"
Write-Host "═══════════════════════════════════════════════════════════════"
Write-Host ""
Write-Host "Logs are in the logs\ directory"
Write-Host ""
Write-Host "To stop services, run: .\stop-dev.ps1" -ForegroundColor Blue
Write-Host ""
