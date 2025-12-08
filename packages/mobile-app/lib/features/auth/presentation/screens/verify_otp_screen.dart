import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:mobile_app/features/auth/presentation/widgets/otp_input_field.dart';
import 'package:mobile_app/shared/widgets/widgets.dart';
import 'package:mobile_app/core/providers/api_client_provider.dart';
import 'package:mobile_app/features/auth/presentation/screens/create_new_password_screen.dart';
import 'package:mobile_app/features/auth/presentation/screens/login_screen.dart';
import 'package:dio/dio.dart';
import 'dart:async';

class VerifyOtpScreen extends ConsumerStatefulWidget {
  final String email;
  final String? purpose; // 'forgot-password' or 'verify-email'

  const VerifyOtpScreen({
    super.key,
    required this.email,
    this.purpose = 'verify-email',
  });

  @override
  ConsumerState<VerifyOtpScreen> createState() => _VerifyOtpScreenState();
}

class _VerifyOtpScreenState extends ConsumerState<VerifyOtpScreen> {
  final List<TextEditingController> _controllers = List.generate(
    6,
    (_) => TextEditingController(),
  );
  final List<FocusNode> _focusNodes = List.generate(
    6,
    (_) => FocusNode(),
  );
  int _remainingSeconds = 30;
  int _cooldownSeconds = 0; // Cooldown period before allowing resend
  Timer? _timer;
  Timer? _cooldownTimer;
  bool _isLoading = false;
  bool _canResend = false;

  @override
  void initState() {
    super.initState();
    _startTimer();
    // Auto-focus first field
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _focusNodes[0].requestFocus();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _cooldownTimer?.cancel();
    for (var controller in _controllers) {
      controller.dispose();
    }
    for (var node in _focusNodes) {
      node.dispose();
    }
    super.dispose();
  }

