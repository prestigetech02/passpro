# Ngrok Startup Script for Paystack Webhooks
# This script starts ngrok on port 3000 (backend port)

Write-Host "Starting ngrok on port 3000..." -ForegroundColor Green
Write-Host "Make sure your backend is running on port 3000 first!" -ForegroundColor Yellow
Write-Host ""

# Try to find ngrok in common locations
$ngrokPath = $null

# Check if ngrok is in PATH
if (Get-Command ngrok -ErrorAction SilentlyContinue) {
    $ngrokPath = "ngrok"
}
# Check Downloads folder
elseif (Test-Path "$env:USERPROFILE\Downloads\ngrok.exe") {
    $ngrokPath = "$env:USERPROFILE\Downloads\ngrok.exe"
}
# Check Desktop
elseif (Test-Path "$env:USERPROFILE\Desktop\ngrok.exe") {
    $ngrokPath = "$env:USERPROFILE\Desktop\ngrok.exe"
}
# Check current directory
elseif (Test-Path ".\ngrok.exe") {
    $ngrokPath = ".\ngrok.exe"
}

if ($ngrokPath) {
    Write-Host "Found ngrok at: $ngrokPath" -ForegroundColor Green
    Write-Host "Starting ngrok http 3000..." -ForegroundColor Cyan
    Write-Host ""
    Write-Host "After ngrok starts, copy the HTTPS URL and update Paystack webhook:" -ForegroundColor Yellow
    Write-Host "https://YOUR-NGROK-URL.ngrok.io/api/v1/payments/webhook/paystack" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Press Ctrl+C to stop ngrok" -ForegroundColor Gray
    Write-Host ""
    
    & $ngrokPath http 3000
} else {
    Write-Host "Ngrok not found. Please:" -ForegroundColor Red
    Write-Host "1. Download ngrok from https://ngrok.com/download" -ForegroundColor Yellow
    Write-Host "2. Place ngrok.exe in this directory, or" -ForegroundColor Yellow
    Write-Host "3. Add ngrok to your PATH, or" -ForegroundColor Yellow
    Write-Host "4. Use: npx ngrok http 3000" -ForegroundColor Yellow
}

