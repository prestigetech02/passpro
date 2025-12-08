# Creating App Icon with Padding

To scale down the app icon by 2x (make it half size with padding), you have a few options:

## Option 1: Use Online Tool (Easiest)
1. Go to https://www.iloveimg.com/resize-image or similar
2. Upload `assets/images/logo-icon.png`
3. Resize to 50% of original size
4. Add padding/background to make it 1024x1024 (or original size)
5. Save as `assets/images/logo-icon-launcher.png`
6. Update pubspec.yaml to use the new file

## Option 2: Use ImageMagick (If Installed)
```powershell
# Scale down to 50% and add padding
magick convert assets/images/logo-icon.png -resize 50% -gravity center -background white -extent 1024x1024 assets/images/logo-icon-launcher.png
```

## Option 3: Use Python/PIL Script
Create a script to add padding programmatically.

## Option 4: Manual in Image Editor
1. Open logo-icon.png in any image editor
2. Scale down to 50%
3. Add white background padding to center it
4. Export as logo-icon-launcher.png

After creating the padded version, update pubspec.yaml to use it.

