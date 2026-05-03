# Passpro Landing Page

Landing page for Passpro event management platform.

## Tech Stack

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **React Router** - Client-side routing

## Getting Started

### Install Dependencies

```bash
npm install
```

### Development

```bash
npm run dev
```

Runs the app on `http://localhost:3001`

### Build

```bash
npm run build
```

Builds the app for production to the `dist` folder.

### Preview

```bash
npm run preview
```

Preview the production build locally.

## Project Structure

```
src/
├── components/
│   └── landing/          # Landing page components
│       ├── HeroSection.tsx
│       ├── FeaturesSection.tsx
│       ├── HowItWorksSection.tsx
│       ├── StatsSection.tsx
│       └── Footer.tsx
├── pages/
│   └── LandingPage.tsx  # Main landing page
├── App.tsx              # App component with routing
├── main.tsx             # Entry point
└── index.css            # Global styles with Tailwind
```

## Color Scheme

Matches mobile app:
- Primary: `#FF8200` (Orange)
- Accent: `#164473` (Blue)
- Font: Raleway

