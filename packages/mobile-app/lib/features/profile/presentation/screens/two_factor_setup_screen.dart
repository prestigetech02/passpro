import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/two_factor_service.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/core/providers/api_client_provider.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';

class TwoFactorSetupScreen extends ConsumerStatefulWidget {
  const TwoFactorSetupScreen({super.key});

  @override
  ConsumerState<TwoFactorSetupScreen> createState() => _TwoFactorSetupScreenState();
}

class _TwoFactorSetupScreenState extends ConsumerState<TwoFactorSetupScreen> {
  final _verificationCodeController = TextEditingController();
  String? _secret;
  String? _qrCodeData;
  bool _isLoading = false;
  bool _isVerifying = false;
  bool _isSecretVisible = false;

  @override
  void initState() {
    super.initState();
    _initializeSetup();
  }

  @override
  void dispose() {
    _verificationCodeController.dispose();
    super.dispose();
  }

  Future<void> _initializeSetup() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final authState = ref.read(authProvider);
      final email = authState.user?['email'] ?? 'user@example.com';
      
      final apiClient = ref.read(apiClientProvider);
      final twoFactorService = TwoFactorService(apiClient: apiClient);
      
      final result = await twoFactorService.initializeSetup(email: email);

      if (mounted && result != null) {
        setState(() {
          _secret = result['secret'];
          _qrCodeData = result['qrCode'];
          _isLoading = false;
        });
      } else {
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
          _showErrorSnackBar('Failed to initialize 2FA setup');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
        _showErrorSnackBar('Error: ${e.toString()}');
      }
    }
  }

  Future<void> _verifyAndEnable() async {
    final code = _verificationCodeController.text.trim();
    if (code.length != 6) {
      _showErrorSnackBar('Please enter a valid 6-digit code');
      return;
    }

    if (_secret == null) {
      _showErrorSnackBar('Secret not available. Please try again.');
      return;
    }

    setState(() {
      _isVerifying = true;
    });

    try {
      final apiClient = ref.read(apiClientProvider);
      final twoFactorService = TwoFactorService(apiClient: apiClient);
      
      final success = await twoFactorService.enableTwoFactor(
        secret: _secret!,
        verificationCode: code,
      );

      if (mounted) {
        setState(() {
          _isVerifying = false;
        });

        if (success) {
          _showSuccessSnackBar('Two-factor authentication enabled successfully');
          Navigator.of(context).pop(true); // Return success
        } else {
          _showErrorSnackBar('Invalid verification code. Please try again.');
        }
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isVerifying = false;
        });
        _showErrorSnackBar('Error: ${e.toString()}');
      }
    }
  }

  void _copySecret() {
    if (_secret != null) {
      Clipboard.setData(ClipboardData(text: _secret!));
      _showSuccessSnackBar('Secret copied to clipboard');
    }
  }

  void _shareSecret() {
    if (_secret != null) {
      Share.share(
        'PassPro 2FA Secret: $_secret\n\nAdd this to your authenticator app manually if you cannot scan the QR code.',
        subject: 'PassPro Two-Factor Authentication Secret',
      );
    }
  }

  void _showSuccessSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: AppTheme.successColor,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    );
  }

  void _showErrorSnackBar(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: AppTheme.errorColor,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(8),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFDFDFE),
      body: SafeArea(
        child: Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.symmetric(
                horizontal: 24,
                vertical: 16,
              ),
              decoration: const BoxDecoration(
                color: Color(0xFFFFE5D9),
                borderRadius: BorderRadius.only(
                  bottomLeft: Radius.circular(24),
                  bottomRight: Radius.circular(24),
                ),
              ),
              child: Row(
                children: [
                  IconButton(
                    icon: const Icon(Icons.arrow_back),
                    color: AppTheme.textPrimary,
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                  Expanded(
                    child: Text(
                      'Setup 2FA Authentication',
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            // Content
            Expanded(
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : SingleChildScrollView(
                      padding: EdgeInsets.only(
                        left: 24,
                        right: 24,
                        top: 24,
                        bottom: MediaQuery.of(context).viewInsets.bottom + 24,
                      ),
                      keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                        // Instructions
                        Container(
                          padding: const EdgeInsets.all(16),
                          decoration: BoxDecoration(
                            color: AppTheme.primaryColor.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: AppTheme.primaryColor.withOpacity(0.2),
                            ),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Icon(
                                    Icons.info_outline,
                                    color: AppTheme.primaryColor,
                                    size: 24,
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Text(
                                      'Scan the QR code with your authenticator app',
                                      style: AppTheme.bodyLarge.copyWith(
                                        fontWeight: FontWeight.w600,
                                        color: AppTheme.textPrimary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Text(
                                '1. Open your authenticator app (Google Authenticator, Authy, etc.)\n'
                                '2. Scan the QR code below\n'
                                '3. Enter the 6-digit code to verify',
                                style: AppTheme.bodySmall.copyWith(
                                  color: AppTheme.textPrimary,
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 32),
                        // QR Code
                        if (_qrCodeData != null) ...[
                          Center(
                            child: Container(
                              padding: const EdgeInsets.all(20),
                              decoration: BoxDecoration(
                                color: AppTheme.getCardColor(context),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(
                                  color: AppTheme.borderColor,
                                ),
                              ),
                              child: QrImageView(
                                data: _qrCodeData!,
                                version: QrVersions.auto,
                                size: 250.0,
                                backgroundColor: AppTheme.getCardColor(context),
                              ),
                            ),
                          ),
                          const SizedBox(height: 24),
                          // Secret Key
                          Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                                      color: Theme.of(context).brightness == Brightness.dark
                                          ? AppTheme.darkTextPrimary
                                          : Colors.white,
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Or enter this code manually:',
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 12),
                                Row(
                                  children: [
                                    Expanded(
                                      child: GestureDetector(
                                        onTap: () {
                                          setState(() {
                                            _isSecretVisible = !_isSecretVisible;
                                          });
                                        },
                                        child: Container(
                                          padding: const EdgeInsets.all(12),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFF5F5F5),
                                            borderRadius: BorderRadius.circular(8),
                                            border: Border.all(
                                              color: AppTheme.borderColor,
                                            ),
                                          ),
                                          child: Row(
                                            children: [
                                              Expanded(
                                                child: Text(
                                                  _isSecretVisible && _secret != null
                                                      ? _secret!
                                                      : '•••• •••• •••• ••••',
                                                  style: AppTheme.bodyLarge.copyWith(
                                                    fontFamily: 'monospace',
                                                    letterSpacing: 2,
                                                  ),
                                                ),
                                              ),
                                              Icon(
                                                _isSecretVisible
                                                    ? Icons.visibility_off
                                                    : Icons.visibility,
                                                color: AppTheme.textSecondary,
                                              ),
                                            ],
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    IconButton(
                                      icon: const Icon(Icons.copy),
                                      onPressed: _copySecret,
                                      color: AppTheme.primaryColor,
                                    ),
                                    IconButton(
                                      icon: const Icon(Icons.share),
                                      onPressed: _shareSecret,
                                      color: AppTheme.primaryColor,
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 32),
                          // Verification Code Input
                          Text(
                            'Enter verification code',
                            style: AppTheme.bodyMedium.copyWith(
                              fontWeight: FontWeight.w500,
                              color: AppTheme.textPrimary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          TextField(
                            controller: _verificationCodeController,
                            keyboardType: TextInputType.number,
                            maxLength: 6,
                            textAlign: TextAlign.center,
                            style: AppTheme.heading2.copyWith(
                              letterSpacing: 8,
                              fontFamily: 'monospace',
                            ),
                            decoration: InputDecoration(
                              hintText: '000000',
                              hintStyle: AppTheme.heading2.copyWith(
                                letterSpacing: 8,
                                color: AppTheme.textDisabled,
                                fontFamily: 'monospace',
                              ),
                              filled: true,
                              fillColor: Colors.white,
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: BorderSide(color: AppTheme.borderColor),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: BorderSide(color: AppTheme.borderColor),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                                borderSide: BorderSide(color: AppTheme.primaryColor, width: 2),
                              ),
                              counterText: '',
                              contentPadding: const EdgeInsets.symmetric(vertical: 16),
                            ),
                            inputFormatters: [
                              FilteringTextInputFormatter.digitsOnly,
                            ],
                          ),
                          const SizedBox(height: 32),
                          // Verify Button
                          ElevatedButton(
                            onPressed: _isVerifying ? null : _verifyAndEnable,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.primaryColor,
                              foregroundColor: Colors.white,
                              padding: const EdgeInsets.symmetric(vertical: 16),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(16),
                              ),
                            ),
                            child: _isVerifying
                                ? const SizedBox(
                                    height: 20,
                                    width: 20,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                      valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                    ),
                                  )
                                : Text(
                                    'Verify & Enable',
                                    style: AppTheme.bodyLarge.copyWith(
                                      color: AppTheme.getCardColor(context),
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                          ),
                        ],
                        ],
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

