# PharmTrack Development Cleanup Script (Windows)
# Stops all running development services

Write-Host "`n🛑 Stopping PharmTrack services...`n" -ForegroundColor Blue

# Stop Django
Write-Host "✓ Stopping Django..." -ForegroundColor Green
Get-Process -Name "python" -ErrorAction SilentlyContinue | Where-Object {$_.CommandLine -like "*manage.py*"} | Stop-Process -Force

# Stop Celery
Write-Host "✓ Stopping Celery..." -ForegroundColor Green
Get-Process -Name "celery" -ErrorAction SilentlyContinue | Stop-Process -Force
Get-Process -Name "python" -ErrorAction SilentlyContinue | Where-Object {$_.CommandLine -like "*celery*"} | Stop-Process -Force

# Stop Node/Vite
Write-Host "✓ Stopping Frontend..." -ForegroundColor Green
Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object {$_.CommandLine -like "*vite*"} | Stop-Process -Force

Write-Host "`n✅ All services stopped`n" -ForegroundColor Green
