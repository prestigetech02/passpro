import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/create_event_provider.dart';
import 'package:mobile_app/core/services/promotion_plan_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/features/events/presentation/screens/create_event/widgets/promotion_payment_bottom_sheet.dart';
import 'package:mobile_app/features/payments/presentation/screens/payment_webview_screen.dart';

class Step3ReviewScreen extends ConsumerStatefulWidget {
  const Step3ReviewScreen({super.key});

  @override
  ConsumerState<Step3ReviewScreen> createState() => _Step3ReviewScreenState();
}

class _Step3ReviewScreenState extends ConsumerState<Step3ReviewScreen> {
  bool _isPublishing = false;
  bool _isSavingDraft = false;
  final PromotionPlanService _promotionPlanService = PromotionPlanService();

  @override
  Widget build(BuildContext context) {
    final eventState = ref.watch(createEventProvider);
    
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header
          Text(
            'Review & Publish',
            style: AppTheme.heading2.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Review your event details before publishing',
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
          const SizedBox(height: 32),

          // Event Preview Card
          _buildEventPreviewCard(eventState),
          const SizedBox(height: 24),

          // Tickets Summary
          if (eventState.tickets.isNotEmpty) ...[
            _buildTicketsSummary(eventState.tickets),
            const SizedBox(height: 24),
          ],

          // Action Buttons
          _buildActionButtons(),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  Widget _buildEventPreviewCard(CreateEventState eventState) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.borderColor, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Cover Image
          if (eventState.coverPhoto != null)
            ClipRRect(
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(16),
              ),
              child: Image.file(
                eventState.coverPhoto!,
                height: 200,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
            )
          else
            Container(
              height: 200,
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.grey[200],
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(16),
                  topRight: Radius.circular(16),
                ),
              ),
              child: const Center(
                child: Icon(Icons.image, size: 48, color: Colors.grey),
              ),
            ),
          
          // Event Details
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Event Name
                Text(
                  eventState.eventName.isNotEmpty
                      ? eventState.eventName
                      : 'Event Name',
                  style: AppTheme.heading3.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 12),

