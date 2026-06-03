#!/bin/bash

# Passpro Setup Script

echo "🚀 Setting up Passpro project..."

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install admin frontend dependencies
echo "📦 Installing admin frontend dependencies..."
cd packages/admin-frontend
npm install
cd ../..

# Install Flutter dependencies for mobile app
echo "📦 Installing mobile app dependencies..."
cd packages/mobile-app
flutter pub get
cd ../..

# Install Flutter dependencies for verifier app
echo "📦 Installing verifier app dependencies..."
cd packages/verifier-app
flutter pub get
cd ../..

echo "✅ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Set up environment variables (see docs/SETUP.md)"
echo "2. Install Laravel dependencies: npm run install:backend"
echo "3. Set up database and run migrations (packages/backend-laravel)"
echo "4. Start development servers"

