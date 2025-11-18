#!/bin/bash

# PharmTrack Development Cleanup Script
# Stops all running development services

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🛑 Stopping PharmTrack services...${NC}\n"

# Check if PID file exists
if [ -f ".dev-pids" ]; then
    PIDS=$(cat .dev-pids)
    echo -e "${GREEN}✓${NC} Found running services"
    
    for PID in $PIDS; do
        if ps -p $PID > /dev/null 2>&1; then
            echo -e "${GREEN}✓${NC} Stopping process $PID"
            kill $PID 2>/dev/null || true
        fi
    done
    
    rm -f .dev-pids
    echo -e "\n${GREEN}✅ All services stopped${NC}"
else
    echo -e "${BLUE}ℹ${NC}  No PID file found. Searching for processes..."
    
    # Kill Django
    pkill -f "manage.py runserver" || true
    
    # Kill Celery
    pkill -f "celery -A config worker" || true
    pkill -f "celery -A config beat" || true
    
    # Kill Vite
    pkill -f "vite" || true
    
    echo -e "${GREEN}✅ Cleanup complete${NC}"
fi
