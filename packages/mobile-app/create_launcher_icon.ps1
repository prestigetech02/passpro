# PowerShell script to create padded launcher icon (40% scale for app tray)
# This requires .NET Framework or .NET Core

Write-Host "Creating padded launcher icon (40% scale)..." -ForegroundColor Green

$inputPath = "assets\images\logo-icon.png"
$outputPath = "assets\images\logo-icon-launcher.png"

if (-not (Test-Path $inputPath)) {
    Write-Host "Error: $inputPath not found!" -ForegroundColor Red
    exit 1
}

# Check if System.Drawing is available
try {
    Add-Type -AssemblyName System.Drawing
    
    # Load original image
    $original = [System.Drawing.Image]::FromFile((Resolve-Path $inputPath))
    $originalWidth = $original.Width
    $originalHeight = $original.Height
    
    # Calculate new size (40% = smaller for app tray)
    $newWidth = [int]($originalWidth * 0.25)
    $newHeight = [int]($originalHeight * 0.3)
    
    # Create new bitmap with original size and white background
    $padded = New-Object System.Drawing.Bitmap($originalWidth, $originalHeight)
    $graphics = [System.Drawing.Graphics]::FromImage($padded)
    $graphics.Clear([System.Drawing.Color]::White)
    
    # Calculate center position
    $xOffset = ($originalWidth - $newWidth) / 2
    $yOffset = ($originalHeight - $newHeight) / 2
    
    # Draw resized image centered
    $graphics.DrawImage($original, $xOffset, $yOffset, $newWidth, $newHeight)
    
    # Save the padded image (use absolute path)
    $fullOutputPath = Join-Path (Get-Location) $outputPath
    $padded.Save($fullOutputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    
    # Cleanup
    $graphics.Dispose()
    $padded.Dispose()
    $original.Dispose()
    
    Write-Host "✅ Created padded icon: $outputPath" -ForegroundColor Green
    Write-Host "   Original: ${originalWidth}x${originalHeight}" -ForegroundColor Cyan
    Write-Host "   Scaled: ${newWidth}x${newHeight}" -ForegroundColor Cyan
    Write-Host "   Padding: ${xOffset}px on each side" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Now run: flutter pub run flutter_launcher_icons" -ForegroundColor Yellow
    
} catch {
    Write-Host "Error: System.Drawing not available. Please use one of these alternatives:" -ForegroundColor Red
    Write-Host "1. Use online tool: https://www.iloveimg.com/resize-image" -ForegroundColor Yellow
    Write-Host "2. Install Python and PIL: pip install Pillow" -ForegroundColor Yellow
    Write-Host "3. Use image editor to scale to 50% and add white padding" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Error details: $_" -ForegroundColor Red
}

