#!/bin/bash

# Passpro Setup Script

echo "🚀 Setting up Passpro project..."

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd packages/backend
npm install
cd ../..

# Install admin frontend dependencies
echo "📦 Installing admin frontend dependencies..."
cd packages/admin-frontend
npm install
cd ../..

# Install shared package dependencies
echo "📦 Installing shared package dependencies..."
cd packages/shared
npm install
npm run build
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
echo "2. Set up database"
echo "3. Run migrations"
echo "4. Start development servers"