  void _startTimer() {
    _remainingSeconds = 30;
    _canResend = false;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_remainingSeconds > 0) {
        setState(() {
          _remainingSeconds--;
        });
      } else {
        setState(() {
          _canResend = true;
        });
        timer.cancel();
      }
    });
  }

  void _startCooldown(int seconds) {
    _cooldownSeconds = seconds;
    _canResend = false;
    _cooldownTimer?.cancel();
    _cooldownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_cooldownSeconds > 0) {
        setState(() {
          _cooldownSeconds--;
        });
      } else {
        setState(() {
          _canResend = true;
        });
        timer.cancel();
      }
    });
  }

  void _onOtpChanged(int index) {
    final value = _controllers[index].text;
    if (value.isNotEmpty && index < 5) {
      // Move to next field
      _focusNodes[index + 1].requestFocus();
    } else if (value.isEmpty && index > 0) {
      // Move to previous field
      _focusNodes[index - 1].requestFocus();
    }

    // Auto-verify when all fields are filled
    if (_controllers.every((controller) => controller.text.isNotEmpty)) {
      _verifyOtp();
    }
  }

  Future<void> _verifyOtp() async {
    final otp = _controllers.map((controller) => controller.text).join();
    if (otp.length != 6) return;

    setState(() {
      _isLoading = true;
    });

    try {
      final apiClient = ref.read(apiClientProvider);
      final response = await apiClient.post(
        '/auth/verify-otp',
        data: {
          'email': widget.email,
          'otp': otp,
          'purpose': widget.purpose,
        },
      );

      if (response['success'] == true && mounted) {
        // Navigate based on purpose
        if (widget.purpose == 'forgot-password') {
          // Navigate to create new password screen with verified OTP
          final otp = _controllers.map((controller) => controller.text).join();
          Navigator.of(context).pushReplacement(
            MaterialPageRoute(
              builder: (_) => CreateNewPasswordScreen(
                email: widget.email,
                otp: otp,
              ),
            ),
          );
        } else {
          // Show success bottom sheet after email verification
          SuccessBottomSheet.show(
            context: context,
            title: 'Email Verified!',
            message: 'Your email has been verified successfully. You can now proceed to login.',
            buttonText: 'Proceed to Login',
            icon: Icons.check_circle,
            iconColor: AppTheme.successColor,
            onButtonPressed: () {
              // Navigate to login screen
              Navigator.of(context).pushAndRemoveUntil(
                MaterialPageRoute(
                  builder: (_) => const LoginScreen(),
                ),
                (route) => false, // Remove all previous routes
              );
            },
          );
        }
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              response['message'] ?? 'Invalid OTP. Please try again.',
            ),
            backgroundColor: AppTheme.errorColor,
            duration: const Duration(seconds: 3),
          ),
        );
        // Clear all fields
        for (var controller in _controllers) {
          controller.clear();
        }
        _focusNodes[0].requestFocus();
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

  Future<void> _resendOtp() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final apiClient = ref.read(apiClientProvider);
      // Always use resend-otp endpoint for consistency
      final response = await apiClient.post(
        '/auth/resend-otp',
        data: {
          'email': widget.email,
          'purpose': widget.purpose,
        },
      );

      if (response['success'] == true && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              response['message'] ?? 'OTP sent successfully',
            ),
            backgroundColor: AppTheme.successColor,
            duration: const Duration(seconds: 2),
          ),
        );
        // Clear fields and restart timer
        for (var controller in _controllers) {
          controller.clear();
        }
        _focusNodes[0].requestFocus();
        _startTimer();
        // Start 60 second cooldown after successful resend
        _startCooldown(60);
      } else if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              response['message'] ?? 'Failed to resend OTP',
            ),
            backgroundColor: AppTheme.errorColor,
            duration: const Duration(seconds: 3),
          ),
        );
      }
    } on DioException catch (e) {
      if (mounted) {
        // Handle cooldown error (429)
        if (e.response?.statusCode == 429) {
          final data = e.response?.data;
          if (data is Map<String, dynamic> && data['cooldownRemaining'] != null) {
            final cooldown = data['cooldownRemaining'] as int;
            _startCooldown(cooldown);
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  data['message'] ?? 'Please wait before requesting a new OTP',
                ),
                backgroundColor: AppTheme.errorColor,
                duration: const Duration(seconds: 3),
              ),
            );
          } else {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text(
                  e.response?.data['message'] ?? 'Please wait before requesting a new OTP',
                ),
                backgroundColor: AppTheme.errorColor,
                duration: const Duration(seconds: 3),
              ),
            );
          }
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text(
                e.response?.data['message'] ?? 'Network error. Please check your connection.',
              ),
              backgroundColor: AppTheme.errorColor,
              duration: const Duration(seconds: 3),
            ),
          );
        }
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

  String _formatTime(int seconds) {
    final minutes = seconds ~/ 60;
    final secs = seconds % 60;
    return '${minutes.toString().padLeft(2, '0')}:${secs.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    // Use a smaller fixed height for orange section to make white section taller and move up
    final topSectionHeight = 180.0; // Fixed height to bring white section much closer to "Verify Email"

    // Make status bar transparent and icons light for the orange background
    SystemChrome.setSystemUIOverlayStyle(
      const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.light,
      ),
    );

    return Scaffold(
      backgroundColor: AppTheme.primaryColor,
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
                            AppConstants.logoIconWhiteBlue,
                            height: 60, // Reduced logo size
                            fit: BoxFit.contain,
                            errorBuilder: (context, error, stackTrace) {
                              return Image.asset(
                                AppConstants.logoLight,
                                height: 60, // Reduced logo size
                                fit: BoxFit.contain,
                              );
                            },
                          ),
                          const SizedBox(height: 12), // Reduced spacing
                          Text(
                            'Verify Email',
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
            top: topSectionHeight - 24,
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
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Instruction Text
                    Text(
                      'Enter the six digits PIN sent to your registered email',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 40),
                    // OTP Input Fields
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                      children: List.generate(
                        6,
                        (index) => OtpInputField(
                          controller: _controllers[index],
                          focusNode: _focusNodes[index],
                          isFocused: _focusNodes[index].hasFocus,
                          onChanged: () => _onOtpChanged(index),
                          onTap: () {
                            _focusNodes[index].requestFocus();
                          },
                        ),
                      ),
                    ),
                    const SizedBox(height: 32),
                    // Timer
                    RichText(
                      textAlign: TextAlign.center,
                      text: TextSpan(
                        text: 'OTP expires in ',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                        children: [
                          TextSpan(
                            text: _formatTime(_remainingSeconds),
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.primaryColor,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          TextSpan(
                            text: ' minutes',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                    // Resend OTP Button or Cooldown Message
                    if (_cooldownSeconds > 0)
                      Text(
                        'Please wait ${_cooldownSeconds}s before requesting a new OTP',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                        textAlign: TextAlign.center,
                      )
                    else if (_canResend)
                      TextButton(
                        onPressed: _isLoading ? null : _resendOtp,
                        child: Text(
                          'Request new OTP',
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.primaryColor,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    const SizedBox(height: 32),
                    // Verify Button (optional, auto-verifies when all fields filled)
                    AppPrimaryButton(
                      text: 'Verify',
                      onPressed: _isLoading || !_controllers.every((c) => c.text.isNotEmpty)
                          ? null
                          : _verifyOtp,
                      isLoading: _isLoading,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

