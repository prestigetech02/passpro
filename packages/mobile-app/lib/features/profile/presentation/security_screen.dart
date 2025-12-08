import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/biometric_service.dart';
import 'package:mobile_app/core/services/two_factor_service.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/core/providers/api_client_provider.dart';
import 'package:mobile_app/core/providers/user_provider.dart';
import 'package:mobile_app/features/profile/presentation/screens/change_password_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/two_factor_setup_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/two_factor_verify_screen.dart';

class SecurityScreen extends ConsumerStatefulWidget {
  const SecurityScreen({super.key});

  @override
  ConsumerState<SecurityScreen> createState() => _SecurityScreenState();
}

class _SecurityScreenState extends ConsumerState<SecurityScreen> {
  final BiometricService _biometricService = BiometricService();
  bool _biometricEnabled = false;
  bool _biometricAvailable = false;
  String _biometricTypeName = 'Biometric';
  bool _twoFactorEnabled = false;
  bool _loginAlertsEnabled = true;
  bool _isLoadingBiometric = false;
  bool _isLoadingTwoFactor = false;
  bool _isLoadingLoginAlerts = false;

  @override
  void initState() {
    super.initState();
    _checkBiometricAvailability();
    _loadBiometricPreference();
    _loadTwoFactorPreference();
    _loadLoginAlertsPreference();
  }

  Future<void> _loadLoginAlertsPreference() async {
    try {
      final userState = ref.read(userProvider);
      final user = userState.user;
      if (user != null && mounted) {
        setState(() {
          _loginAlertsEnabled = user['login_alerts_enabled'] ?? true;
        });
      }
    } catch (e) {
      // Handle error silently
    }
  }

  Future<void> _loadTwoFactorPreference() async {
    try {
      final apiClient = ref.read(apiClientProvider);
      final twoFactorService = TwoFactorService(apiClient: apiClient);
      final isEnabled = await twoFactorService.isTwoFactorEnabled();
      
      if (mounted) {
        setState(() {
          _twoFactorEnabled = isEnabled;
        });
      }
    } catch (e) {
      // Handle error silently
    }
  }

  Future<void> _checkBiometricAvailability() async {
    final isAvailable = await _biometricService.isAvailable();
    final availableTypes = await _biometricService.getAvailableBiometrics();
    final typeName = _biometricService.getBiometricTypeName(availableTypes);

    if (mounted) {
      setState(() {
        _biometricAvailable = isAvailable;
        _biometricTypeName = typeName;
      });
    }
  }

