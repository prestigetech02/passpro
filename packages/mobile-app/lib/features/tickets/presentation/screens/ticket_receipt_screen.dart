import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/features/tickets/presentation/screens/my_tickets_screen.dart';
import 'package:mobile_app/core/services/points_service.dart';
import 'package:mobile_app/core/providers/points_provider.dart';
import 'package:intl/intl.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:confetti/confetti.dart';
import 'dart:math';
import 'package:mobile_app/shared/widgets/event_image.dart';

class TicketReceiptScreen extends ConsumerStatefulWidget {
  final String transactionReference;
  final String eventId;
  final String eventTitle;
  final String? eventImage;
  final Map<String, dynamic>? bookingData;

  const TicketReceiptScreen({
    super.key,
    required this.transactionReference,
    required this.eventId,
    required this.eventTitle,
    this.eventImage,
    this.bookingData,
  });

  @override
  ConsumerState<TicketReceiptScreen> createState() => _TicketReceiptScreenState();
}

class _TicketReceiptScreenState extends ConsumerState<TicketReceiptScreen> {
  List<Map<String, dynamic>>? _tickets;
  Map<String, dynamic>? _transactionData;
  late ConfettiController _confettiController;
  final PointsService _pointsService = PointsService();
  bool _pointsAwarded = false;
  bool _isAwardingPoints = false;

