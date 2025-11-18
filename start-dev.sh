#!/bin/bash

# PharmTrack Development Startup Script
# This script starts all required services for local development

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting PharmTrack Development Environment...${NC}\n"

# Check if virtual environment exists
if [ ! -d "pharm" ]; then
    echo -e "${RED}❌ Virtual environment not found!${NC}"
    echo "Please run: python -m venv pharm"
    exit 1
fi

# Activate virtual environment
echo -e "${GREEN}✓${NC} Activating virtual environment..."
source pharm/bin/activate

# Check if .env exists
if [ ! -f ".env" ]; then
    echo -e "${RED}❌ .env file not found!${NC}"
    echo "Please create .env file (see .env.example)"
    exit 1
fi

# Check if PostgreSQL is running
echo -e "${GREEN}✓${NC} Checking PostgreSQL..."
if ! pg_isready -q; then
    echo -e "${RED}❌ PostgreSQL is not running!${NC}"
    echo "Please start PostgreSQL: sudo systemctl start postgresql"
    exit 1
fi

# Check if Redis is running
echo -e "${GREEN}✓${NC} Checking Redis..."
if ! redis-cli ping > /dev/null 2>&1; then
    echo -e "${RED}❌ Redis is not running!${NC}"
    echo "Please start Redis: sudo systemctl start redis-server"
    exit 1
fi

# Check if migrations are up to date
echo -e "${GREEN}✓${NC} Checking database migrations..."
python manage.py migrate --check > /dev/null 2>&1 || {
    echo -e "${BLUE}ℹ${NC}  Running migrations..."
    python manage.py migrate
}

# Check if frontend dependencies are installed
if [ ! -d "frontend/node_modules" ]; then
    echo -e "${BLUE}ℹ${NC}  Installing frontend dependencies..."
    cd frontend
    npm install
    cd ..
fi

echo -e "\n${GREEN}✅ All checks passed!${NC}\n"
echo -e "${BLUE}Starting services...${NC}\n"

# Create logs directory if it doesn't exist
mkdir -p logs

# Start Django in background
echo -e "${GREEN}✓${NC} Starting Django server on http://localhost:8000"
python manage.py runserver > logs/django.log 2>&1 &
DJANGO_PID=$!

# Start Celery worker in background
echo -e "${GREEN}✓${NC} Starting Celery worker"
celery -A config worker -l info > logs/celery-worker.log 2>&1 &
CELERY_WORKER_PID=$!

# Start Celery beat in background
echo -e "${GREEN}✓${NC} Starting Celery beat scheduler"
celery -A config beat -l info > logs/celery-beat.log 2>&1 &
CELERY_BEAT_PID=$!

# Start frontend in background
echo -e "${GREEN}✓${NC} Starting Frontend on http://localhost:5173"
cd frontend
npm run dev > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..

# Wait for services to start
sleep 5

echo -e "\n${GREEN}✅ All services started!${NC}\n"
echo "═══════════════════════════════════════════════════════════════"
echo "  📱 Frontend:  http://localhost:5173"
echo "  🔧 Backend:   http://localhost:8000"
echo "  👑 Admin:     http://localhost:8000/admin"
echo "  📚 API Docs:  http://localhost:8000/api/"
echo "═══════════════════════════════════════════════════════════════"
echo ""
echo "Process IDs:"
echo "  Django:        $DJANGO_PID"
echo "  Celery Worker: $CELERY_WORKER_PID"
echo "  Celery Beat:   $CELERY_BEAT_PID"
echo "  Frontend:      $FRONTEND_PID"
echo ""
echo "Logs are in the logs/ directory"
echo ""
echo -e "${BLUE}Press Ctrl+C to stop all services${NC}"

# Save PIDs to file for cleanup script
echo "$DJANGO_PID $CELERY_WORKER_PID $CELERY_BEAT_PID $FRONTEND_PID" > .dev-pids

# Function to cleanup on exit
cleanup() {
    echo -e "\n\n${BLUE}Stopping services...${NC}"
    kill $DJANGO_PID $CELERY_WORKER_PID $CELERY_BEAT_PID $FRONTEND_PID 2>/dev/null
    rm -f .dev-pids
    echo -e "${GREEN}✓${NC} All services stopped"
    exit 0
}

# Trap Ctrl+C
trap cleanup INT TERM

# Wait for user interrupt
wait