  Future<void> _loadBiometricPreference() async {
    final isEnabled = await _biometricService.isBiometricEnabled();
    if (mounted) {
      setState(() {
        _biometricEnabled = isEnabled;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFDFDFE),
      body: Column(
        children: [
          // Header
          Container(
            padding: EdgeInsets.only(
              top: MediaQuery.of(context).padding.top + 16,
              left: 24,
              right: 24,
              bottom: 20,
            ),
            decoration: const BoxDecoration(
              color: Color(0xFFFFE5D9), // Light peach/orange background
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
                Text(
                  'Security',
                  style: AppTheme.heading3.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          ),
          // Content
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                children: [
                  // Password Section
                  _buildSecuritySection(
                    title: 'Password',
                    items: [
                      _SecurityItem(
                        icon: Icons.lock_outline,
                        title: 'Change Password',
                        subtitle: 'Update your account password',
                        onTap: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (context) => const ChangePasswordScreen(),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  // Authentication Section
                  _buildSecuritySection(
                    title: 'Authentication',
                    items: [
                      _SecurityItem(
                        icon: Icons.fingerprint_outlined,
                        title: 'Biometric Authentication',
                        subtitle: _isLoadingBiometric
                            ? 'Authenticating...'
                            : _biometricAvailable
                                ? 'Use $_biometricTypeName to unlock'
                                : 'Biometric authentication not available',
                        trailing: _isLoadingBiometric
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : Switch(
                                value: _biometricEnabled,
                                onChanged: _biometricAvailable && !_isLoadingBiometric
                                    ? (value) => _handleBiometricToggle(value)
                                    : null,
                          activeColor: AppTheme.primaryColor,
                        ),
                        onTap: _biometricAvailable && !_isLoadingBiometric
                            ? () => _handleBiometricToggle(!_biometricEnabled)
                            : () {},
                      ),
                      _SecurityItem(
                        icon: Icons.verified_user_outlined,
                        title: 'Two-Factor Authentication',
                        subtitle: _twoFactorEnabled
                            ? 'Enabled - Add extra security'
                            : 'Add an extra layer of security',
                        trailing: _isLoadingTwoFactor
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : Switch(
                                value: _twoFactorEnabled,
                                onChanged: !_isLoadingTwoFactor
                                    ? (value) => _handleTwoFactorToggle(value)
                                    : null,
                                activeColor: AppTheme.primaryColor,
                              ),
                        onTap: !_isLoadingTwoFactor
                            ? () => _handleTwoFactorToggle(!_twoFactorEnabled)
                            : () {},
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  // Security Options Section
                  _buildSecuritySection(
                    title: 'Security Options',
                    items: [
                      _SecurityItem(
                        icon: Icons.notifications_active_outlined,
                        title: 'Login Alerts',
                        subtitle: 'Get notified of new device logins',
                        trailing: _isLoadingLoginAlerts
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : Switch(
                                value: _loginAlertsEnabled,
                                onChanged: !_isLoadingLoginAlerts
                                    ? (value) => _handleLoginAlertsToggle(value)
                                    : null,
                                activeColor: AppTheme.primaryColor,
                              ),
                        onTap: !_isLoadingLoginAlerts
                            ? () => _handleLoginAlertsToggle(!_loginAlertsEnabled)
                            : () {},
                      ),
                      _SecurityItem(
                        icon: Icons.devices_outlined,
                        title: 'Session Management',
                        subtitle: 'Manage active sessions and devices',
                        trailing: Icon(
                          Icons.chevron_right_rounded,
                          color: AppTheme.textSecondary.withOpacity(0.5),
                          size: 24,
                        ),
                        onTap: () {
                          _showSessionManagementDialog(context);
                        },
                      ),
                    ],
                  ),
                  const SizedBox(height: 24),
                  // Account Security Section
                  _buildSecuritySection(
                    title: 'Account Security',
                    items: [
                      _SecurityItem(
                        icon: Icons.logout_outlined,
                        title: 'Logout All Devices',
                        subtitle: 'Sign out from all devices',
                        onTap: () {
                          _showLogoutAllDialog(context);
                        },
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSecuritySection({
    required String title,
    required List<_SecurityItem> items,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 12),
          child: Text(
            title,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
              fontWeight: FontWeight.w600,
              fontSize: 13,
              letterSpacing: 0.5,
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: AppTheme.getCardColor(context),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            children: items.asMap().entries.map((entry) {
              final index = entry.key;
              final item = entry.value;
              final isLast = index == items.length - 1;
              return _buildSecurityItem(item, isLast);
            }).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildSecurityItem(_SecurityItem item, bool isLast) {
    return InkWell(
      onTap: item.onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          border: isLast
              ? null
              : Border(
                  bottom: BorderSide(
                    color: AppTheme.borderColor.withOpacity(0.5),
                    width: 1,
                  ),
                ),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: AppTheme.primaryColor.withOpacity(0.1),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(
                item.icon,
                color: AppTheme.primaryColor,
                size: 22,
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title,
                    style: AppTheme.bodyLarge.copyWith(
                      fontWeight: FontWeight.w600,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                  if (item.subtitle != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      item.subtitle!,
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (item.trailing != null) item.trailing!,
          ],
        ),
      ),
    );
  }

  Future<void> _handleBiometricToggle(bool value) async {
    if (value) {
      // Enable biometric - authenticate first
      await _enableBiometric();
    } else {
      // Disable biometric - show confirmation
      await _disableBiometric();
    }
  }

  Future<void> _enableBiometric() async {
    if (!_biometricAvailable) {
      _showErrorSnackBar('Biometric authentication is not available on this device');
      setState(() {
        _biometricEnabled = false;
      });
      return;
    }

    setState(() {
      _isLoadingBiometric = true;
    });

    // Authenticate with biometrics - get detailed error info
    final authResult = await _biometricService.authenticateWithError(
      reason: 'Authenticate to enable $_biometricTypeName',
    );

    if (mounted) {
      setState(() {
        _isLoadingBiometric = false;
      });

      if (authResult['success'] == true) {
        // Save preference
        final saved = await _biometricService.setBiometricEnabled(true);
        if (saved) {
          setState(() {
            _biometricEnabled = true;
          });
          _showSuccessSnackBar('$_biometricTypeName authentication enabled');
        } else {
          setState(() {
            _biometricEnabled = false;
          });
          _showErrorSnackBar('Failed to save biometric preference');
        }
      } else {
        setState(() {
          _biometricEnabled = false;
        });
        // Show specific error message
        final errorMessage = authResult['error'] ?? 'Authentication failed or cancelled';
        _showErrorSnackBar(errorMessage);
      }
    }
  }

  Future<void> _disableBiometric() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: Theme.of(context).brightness == Brightness.dark
            ? AppTheme.darkSurfaceColor
            : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Disable Biometric Authentication',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'Are you sure you want to disable $_biometricTypeName authentication?',
          style: AppTheme.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
            ),
            child: const Text('Disable'),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      final saved = await _biometricService.setBiometricEnabled(false);
      if (saved) {
        setState(() {
          _biometricEnabled = false;
        });
        _showSuccessSnackBar('Biometric authentication disabled');
      } else {
        _showErrorSnackBar('Failed to update biometric preference');
      }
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

  Future<void> _handleTwoFactorToggle(bool value) async {
    if (value) {
      // Enable 2FA - navigate to setup screen
      await _enableTwoFactor();
    } else {
      // Disable 2FA - show verification screen
      await _disableTwoFactor();
    }
  }

  Future<void> _enableTwoFactor() async {
    final result = await Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => const TwoFactorSetupScreen(),
      ),
    );

    if (mounted) {
      if (result == true) {
        // Setup was successful
        await _loadTwoFactorPreference();
        _showSuccessSnackBar('Two-factor authentication enabled successfully');
      } else {
        // Setup was cancelled or failed
        setState(() {
          _twoFactorEnabled = false;
        });
      }
    }
  }

  Future<void> _disableTwoFactor() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: Theme.of(context).brightness == Brightness.dark
            ? AppTheme.darkSurfaceColor
            : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Disable Two-Factor Authentication',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'You will need to verify your identity with a code from your authenticator app to disable two-factor authentication.',
          style: AppTheme.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
            ),
            child: const Text('Continue'),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      setState(() {
        _isLoadingTwoFactor = true;
      });

      // Navigate to verification screen
      final result = await Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => const TwoFactorVerifyScreen(
            isEnabling: false,
          ),
        ),
      );

      if (mounted) {
        setState(() {
          _isLoadingTwoFactor = false;
        });

        if (result == true) {
          // Disable was successful
          await _loadTwoFactorPreference();
          _showSuccessSnackBar('Two-factor authentication disabled successfully');
        } else {
          // Verification failed or was cancelled
          setState(() {
            _twoFactorEnabled = true;
          });
        }
      }
    } else if (mounted) {
      // User cancelled the dialog
      setState(() {
        _twoFactorEnabled = true;
      });
    }
  }

  void _showSessionManagementDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: Theme.of(context).brightness == Brightness.dark
            ? AppTheme.darkSurfaceColor
            : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Active Sessions',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Current Device',
                style: AppTheme.bodyMedium.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'iPhone 14 Pro • iOS 17.0\nLast active: Just now',
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Other Devices',
                style: AppTheme.bodyMedium.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'No other active sessions',
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'Close',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showLogoutAllDialog(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: Theme.of(context).brightness == Brightness.dark
            ? AppTheme.darkSurfaceColor
            : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Logout All Devices',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'This will sign you out from all devices, including this one. You\'ll need to sign in again on all devices.',
          style: AppTheme.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
            ),
            child: const Text('Logout All'),
          ),
        ],
      ),
    );

    if (confirmed == true && mounted) {
      await _handleLogoutAllDevices(context);
    }
  }

  Future<void> _handleLogoutAllDevices(BuildContext context) async {
    // Show loading indicator
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (context) => const Center(
        child: CircularProgressIndicator(),
      ),
    );

    try {
      final authNotifier = ref.read(authProvider.notifier);
      await authNotifier.logoutAllDevices();

      if (mounted) {
        // Close loading dialog
        Navigator.of(context).pop();

        // Show success message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: const Text('Logged out from all devices successfully'),
            backgroundColor: AppTheme.successColor,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
        );

        // Navigate to login screen and clear navigation stack
        if (mounted) {
          Navigator.of(context).pushNamedAndRemoveUntil(
            '/login',
            (route) => false,
          );
        }
      }
    } catch (e) {
      if (mounted) {
        // Close loading dialog
        Navigator.of(context).pop();

        // Show error message
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
          ),
        );
      }
    }
  }

  Future<void> _handleLoginAlertsToggle(bool value) async {
    setState(() {
      _isLoadingLoginAlerts = true;
    });

    try {
      await ref.read(userProvider.notifier).updateProfile(
        loginAlertsEnabled: value,
      );
      
      if (mounted) {
        setState(() {
          _loginAlertsEnabled = value;
          _isLoadingLoginAlerts = false;
        });
        _showSuccessSnackBar(
          value 
            ? 'Login alerts enabled' 
            : 'Login alerts disabled'
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoadingLoginAlerts = false;
          // Revert to previous value on error
          _loginAlertsEnabled = !value;
        });
        _showErrorSnackBar('Failed to update login alerts preference');
      }
    }
  }
}

class _SecurityItem {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;
  final VoidCallback onTap;

  _SecurityItem({
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
    required this.onTap,
  });
}