                // Event Description
                if (eventState.eventDescription.isNotEmpty)
                  Text(
                    eventState.eventDescription,
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                const SizedBox(height: 16),

                // Date & Time
                if (eventState.startDate != null) ...[
                  _buildInfoRow(
                    icon: Icons.calendar_today,
                    label: 'Start Date & Time',
                    value: _formatDateTime(eventState.startDate!, eventState.startTime),
                  ),
                  const SizedBox(height: 12),
                ],
                
                if (eventState.endDate != null) ...[
                  _buildInfoRow(
                    icon: Icons.event,
                    label: 'End Date & Time',
                    value: _formatDateTime(eventState.endDate!, eventState.endTime),
                  ),
                  const SizedBox(height: 12),
                ],

                // Location
                if (eventState.eventLocation.isNotEmpty) ...[
                  _buildInfoRow(
                    icon: Icons.location_on,
                    label: 'Location',
                    value: eventState.eventLocation,
                  ),
                  const SizedBox(height: 12),
                ],

                // Event Type
                _buildInfoRow(
                  icon: eventState.eventType == 'virtual' 
                      ? Icons.video_call 
                      : Icons.location_on,
                  label: 'Event Type',
                  value: eventState.eventType == 'virtual' ? 'Virtual' : 'Physical',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoRow({
    required IconData icon,
    required String label,
    required String value,
  }) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 20, color: AppTheme.textSecondary),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTheme.bodySmall.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                value,
                style: AppTheme.bodyMedium.copyWith(
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildTicketsSummary(List<TicketData> tickets) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.borderColor, width: 1),
      ),
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Tickets (${tickets.length})',
            style: AppTheme.heading3.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          ...tickets.asMap().entries.map((entry) {
            final index = entry.key;
            final ticket = entry.value;
            return Padding(
              padding: EdgeInsets.only(bottom: index < tickets.length - 1 ? 16 : 0),
              child: _buildTicketSummaryItem(ticket),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildTicketSummaryItem(TicketData ticket) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.backgroundColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderColor, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Text(
                  ticket.ticketName,
                  style: AppTheme.bodyLarge.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: ticket.isFree 
                      ? AppTheme.primaryColor.withOpacity(0.1)
                      : Colors.orange.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  ticket.isFree ? 'FREE' : 'N${ticket.price.toStringAsFixed(0)}',
                  style: AppTheme.bodySmall.copyWith(
                    fontWeight: FontWeight.w600,
                    color: ticket.isFree 
                        ? AppTheme.primaryColor
                        : Colors.orange,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          if (ticket.ticketDescription.isNotEmpty)
            Text(
              ticket.ticketDescription,
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _buildTicketChip(
                ticket.isGroupTicket ? 'Group' : 'Single',
                Icons.people,
              ),
              _buildTicketChip(
                ticket.ticketStock == 'unlimited' 
                    ? 'Unlimited' 
                    : '${ticket.quantity} available',
                Icons.inventory,
              ),
              if (ticket.purchaseLimit > 0)
                _buildTicketChip(
                  'Max ${ticket.purchaseLimit} per person',
                  Icons.shopping_cart,
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTicketChip(String label, IconData icon) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.grey[100],
        borderRadius: BorderRadius.circular(8),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: AppTheme.textSecondary),
          const SizedBox(width: 4),
          Text(
            label,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActionButtons() {
    final eventState = ref.watch(createEventProvider);
    
    return Column(
      children: [
        // Save as Draft Button
        SizedBox(
          width: double.infinity,
          child: OutlinedButton(
            onPressed: (_isPublishing || _isSavingDraft) 
                ? null 
                : () => _handleSaveDraft(),
            style: OutlinedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              side: BorderSide(color: AppTheme.borderColor, width: 1),
            ),
            child: _isSavingDraft
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.save, size: 20, color: AppTheme.primaryColor),
                      const SizedBox(width: 8),
                      Text(
                        'Save as Draft',
                        style: AppTheme.bodyMedium.copyWith(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: AppTheme.primaryColor,
                        ),
                      ),
                    ],
                  ),
          ),
        ),
        const SizedBox(height: 12),
        
        // Publish Button
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: (_isPublishing || _isSavingDraft || !_canPublish(eventState)) 
                ? null 
                : () => _handlePublish(),
            style: ElevatedButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
              backgroundColor: AppTheme.primaryColor,
              disabledBackgroundColor: Colors.grey[300],
            ),
            child: _isPublishing
                ? const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                    ),
                  )
                : Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.publish, size: 20, color: Colors.white),
                      const SizedBox(width: 8),
                      Text(
                        'Publish Event',
                        style: AppTheme.bodyMedium.copyWith(
                          fontSize: 14,
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
          ),
        ),
      ],
    );
  }

  bool _canPublish(CreateEventState eventState) {
    // Basic validation - check if required fields are filled
    return eventState.eventName.isNotEmpty &&
           eventState.eventDescription.isNotEmpty &&
           eventState.eventLocation.isNotEmpty &&
           eventState.startDate != null &&
           eventState.endDate != null &&
           eventState.tickets.isNotEmpty;
  }

  String _formatDateTime(DateTime date, TimeOfDay? time) {
    final dateFormat = DateFormat('MMM dd, yyyy');
    final dateStr = dateFormat.format(date);
    
    if (time != null) {
      final timeFormat = DateFormat('hh:mm a');
      final dateTime = DateTime(
        date.year,
        date.month,
        date.day,
        time.hour,
        time.minute,
      );
      final timeStr = timeFormat.format(dateTime);
      return '$dateStr at $timeStr';
    }
    
    return dateStr;
  }

  Future<void> _handleSaveDraft() async {
    setState(() {
      _isSavingDraft = true;
    });

    try {
      await ref.read(createEventProvider.notifier).saveAsDraft();
      
      if (mounted) {
        Navigator.of(context).pop(); // Close wizard
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Event saved as draft successfully'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to save draft: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isSavingDraft = false;
        });
      }
    }
  }

  Future<void> _handlePublish() async {
    setState(() {
      _isPublishing = true;
    });

    try {
      final eventId = await ref.read(createEventProvider.notifier).publishEvent();
      final eventState = ref.read(createEventProvider);
      
      // Check if promotion plan is selected
      if (eventState.promotionPlan != null && mounted) {
        // Get promotion plan details
        try {
          final plan = await _promotionPlanService.getPromotionPlanById(eventState.promotionPlan!);
          final planAmount = (plan['amount'] as num?)?.toDouble() ?? 0.0;
          final planName = plan['name'] as String? ?? 'Promotion';

          // Show payment selection
          String? selectedPaymentMethod;
          await showModalBottomSheet(
            context: context,
            isScrollControlled: true,
            backgroundColor: Colors.transparent,
            builder: (context) => PromotionPaymentBottomSheet(
              planAmount: planAmount,
              planName: planName,
              onPaymentSelected: (method) {
                selectedPaymentMethod = method;
                Navigator.pop(context);
              },
            ),
          );
          
          final paymentMethod = selectedPaymentMethod;

          if (paymentMethod != null && mounted) {
            await _activatePromotion(eventId, eventState.promotionPlan!, paymentMethod, planAmount);
          } else if (mounted) {
            // User cancelled payment, but event is already published
            Navigator.of(context).pop();
            MinimalToast.show(
              context,
              message: 'Event published successfully. You can activate promotion later.',
              backgroundColor: Colors.blue,
            );
            return;
          }
        } catch (e) {
          // Failed to get plan details, continue anyway
          print('Error getting promotion plan: $e');
        }
      }
      
      if (mounted) {
        Navigator.of(context).pop(); // Close wizard
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Event published successfully!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to publish event: ${e.toString()}'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() {
          _isPublishing = false;
        });
      }
    }
  }

  Future<void> _activatePromotion(
    String eventId,
    String promotionPlanId,
    String paymentMethod,
    double amount,
  ) async {
    try {
      final result = await _promotionPlanService.activatePromotionPlan(
        eventId: eventId,
        promotionPlanId: promotionPlanId,
        paymentMethod: paymentMethod,
      );

      if (paymentMethod == 'wallet') {
        // Wallet payment - instant success
        if (mounted) {
          MinimalToast.showSuccess(
            context,
            message: 'Promotion activated successfully!',
          );
        }
      } else {
        // Gateway payment - redirect to payment URL
        final authorizationUrl = result['authorizationUrl'] as String?;
        if (authorizationUrl != null && mounted) {
          final paymentResult = await Navigator.push<bool>(
            context,
            MaterialPageRoute(
              builder: (context) => PaymentWebViewScreen(
                paymentUrl: authorizationUrl,
              ),
            ),
          );

          if (paymentResult == true && mounted) {
            MinimalToast.showSuccess(
              context,
              message: 'Promotion activated successfully!',
            );
          }
        }
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to activate promotion: ${e.toString()}',
        );
      }
    }
  }
}