  @override
  void initState() {
    super.initState();
    _confettiController = ConfettiController(duration: const Duration(seconds: 3));
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadReceiptData();
      _awardPointsAndShowConfetti();
    });
  }

  @override
  void dispose() {
    _confettiController.dispose();
    super.dispose();
  }

  Future<void> _awardPointsAndShowConfetti() async {
    // Only award once per transaction
    if (_pointsAwarded || _isAwardingPoints) return;

    setState(() {
      _isAwardingPoints = true;
    });

    try {
      final result = await _pointsService.awardBookingSuccessPoints(
        transactionReference: widget.transactionReference,
      );

      final alreadyAwarded = result['alreadyAwarded'] as bool? ?? false;
      final pointsAwarded = result['pointsAwarded'] as int? ?? 50;

      if (!alreadyAwarded && pointsAwarded > 0) {
        // Refresh points balance
        ref.read(pointsProvider.notifier).refreshPoints();

        // Show confetti
        _confettiController.play();

        // Show success message
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('🎉 You earned $pointsAwarded PassPoints!'),
              backgroundColor: AppTheme.successColor,
              duration: const Duration(seconds: 3),
            ),
          );
        }
      }

      setState(() {
        _pointsAwarded = true;
        _isAwardingPoints = false;
      });
    } catch (e) {
      print('⚠️ Error awarding points: $e');
      // Don't show error to user - points award is not critical
      setState(() {
        _isAwardingPoints = false;
      });
    }
  }

  Future<void> _loadReceiptData() async {
    try {
      setState(() {
        // Extract ticket data from booking data if available
        if (widget.bookingData != null) {
          _tickets = (widget.bookingData!['tickets'] as List?)
              ?.cast<Map<String, dynamic>>();
          _transactionData = widget.bookingData;
        }
      });
    } catch (e) {
      print('❌ Error loading receipt data: $e');
      print('❌ Error type: ${e.runtimeType}');
      print('❌ Stack trace: ${StackTrace.current}');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      body: Stack(
        children: [
          // Confetti overlay
          Align(
            alignment: Alignment.topCenter,
            child: ConfettiWidget(
              confettiController: _confettiController,
              blastDirection: pi / 2, // Downward
              maxBlastForce: 5,
              minBlastForce: 2,
              emissionFrequency: 0.05,
              numberOfParticles: 50,
              gravity: 0.1,
              colors: const [
                Colors.green,
                Colors.blue,
                Colors.pink,
                Colors.orange,
                Colors.purple,
                Colors.yellow,
              ],
            ),
          ),
          // Main content
          Column(
            children: [
              AppBar(
                backgroundColor: Colors.white,
                elevation: 0,
                leading: IconButton(
                  icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
                  onPressed: () => Navigator.pop(context),
                ),
                title: Text(
                  'Ticket Receipt',
                  style: AppTheme.heading3.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              // Content
              Expanded(
                child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  // Success Icon
                  Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      color: AppTheme.successColor.withOpacity(0.1),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      Icons.check_circle,
                      color: AppTheme.successColor,
                      size: 32,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Payment Successful!',
                    style: AppTheme.heading2.copyWith(
                      fontWeight: FontWeight.bold,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Your tickets have been booked successfully',
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 32),
                  
                  // Event Card
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      children: [
                        if (widget.eventImage != null && widget.eventImage!.isNotEmpty)
                          ClipRRect(
                            borderRadius: const BorderRadius.only(
                              topLeft: Radius.circular(16),
                              topRight: Radius.circular(16),
                            ),
                            child: EventImage(
                              imageUrl: widget.eventImage!,
                              aspectRatio: 16 / 9, // Banner aspect ratio
                              borderRadius: 0, // Border radius handled by ClipRRect
                              width: double.infinity,
                              height: 200,
                            ),
                          ),
                        Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.eventTitle,
                                style: AppTheme.heading2.copyWith(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 18,
                                ),
                              ),
                              if (_transactionData != null) ...[
                                const SizedBox(height: 16),
                                _buildInfoRow(
                                  'Transaction ID',
                                  widget.transactionReference,
                                  Icons.receipt_long,
                                  showCopy: true,
                                ),
                                const SizedBox(height: 12),
                                if (_transactionData!['total_amount'] != null)
                                  _buildInfoRow(
                                    'Total Amount',
                                    '₦${_formatAmount(_transactionData!['total_amount'])}',
                                    Icons.currency_exchange,
                                  ),
                                if (_transactionData!['created_at'] != null) ...[
                                  const SizedBox(height: 12),
                                  _buildInfoRow(
                                    'Purchase Date',
                                    _formatDateTime(_transactionData!['created_at'] as String),
                                    Icons.calendar_today,
                                  ),
                                ],
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  
                  // Ticket Summary Section
                  if (_tickets != null && _tickets!.isNotEmpty) ...[
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Ticket Summary',
                            style: AppTheme.heading3.copyWith(
                              fontWeight: FontWeight.bold,
                              fontSize: 18,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                            'View individual tickets with QR codes in "My Tickets"',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                            textAlign: TextAlign.center,
                          ),
                          const SizedBox(height: 16),
                          Divider(
                            height: 1,
                            thickness: 0.5,
                            color: Colors.grey[300],
                          ),
                          const SizedBox(height: 16),
                          ..._tickets!.map((ticket) {
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        ticket['ticket_type'] as String? ?? 'General Admission',
                                        style: AppTheme.bodyLarge.copyWith(
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        'Quantity: ${ticket['quantity'] ?? 1}',
                                        style: AppTheme.bodySmall.copyWith(
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                  Text(
                                    '₦${_formatAmount(ticket['total_amount'])}',
                                    style: AppTheme.bodyLarge.copyWith(
                                      fontWeight: FontWeight.w600,
                                      color: AppTheme.primaryColor,
                                    ),
                                  ),
                                ],
                              ),
                            );
                          }),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                  ],
                  
                  // Action Buttons
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(context).pushNamedAndRemoveUntil(
                          '/home',
                          (route) => false,
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.primaryColor,
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        'Done',
                        style: AppTheme.bodyLarge.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: () {
                        // Navigate to My Tickets screen
                        Navigator.of(context).pushReplacement(
                          MaterialPageRoute(
                            builder: (context) => const MyTicketsScreen(),
                          ),
                        );
                      },
                      style: OutlinedButton.styleFrom(
                        side: BorderSide(color: AppTheme.primaryColor),
                        padding: const EdgeInsets.symmetric(vertical: 16),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        'View My Tickets',
                        style: AppTheme.bodyLarge.copyWith(
                          color: AppTheme.primaryColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildInfoRow(String label, String value, IconData icon, {bool showCopy = false}) {
    return Row(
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
              Row(
                children: [
                  Expanded(
                    child: Text(
                      value,
                      style: AppTheme.bodyMedium.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                  if (showCopy)
                    GestureDetector(
                      onTap: () {
                        Clipboard.setData(ClipboardData(text: value));
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: const Text('Transaction ID copied to clipboard'),
                            backgroundColor: AppTheme.primaryColor,
                            duration: const Duration(seconds: 2),
                          ),
                        );
                      },
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          color: AppTheme.primaryColor.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(4),
                        ),
                        child: Icon(
                          Icons.copy,
                          size: 16,
                          color: AppTheme.primaryColor,
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }

  String _formatDateTime(String dateString) {
    try {
      final date = DateTime.parse(dateString);
      return DateFormat('MMM d, y • h:mm a').format(date);
    } catch (e) {
      return dateString;
    }
  }

  String _formatAmount(dynamic amount) {
    try {
      if (amount == null) return '0.00';
      
      double value;
      if (amount is num) {
        value = amount.toDouble();
      } else if (amount is String) {
        value = double.parse(amount);
      } else {
        return '0.00';
      }
      
      // Format with comma separators for thousands
      final formatter = NumberFormat('#,##0.00');
      return formatter.format(value);
    } catch (e) {
      print('⚠️ Error formatting amount: $e');
      return '0.00';
    }
  }
}

