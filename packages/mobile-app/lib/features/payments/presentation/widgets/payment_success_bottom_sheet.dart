import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

class PaymentSuccessBottomSheet extends StatelessWidget {
  final VoidCallback? onMyTickets;
  final VoidCallback? onJoinEventGroup;
  final VoidCallback? onRetry;
  final int passpointsAwarded;
  final String? eventName;
  final bool isSuccess;

  PaymentSuccessBottomSheet({
    super.key,
    this.onMyTickets,
    this.onJoinEventGroup,
    this.onRetry,
    this.passpointsAwarded = 10,
    this.eventName,
    this.isSuccess = true,
  });

  static void show({
    required BuildContext context,
    VoidCallback? onMyTickets,
    VoidCallback? onJoinEventGroup,
    VoidCallback? onRetry,
    int passpointsAwarded = 10,
    String? eventName,
    bool isSuccess = true,
  }) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      isDismissible: false,
      enableDrag: false,
      builder: (context) => PaymentSuccessBottomSheet(
        onMyTickets: onMyTickets,
        onJoinEventGroup: onJoinEventGroup,
        onRetry: onRetry,
        passpointsAwarded: passpointsAwarded,
        eventName: eventName,
        isSuccess: isSuccess,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(32),
          topRight: Radius.circular(32),
        ),
      ),
      child: Padding(
        padding: EdgeInsets.only(
          left: 24,
          right: 24,
          top: 32,
          bottom: 24 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            // Handle bar
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: AppTheme.borderColor,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 32),

            // Success/Failure Icon
            Container(
              width: 80,
              height: 80,
              decoration: BoxDecoration(
                color: isSuccess 
                    ? AppTheme.successColor.withOpacity(0.1)
                    : AppTheme.errorColor.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                isSuccess ? Icons.check_circle : Icons.error_outline,
                color: isSuccess ? AppTheme.successColor : AppTheme.errorColor,
                size: 48,
              ),
            ),
            const SizedBox(height: 24),

            // Title
            Text(
              isSuccess ? 'Ticket Booked Successfully' : 'Payment Verification Failed',
              style: AppTheme.heading2.copyWith(
                fontWeight: FontWeight.bold,
                color: AppTheme.textPrimary,
              ),
              textAlign: TextAlign.center,
            ),

            // Event Name (if provided) - appears immediately after title
            if (eventName != null && eventName!.isNotEmpty) ...[
              const SizedBox(height: 12),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text(
                  eventName!,
                  style: AppTheme.heading3.copyWith(
                    fontWeight: FontWeight.w600,
                    color: AppTheme.accentColor,
                  ),
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
            const SizedBox(height: 16),

            // Main Message
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Text(
                isSuccess
                    ? 'Your Ticket Has Been Successfully Booked. We\'ve Also Sent A Copy To Your Email Address'
                    : 'We couldn\'t verify your payment. Please try again or contact support if the issue persists.',
                style: AppTheme.bodyLarge.copyWith(
                  color: AppTheme.textPrimary,
                  height: 1.5,
                ),
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: 24),

            // Passpoints Award Card (only show on success)
            if (isSuccess && passpointsAwarded > 0) ...[
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                decoration: BoxDecoration(
                  color: AppTheme.primaryColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: AppTheme.primaryColor.withOpacity(0.2),
                    width: 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.stars,
                      color: AppTheme.primaryColor,
                      size: 24,
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'You earned $passpointsAwarded PassPoints!',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
            ],

            // Support Information (only show on success)
            if (isSuccess) ...[
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: RichText(
                  textAlign: TextAlign.center,
                  text: TextSpan(
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textSecondary,
                      height: 1.5,
                    ),
                    children: [
                      const TextSpan(
                        text: 'If You Do Not Receive Your Ticket From Us, Please Email Us At ',
                      ),
                      TextSpan(
                        text: 'support@passpro.ng',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.primaryColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 32),

              // Event Group Message
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.accentColor.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: AppTheme.accentColor.withOpacity(0.2),
                    width: 1,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.group,
                      color: AppTheme.accentColor,
                      size: 24,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Want to see who\'s attending around you? Join the event group.',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 24),

              // Primary Button - My Tickets
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: onMyTickets ?? () {
                    Navigator.pop(context);
                  },
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    backgroundColor: AppTheme.primaryColor,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    elevation: 0,
                  ),
                  child: Text(
                    'My Tickets',
                    style: AppTheme.buttonText.copyWith(
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),

              // Secondary Button - Join Event Group
              SizedBox(
                width: double.infinity,
                child: OutlinedButton(
                  onPressed: onJoinEventGroup ?? () {
                    Navigator.pop(context);
                  },
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    side: BorderSide(
                      color: AppTheme.accentColor,
                      width: 1.5,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: Text(
                    'Join Event Group',
                    style: AppTheme.buttonText.copyWith(
                      color: AppTheme.accentColor,
                    ),
                  ),
                ),
              ),
            ],

            // Failure state - Retry button
            if (!isSuccess) ...[
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: onRetry ?? () {
                    Navigator.pop(context);
                  },
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    backgroundColor: AppTheme.primaryColor,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    elevation: 0,
                  ),
                  child: Text(
                    'Retry Payment',
                    style: AppTheme.buttonText.copyWith(
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: TextButton(
                  onPressed: () {
                    Navigator.pop(context);
                  },
                  child: Text(
                    'Cancel',
                    style: AppTheme.buttonText.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ),
              ),
            ],
            const SizedBox(height: 16),
          ],
        ),
      ),
    );
  }
}
