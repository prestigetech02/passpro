import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:intl/intl.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:mobile_app/shared/widgets/app_text_field.dart';
import 'package:mobile_app/shared/widgets/app_button.dart';
import 'package:mobile_app/shared/widgets/event_image.dart';
import 'package:mobile_app/core/services/booking_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/shared/widgets/download_progress_dialog.dart';

class TicketOrderDetailsScreen extends StatefulWidget {
  final Map<String, dynamic> ticketOrder;

  const TicketOrderDetailsScreen({
    super.key,
    required this.ticketOrder,
  });

  @override
  State<TicketOrderDetailsScreen> createState() => _TicketOrderDetailsScreenState();
}

class _TicketOrderDetailsScreenState extends State<TicketOrderDetailsScreen> {
  final BookingService _bookingService = BookingService();
  bool _isSharing = false;

  Future<void> _downloadTicketPDF() async {
    final bookingId = widget.ticketOrder['id']?.toString();
    if (bookingId == null || bookingId.isEmpty) {
      MinimalToast.showError(context, message: 'Booking ID not found');
      return;
    }

    // Show progress dialog
    DownloadProgressDialogController.show(context);

    try {
      await _bookingService.downloadTicketPDF(
        bookingId,
        onProgress: (progress) {
          if (mounted) {
            DownloadProgressDialogController.update(progress);
          }
        },
      );
      
      if (mounted) {
        // Close progress dialog
        DownloadProgressDialogController.dismiss();
        MinimalToast.showSuccess(context, message: 'Ticket PDF downloaded successfully!');
      }
    } catch (e) {
      if (mounted) {
        // Close progress dialog
        DownloadProgressDialogController.dismiss();
        MinimalToast.showError(
          context,
          message: 'Failed to download ticket PDF: ${e.toString().replaceAll('Exception: ', '')}',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final dateFormat = DateFormat('MMMM dd, yyyy');
    final timeFormat = DateFormat('hh:mm a');
    
    // Safely parse event date - check multiple possible fields
    DateTime? eventDate;
    if (widget.ticketOrder['endDate'] != null) {
      if (widget.ticketOrder['endDate'] is DateTime) {
        eventDate = widget.ticketOrder['endDate'] as DateTime;
      } else {
        try {
          eventDate = DateTime.parse(widget.ticketOrder['endDate'].toString());
        } catch (e) {
          print('Error parsing endDate: $e');
        }
      }
    } else if (widget.ticketOrder['date'] != null) {
      if (widget.ticketOrder['date'] is DateTime) {
        eventDate = widget.ticketOrder['date'] as DateTime;
      } else {
        try {
          eventDate = DateTime.parse(widget.ticketOrder['date'].toString());
        } catch (e) {
          print('Error parsing date: $e');
        }
      }
    }
    
    // Use current date as fallback if no date found
    eventDate ??= DateTime.now();
    
    final ticketCount = (widget.ticketOrder['ticketCount'] as int?) ?? 1;
    final orderId = 'ORD-${widget.ticketOrder['id']}-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    
    // Parse purchase date safely
    DateTime purchaseDate;
    if (widget.ticketOrder['purchaseDate'] != null) {
      if (widget.ticketOrder['purchaseDate'] is DateTime) {
        purchaseDate = widget.ticketOrder['purchaseDate'] as DateTime;
      } else {
        try {
          purchaseDate = DateTime.parse(widget.ticketOrder['purchaseDate'].toString());
        } catch (e) {
          purchaseDate = eventDate.subtract(const Duration(days: 7)); // Fallback
        }
      }
    } else {
      purchaseDate = eventDate.subtract(const Duration(days: 7)); // Fallback
    }
    
    // Get price from ticket order data
    double ticketPrice = 0.0;
    double totalAmount = 0.0;
    
    // Try to get price from various possible fields
    if (widget.ticketOrder['price'] != null) {
      final priceValue = widget.ticketOrder['price'];
      if (priceValue is num) {
        ticketPrice = priceValue.toDouble();
      } else if (priceValue is String) {
        ticketPrice = double.tryParse(priceValue) ?? 0.0;
      }
    } else if (widget.ticketOrder['total_amount'] != null) {
      // If total_amount is available, calculate price per ticket
      final totalValue = widget.ticketOrder['total_amount'];
      double total = 0.0;
      if (totalValue is num) {
        total = totalValue.toDouble();
      } else if (totalValue is String) {
        total = double.tryParse(totalValue) ?? 0.0;
      }
      ticketPrice = ticketCount > 0 ? total / ticketCount : 0.0;
      totalAmount = total;
    } else if (widget.ticketOrder['amount'] != null) {
      final amountValue = widget.ticketOrder['amount'];
      if (amountValue is num) {
        totalAmount = amountValue.toDouble();
      } else if (amountValue is String) {
        totalAmount = double.tryParse(amountValue) ?? 0.0;
      }
      ticketPrice = ticketCount > 0 ? totalAmount / ticketCount : 0.0;
    }
    
    // If still no price found, set defaults
    if (ticketPrice == 0.0) {
      ticketPrice = 0.0;
      totalAmount = 0.0;
    } else if (totalAmount == 0.0) {
      totalAmount = ticketPrice * ticketCount;
    }
    
    // Format currency using NumberFormat
    final currencyFormat = NumberFormat('#,##0.00');

    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Ticket Details',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: Column(
        children: [
          // Content
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Event Image and Title Card
                  Container(
                    width: double.infinity,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      children: [
                        ClipRRect(
                          borderRadius: const BorderRadius.only(
                            topLeft: Radius.circular(16),
                            topRight: Radius.circular(16),
                          ),
                          child: EventImage(
                            imageUrl: (widget.ticketOrder['image'] as String?) ?? '',
                            aspectRatio: 1.0,
                            borderRadius: 0,
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.start,
                            children: [
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: AppTheme.successColor.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    widget.ticketOrder['status'] as String? ?? 'Attended',
                                    style: AppTheme.bodySmall.copyWith(
                                      color: AppTheme.successColor,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 12),
                              Align(
                                alignment: Alignment.centerLeft,
                                child: Text(
                                  widget.ticketOrder['title'] as String,
                                  style: AppTheme.heading2.copyWith(
                                    color: AppTheme.textPrimary,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 18,
                                  ),
                                  textAlign: TextAlign.left,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  // Order Information
                  Text(
                    'Order Information',
                    style: AppTheme.heading3.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  _buildInfoCard(
                    title: 'Order ID',
                    value: orderId,
                    icon: Icons.receipt_long_outlined,
                    valueFontSize: 14,
                  ),
                  const SizedBox(height: 12),
                  _buildInfoCard(
                    title: 'Purchase Date',
                    value: '${dateFormat.format(purchaseDate)} • ${timeFormat.format(purchaseDate)}',
                    icon: Icons.calendar_today_outlined,
                    valueFontSize: 14,
                  ),
                  const SizedBox(height: 12),
                  _buildInfoCard(
                    title: 'Event Date',
                    value: '${dateFormat.format(eventDate)} • ${timeFormat.format(eventDate)}',
                    icon: Icons.event_outlined,
                    valueFontSize: 14,
                  ),
                  const SizedBox(height: 24),
                  // Event Details
                  Text(
                    'Event Details',
                    style: AppTheme.heading3.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  _buildInfoCard(
                    title: 'Venue',
                    value: widget.ticketOrder['venue']?.toString() ?? 'Venue TBA',
                    icon: Icons.location_on_outlined,
                    valueFontSize: 14,
                  ),
                  const SizedBox(height: 12),
                  _buildInfoCard(
                    title: 'Location',
                    value: widget.ticketOrder['location']?.toString() ?? 'Location TBA',
                    icon: Icons.map_outlined,
                  ),
                  const SizedBox(height: 24),
                  // Ticket Information
                  Text(
                    'Ticket Information',
                    style: AppTheme.heading3.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(20),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: Column(
                      children: [
                        _buildTicketInfoRow(
                          label: 'Ticket Type',
                          value: 'General Admission',
                        ),
                        const SizedBox(height: 16),
                        _buildTicketInfoRow(
                          label: 'Quantity',
                          value: '$ticketCount ${ticketCount == 1 ? 'ticket' : 'tickets'}',
                        ),
                        const SizedBox(height: 16),
                        _buildTicketInfoRow(
                          label: 'Price per Ticket',
                          value: ticketPrice > 0 
                              ? '₦${currencyFormat.format(ticketPrice)}'
                              : 'N/A',
                        ),
                        const Divider(height: 24),
                        _buildTicketInfoRow(
                          label: 'Total Amount',
                          value: totalAmount > 0
                              ? '₦${currencyFormat.format(totalAmount)}'
                              : 'N/A',
                          isTotal: true,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  // Ticket Numbers/QR Codes Section
                  Text(
                    'Your Tickets',
                    style: AppTheme.heading3.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  const SizedBox(height: 16),
                  ...List.generate(ticketCount, (index) {
                    final ticketNumber = '${orderId}-T${index + 1}';
                    return Slidable(
                      key: Key('ticket_$index'),
                      endActionPane: ActionPane(
                        motion: const BehindMotion(),
                        extentRatio: 0.25,
                        children: [
                          SlidableAction(
                            onPressed: (_) {
                              _showShareBottomSheet(context, ticketNumber, widget.ticketOrder);
                            },
                            backgroundColor: AppTheme.primaryColor,
                            foregroundColor: Colors.white,
                            icon: Icons.share,
                            label: 'Share',
                            borderRadius: const BorderRadius.only(
                              topRight: Radius.circular(16),
                              bottomRight: Radius.circular(16),
                            ),
                          ),
                        ],
                      ),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: AppTheme.primaryColor.withOpacity(0.1),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Icon(
                                Icons.confirmation_number,
                                color: AppTheme.primaryColor,
                                size: 24,
                              ),
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Ticket ${index + 1}',
                                    style: AppTheme.bodyLarge.copyWith(
                                      color: AppTheme.textPrimary,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    ticketNumber,
                                    style: AppTheme.bodySmall.copyWith(
                                      color: AppTheme.textSecondary,
                                      fontFamily: 'monospace',
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            IconButton(
                              icon: Icon(
                                Icons.qr_code_2_outlined,
                                color: AppTheme.primaryColor,
                              ),
                              onPressed: () {
                                // Show QR code for this ticket
                              },
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 24),
                  // Action Buttons
                  AppPrimaryButton(
                    text: 'Download Tickets',
                    icon: Icons.download_outlined,
                    onPressed: _downloadTicketPDF,
                  ),
                  const SizedBox(height: 24),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildInfoCard({
    required String title,
    required String value,
    required IconData icon,
    double? valueFontSize,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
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
              icon,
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
                  title,
                  style: AppTheme.bodySmall.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  value,
                  style: AppTheme.bodyLarge.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.w600,
                    fontSize: valueFontSize ?? AppTheme.bodyLarge.fontSize,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildTicketInfoRow({
    required String label,
    required String value,
    bool isTotal = false,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
            fontSize: 14,
            fontWeight: isTotal ? FontWeight.w600 : FontWeight.normal,
          ),
        ),
        Text(
          value,
          style: AppTheme.bodyLarge.copyWith(
            color: AppTheme.textPrimary,
            fontSize: 15,
            fontWeight: isTotal ? FontWeight.bold : FontWeight.w600,
          ),
        ),
      ],
    );
  }

  void _showShareBottomSheet(BuildContext context, String ticketNumber, Map<String, dynamic> ticketOrder) {
    final formKey = GlobalKey<FormState>();
    final recipientNameController = TextEditingController();
    final emailController = TextEditingController();
    final repeatEmailController = TextEditingController();
    bool isLoading = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => StatefulBuilder(
        builder: (context, setState) => Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(context).viewInsets.bottom,
          ),
          child: Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.9,
            ),
            padding: const EdgeInsets.symmetric(
              horizontal: 24,
              vertical: 24,
            ),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.only(
                topLeft: Radius.circular(24),
                topRight: Radius.circular(24),
              ),
            ),
            child: Form(
              key: formKey,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                // Header
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'Share Ticket',
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.pop(context),
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                // Recipient Name
                AppTextField(
                  controller: recipientNameController,
                  label: "Recipient's Name",
                  hint: "Enter recipient's name",
                  isRequired: true,
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Please enter recipient\'s name';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),
                // Email
                AppTextField(
                  controller: emailController,
                  label: "Email",
                  hint: "Enter email address",
                  keyboardType: TextInputType.emailAddress,
                  isRequired: true,
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Please enter email address';
                    }
                    if (!value.contains('@') || !value.contains('.')) {
                      return 'Please enter a valid email address';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 16),
                // Repeat Email
                AppTextField(
                  controller: repeatEmailController,
                  label: "Repeat Email",
                  hint: "Confirm email address",
                  keyboardType: TextInputType.emailAddress,
                  isRequired: true,
                  validator: (value) {
                    if (value == null || value.isEmpty) {
                      return 'Please confirm email address';
                    }
                    if (value != emailController.text) {
                      return 'Emails do not match';
                    }
                    return null;
                  },
                ),
                const SizedBox(height: 24),
                // Send Button
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton(
                    onPressed: (isLoading || _isSharing)
                        ? null
                        : () async {
                            if (formKey.currentState!.validate()) {
                              setState(() {
                                isLoading = true;
                              });

                              // Call share API
                              setState(() {
                                _isSharing = true;
                              });

                              try {
                                final bookingId = ticketOrder['id']?.toString();
                                if (bookingId == null || bookingId.isEmpty) {
                                  throw Exception('Booking ID not found');
                                }

                                await _bookingService.shareTicket(
                                  bookingId: bookingId,
                                  recipientName: recipientNameController.text.trim(),
                                  recipientEmail: emailController.text.trim(),
                                );

                                if (context.mounted) {
                                  Navigator.pop(context);
                                  MinimalToast.showSuccess(
                                    context,
                                    message:
                                        'Ticket shared successfully with ${recipientNameController.text}',
                                  );
                                }
                              } catch (e) {
                                if (context.mounted) {
                                  MinimalToast.showError(
                                    context,
                                    message: 'Failed to share ticket: ${e.toString().replaceAll('Exception: ', '')}',
                                  );
                                }
                              } finally {
                                if (mounted) {
                                  setState(() {
                                    _isSharing = false;
                                    isLoading = false;
                                  });
                                }
                              }
                            }
                          },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.primaryColor,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: isLoading
                        ? const SizedBox(
                            height: 20,
                            width: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                            ),
                          )
                        : Text(
                            'Send',
                            style: AppTheme.buttonText,
                          ),
                  ),
                ),
                const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

