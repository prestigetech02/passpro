# Images Directory

Place your hero section images and videos here.

## Recommended Files

- `hero-bg.jpg` or `hero-bg.png` - Hero section background image
- `hero-video.mp4` - Hero section background video (optional)

## Usage

In `HomePage.tsx`, you can pass the image/video like this:

```tsx
<HeroSection 
  backgroundImage="/images/hero-bg.jpg" 
  backgroundVideo="/images/hero-video.mp4" 
/>
```

Or just use an image:

```tsx
<HeroSection backgroundImage="/images/hero-bg.jpg" />
```

## Image Recommendations

- **Format:** JPG or PNG
- **Size:** 1920x1080 or larger (will be cropped/centered)
- **Optimization:** Compress images for web (use tools like TinyPNG)

## Video Recommendations

- **Format:** MP4 (H.264 codec)
- **Size:** 1920x1080 or larger
- **Duration:** 10-30 seconds (loops automatically)
- **Optimization:** Compress for web to reduce file size

