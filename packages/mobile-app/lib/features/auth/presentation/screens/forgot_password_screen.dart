import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:mobile_app/features/auth/presentation/widgets/auth_text_field.dart';
import 'package:mobile_app/shared/widgets/widgets.dart';
import 'package:mobile_app/core/providers/api_client_provider.dart';
import 'package:mobile_app/features/auth/presentation/screens/verify_otp_screen.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  bool _isLoading = false;

  @override
  void dispose() {
    _emailController.dispose();
    super.dispose();
  }

  Future<void> _handleForgotPassword() async {
    if (_formKey.currentState!.validate()) {
      setState(() {
        _isLoading = true;
      });

      try {
        final apiClient = ref.read(apiClientProvider);
        final response = await apiClient.post(
          '/auth/forgot-password',
          data: {
            'email': _emailController.text.trim(),
          },
        );

        if (response['success'] == true && mounted) {
          // Navigate to OTP verification screen
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => VerifyOtpScreen(
                email: _emailController.text.trim(),
                purpose: 'forgot-password',
              ),
            ),
          );
        } else if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                response['message'] ?? 'Failed to send reset link',
              ),
              backgroundColor: AppTheme.errorColor,
              duration: const Duration(seconds: 3),
            ),
          );
        }
      } catch (e) {
        if (mounted) {
          final errorMessage = e is String 
              ? e 
              : 'Network error. Please check your connection.';
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(errorMessage),
              backgroundColor: AppTheme.errorColor,
              duration: const Duration(seconds: 3),
            ),
          );
        }
      } finally {
        if (mounted) {
          setState(() {
            _isLoading = false;
          });
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Use a smaller fixed height for orange section to make white section taller and move up
    final topSectionHeight = 180.0; // Fixed height to bring white section much closer to "Forgot Password"

    // Make status bar transparent and icons light for the orange background
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light, // White icons on orange background
      ),
    );

    return Scaffold(
      backgroundColor: AppTheme.primaryColor, // Orange background for the whole screen
      body: Stack(
        children: [
          // Top Orange Section
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: topSectionHeight,
            child: SafeArea(
              bottom: false,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 20),
                child: Stack(
                  children: [
                    // Back Arrow Icon at top-left
                    Positioned(
                      top: 0,
                      left: 0,
                      child: IconButton(
                        icon: const Icon(Icons.arrow_back),
                        color: Colors.white,
                        onPressed: () {
                          Navigator.of(context).pop();
                        },
                        padding: const EdgeInsets.all(16),
                      ),
                    ),
                    // Centered content
                    Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Image.asset(
                            AppConstants.logoIconWhiteBlue, // Using the app icon as logo
                            height: 60, // Reduced logo size
                            fit: BoxFit.contain,
                            errorBuilder: (context, error, stackTrace) {
                              // Fallback to logo if icon not found
                              return Image.asset(
                                AppConstants.logoLight,
                                height: 60, // Reduced logo size
                                fit: BoxFit.contain,
                              );
                            },
                          ),
                          const SizedBox(height: 12), // Reduced spacing
                          Text(
                            'Forgot Password',
                            style: AppTheme.heading2.copyWith(color: Colors.white), // Smaller heading
                            textAlign: TextAlign.center,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          // Bottom White Card Section
          Positioned(
            top: topSectionHeight - 24, // Overlap slightly with rounded corners
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.only(
                  topLeft: Radius.circular(24),
                  topRight: Radius.circular(24),
                ),
              ),
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(24.0, 40.0, 24.0, 24.0),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        'Enter your email address and we\'ll send you an OTP to verify  your email',
                        style: AppTheme.bodyMedium.copyWith(color: AppTheme.textSecondary),
                        textAlign: TextAlign.center,
                      ),
                      const SizedBox(height: 32),
                      // Email Field
                      AuthTextField(
                        controller: _emailController,
                        label: 'Email',
                        hint: 'Enter email',
                        keyboardType: TextInputType.emailAddress,
                        suffixIcon: Icon(
                          Icons.email_outlined,
                          color: AppTheme.textSecondary, // Lighter grey color
                        ), // Icon on right
                        validator: (value) {
                          if (value == null || value.isEmpty) {
                            return 'Email is required';
                          }
                          if (!value.contains('@')) {
                            return 'Please enter a valid email';
                          }
                          return null;
                        },
                      ),
                      const SizedBox(height: 32),
                      // Proceed Button
                      AppPrimaryButton(
                        text: 'Proceed',
                        onPressed: _isLoading ? null : _handleForgotPassword,
                        isLoading: _isLoading,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

