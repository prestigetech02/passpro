#!/bin/bash

# Script to get SHA-1 and SHA-256 fingerprints from Android keystore
# Usage: ./get-sha-fingerprints.sh [keystore-path] [alias] [storepass] [keypass]

echo "🔐 Android Keystore SHA Fingerprint Extractor"
echo "=============================================="
echo ""

# Default values (debug keystore)
KEYSTORE_PATH="${1:-$HOME/.android/debug.keystore}"
ALIAS="${2:-androiddebugkey}"
STOREPASS="${3:-android}"
KEYPASS="${4:-android}"

# Check if keystore exists
if [ ! -f "$KEYSTORE_PATH" ]; then
    echo "❌ Error: Keystore file not found at: $KEYSTORE_PATH"
    echo ""
    echo "Usage:"
    echo "  ./get-sha-fingerprints.sh [keystore-path] [alias] [storepass] [keypass]"
    echo ""
    echo "Examples:"
    echo "  # Debug keystore (default)"
    echo "  ./get-sha-fingerprints.sh"
    echo ""
    echo "  # Release keystore"
    echo "  ./get-sha-fingerprints.sh ~/release-key.jks release"
    echo "  (You'll be prompted for password)"
    echo ""
    exit 1
fi

echo "📁 Keystore: $KEYSTORE_PATH"
echo "🏷️  Alias: $ALIAS"
echo ""

# Get fingerprints
echo "🔍 Extracting fingerprints..."
echo ""

if [ "$STOREPASS" = "android" ] && [ "$KEYPASS" = "android" ]; then
    # Debug keystore - use passwords directly
    keytool -list -v -keystore "$KEYSTORE_PATH" -alias "$ALIAS" -storepass "$STOREPASS" -keypass "$KEYPASS" 2>/dev/null | grep -E "(SHA1|SHA256)" | while read -r line; do
        if [[ $line == *"SHA1:"* ]]; then
            SHA1=$(echo "$line" | awk '{print $2}')
            echo "✅ SHA-1: $SHA1"
            echo ""
            echo "📋 Copy this SHA-1 to Firebase Console:"
            echo "   $SHA1"
            echo ""
        elif [[ $line == *"SHA256:"* ]]; then
            SHA256=$(echo "$line" | awk '{print $2}')
            echo "✅ SHA-256: $SHA256"
            echo ""
            echo "📋 Copy this SHA-256 to Firebase Console:"
            echo "   $SHA256"
            echo ""
        fi
    done
else
    # Release keystore - prompt for password
    echo "🔑 Enter keystore password:"
    keytool -list -v -keystore "$KEYSTORE_PATH" -alias "$ALIAS" 2>/dev/null | grep -E "(SHA1|SHA256)" | while read -r line; do
        if [[ $line == *"SHA1:"* ]]; then
            SHA1=$(echo "$line" | awk '{print $2}')
            echo "✅ SHA-1: $SHA1"
            echo ""
            echo "📋 Copy this SHA-1 to Firebase Console:"
            echo "   $SHA1"
            echo ""
        elif [[ $line == *"SHA256:"* ]]; then
            SHA256=$(echo "$line" | awk '{print $2}')
            echo "✅ SHA-256: $SHA256"
            echo ""
            echo "📋 Copy this SHA-256 to Firebase Console:"
            echo "   $SHA256"
            echo ""
        fi
    done
fi

echo "📝 Next steps:"
echo "   1. Copy the SHA-1 and SHA-256 fingerprints above"
echo "   2. Go to Firebase Console → Project Settings → Your Android App"
echo "   3. Add both fingerprints in 'SHA certificate fingerprints' section"
echo "   4. Download updated google-services.json"
echo "   5. Replace packages/mobile-app/android/app/google-services.json"
echo ""
echo "📖 For detailed instructions, see: RELEASE_BUILD_SETUP.md"
echo ""

