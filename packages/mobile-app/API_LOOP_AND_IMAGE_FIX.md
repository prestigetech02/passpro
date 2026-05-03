# Fix: Repeated API Calls & Images Not Loading

## Issues Found

### 1. ✅ Repeated API Calls (FIXED)
**Problem:** The home screen was calling `_loadData()` on every `build()`, causing repeated API calls to:
- `/api/v1/settings`
- `/api/v1/events`
- `/api/v1/categories`
- `/api/v1/organizers/top`

**Root Cause:**
- `Future.microtask(() => _loadData());` was in the `build()` method (line 308)
- `build()` runs every time the widget rebuilds (which happens frequently with `ref.watch()`)
- This created an infinite loop of API calls

**Fix Applied:**
- Moved `_loadData()` to `initState()` using `WidgetsBinding.instance.addPostFrameCallback()`
- Removed the call from `build()` method
- Fixed duplicate `_loadBanner()` call in refresh handler

### 2. ✅ Images Not Loading (FIXED)
**Problem:** Images from Laravel backend might be:
- Relative URLs instead of absolute URLs
- Empty/null values
- Cloudinary URLs missing protocol
- Invalid URL formats

**Fix Applied:**
- Created `ImageUrlHelper` utility to normalize image URLs
- Updated `EventMapper` to use `ImageUrlHelper.normalizeImageUrl()`
- Handles:
  - Absolute URLs (http://, https://) - return as-is
  - Relative URLs - log warning and return null (show placeholder)
  - Cloudinary URLs without protocol - add https://
  - Invalid formats - return null (show placeholder)

## Files Modified

1. **packages/mobile-app/lib/features/home/presentation/screens/home_screen.dart**
   - Moved `_loadData()` from `build()` to `initState()`
   - Fixed duplicate `_loadBanner()` calls
   - Removed repeated API calls

2. **packages/mobile-app/lib/core/utils/image_url_helper.dart** (NEW)
   - Utility to normalize image URLs
   - Validates and fixes image URL formats

3. **packages/mobile-app/lib/core/utils/event_mapper.dart**
   - Updated to use `ImageUrlHelper.normalizeImageUrl()`
   - Normalizes all image URLs (cover images, avatars, etc.)

## Next Steps to Test

### 1. Restart the App
The repeated API calls should stop after restarting the app.

### 2. Check Image URLs from Laravel
Verify that Laravel returns **absolute URLs** for images (Cloudinary URLs).

If Laravel is returning relative URLs or URLs without protocol, we need to:
- Check Laravel's Cloudinary configuration
- Ensure images are stored with full URLs in the database
- Or update `ImageUrlHelper` to prepend the base URL for relative URLs

### 3. Check CORS for Images
If images are on Cloudinary but still not loading:
- Cloudinary should allow CORS by default
- But check if there are any CORS restrictions

### 4. Verify API Response
Check what the Laravel API actually returns:
```bash
# Test events endpoint
curl http://localhost:8000/api/v1/events | jq '.data[0].cover_image_url'
```

Should return something like:
```json
"https://res.cloudinary.com/your-cloud/image/upload/v123/event.jpg"
```

Not:
```json
"/uploads/event.jpg"  // ❌ Relative URL
"res.cloudinary.com/..."  // ❌ Missing protocol
```

## Expected Behavior After Fix

### Before Fix:
- API calls every 1-2 seconds (infinite loop)
- Images not loading (relative URLs or invalid formats)
- High server load

### After Fix:
- API calls only once on app start
- API calls only on pull-to-refresh
- Images load correctly (if URLs are valid)
- Placeholder shown for missing/invalid image URLs

## If Images Still Don't Load

1. **Check what Laravel returns:**
   ```bash
   curl http://localhost:8000/api/v1/events | jq '.data[0] | {id, title, cover_image_url}'
   ```

2. **Check Cloudinary configuration in Laravel:**
   - Verify `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` in `.env`
   - Check if images are uploaded with full URLs

3. **Test image URL directly:**
   - Copy the image URL from API response
   - Try opening it in browser
   - If it loads in browser but not in app, might be CORS or network issue

4. **Check app logs:**
   - Look for warnings: `⚠️ Warning: Received relative image URL: ...`
   - These indicate the URL format needs fixing in Laravel

## Additional Improvements Needed

1. **Caching:** Consider adding response caching to reduce API calls
2. **Rate Limiting:** Monitor if API calls are still too frequent
3. **Image Caching:** `CachedNetworkImage` should handle caching, but verify it's working
