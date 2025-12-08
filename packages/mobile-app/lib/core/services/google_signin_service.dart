import 'package:google_sign_in/google_sign_in.dart';
import 'package:flutter/foundation.dart';

class GoogleSignInService {
  static final GoogleSignInService _instance = GoogleSignInService._internal();
  factory GoogleSignInService() => _instance;
  GoogleSignInService._internal();

  // Google Sign-In configuration
  // The package automatically detects Android/iOS client IDs from:
  // - Android: google-services.json or package name lookup
  // - iOS: GoogleService-Info.plist or bundle ID lookup
  // serverClientId is optional - used for backend token verification
  // If you want to explicitly set it, uncomment and add your Web Client ID
  final GoogleSignIn _googleSignIn = GoogleSignIn(
    scopes: [
      'email',
      'profile',
    ],
    // Optional: Uncomment to explicitly set Web Client ID for backend verification
    // serverClientId: 'your-web-client-id.apps.googleusercontent.com',
  );

  /// Sign in with Google
  /// Returns the GoogleSignInAuthentication with idToken and accessToken
  Future<GoogleSignInAuthentication?> signIn() async {
    try {
      final GoogleSignInAccount? account = await _googleSignIn.signIn();
      
      if (account == null) {
        // User canceled the sign-in
        debugPrint('Google Sign-In canceled by user');
        return null;
      }

      // Get authentication details
      final GoogleSignInAuthentication auth = await account.authentication;
      
      debugPrint('Google Sign-In successful');
      debugPrint('Email: ${account.email}');
      debugPrint('Name: ${account.displayName}');
      
      return auth;
    } catch (e) {
      debugPrint('Google Sign-In error: $e');
      rethrow;
    }
  }

  /// Sign out from Google
  Future<void> signOut() async {
    try {
      await _googleSignIn.signOut();
      debugPrint('Google Sign-Out successful');
    } catch (e) {
      debugPrint('Google Sign-Out error: $e');
      rethrow;
    }
  }

  /// Check if user is currently signed in
  Future<bool> isSignedIn() async {
    return await _googleSignIn.isSignedIn();
  }

  /// Get current signed in account
  Future<GoogleSignInAccount?> getCurrentUser() async {
    return _googleSignIn.currentUser;
  }

  /// Disconnect from Google account
  Future<void> disconnect() async {
    try {
      await _googleSignIn.disconnect();
      debugPrint('Google Disconnect successful');
    } catch (e) {
      debugPrint('Google Disconnect error: $e');
      rethrow;
    }
  }
}

