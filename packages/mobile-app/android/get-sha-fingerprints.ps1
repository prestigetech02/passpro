# PowerShell script to get SHA-1 and SHA-256 fingerprints from Android keystore
# Usage: .\get-sha-fingerprints.ps1 [keystore-path] [alias] [storepass] [keypass]

param(
    [string]$KeystorePath = "$env:USERPROFILE\.android\debug.keystore",
    [string]$Alias = "androiddebugkey",
    [string]$StorePass = "android",
    [string]$KeyPass = "android"
)

Write-Host "🔐 Android Keystore SHA Fingerprint Extractor" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host ""

# Check if keystore exists
if (-not (Test-Path $KeystorePath)) {
    Write-Host "❌ Error: Keystore file not found at: $KeystorePath" -ForegroundColor Red
    Write-Host ""
    Write-Host "Usage:" -ForegroundColor Yellow
    Write-Host "  .\get-sha-fingerprints.ps1 [keystore-path] [alias] [storepass] [keypass]"
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Yellow
    Write-Host "  # Debug keystore (default)"
    Write-Host "  .\get-sha-fingerprints.ps1"
    Write-Host ""
    Write-Host "  # Release keystore"
    Write-Host "  .\get-sha-fingerprints.ps1 C:\path\to\release-key.jks release"
    Write-Host "  (You'll be prompted for password)"
    Write-Host ""
    exit 1
}

Write-Host "📁 Keystore: $KeystorePath" -ForegroundColor Green
Write-Host "🏷️  Alias: $Alias" -ForegroundColor Green
Write-Host ""

# Get fingerprints
Write-Host "🔍 Extracting fingerprints..." -ForegroundColor Yellow
Write-Host ""

if ($StorePass -eq "android" -and $KeyPass -eq "android") {
    # Debug keystore - use passwords directly
    $output = keytool -list -v -keystore $KeystorePath -alias $Alias -storepass $StorePass -keypass $KeyPass 2>$null
    
    $sha1 = ($output | Select-String -Pattern "SHA1:\s+([A-F0-9:]+)").Matches.Groups[1].Value
    $sha256 = ($output | Select-String -Pattern "SHA256:\s+([A-F0-9:]+)").Matches.Groups[1].Value
    
    if ($sha1) {
        Write-Host "✅ SHA-1: $sha1" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Copy this SHA-1 to Firebase Console:" -ForegroundColor Cyan
        Write-Host "   $sha1" -ForegroundColor White
        Write-Host ""
    }
    
    if ($sha256) {
        Write-Host "✅ SHA-256: $sha256" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Copy this SHA-256 to Firebase Console:" -ForegroundColor Cyan
        Write-Host "   $sha256" -ForegroundColor White
        Write-Host ""
    }
} else {
    # Release keystore - prompt for password
    Write-Host "🔑 Enter keystore password:" -ForegroundColor Yellow
    $output = keytool -list -v -keystore $KeystorePath -alias $Alias 2>$null
    
    $sha1 = ($output | Select-String -Pattern "SHA1:\s+([A-F0-9:]+)").Matches.Groups[1].Value
    $sha256 = ($output | Select-String -Pattern "SHA256:\s+([A-F0-9:]+)").Matches.Groups[1].Value
    
    if ($sha1) {
        Write-Host "✅ SHA-1: $sha1" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Copy this SHA-1 to Firebase Console:" -ForegroundColor Cyan
        Write-Host "   $sha1" -ForegroundColor White
        Write-Host ""
    }
    
    if ($sha256) {
        Write-Host "✅ SHA-256: $sha256" -ForegroundColor Green
        Write-Host ""
        Write-Host "📋 Copy this SHA-256 to Firebase Console:" -ForegroundColor Cyan
        Write-Host "   $sha256" -ForegroundColor White
        Write-Host ""
    }
}

Write-Host "📝 Next steps:" -ForegroundColor Cyan
Write-Host "   1. Copy the SHA-1 and SHA-256 fingerprints above"
Write-Host "   2. Go to Firebase Console → Project Settings → Your Android App"
Write-Host "   3. Add both fingerprints in 'SHA certificate fingerprints' section"
Write-Host "   4. Download updated google-services.json"
Write-Host "   5. Replace packages\mobile-app\android\app\google-services.json"
Write-Host ""
Write-Host "📖 For detailed instructions, see: RELEASE_BUILD_SETUP.md" -ForegroundColor Yellow
Write-Host ""

