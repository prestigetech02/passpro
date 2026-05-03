import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/shared/widgets/app_text_field.dart';
import 'package:mobile_app/features/payments/presentation/screens/payment_webview_screen.dart';
import 'package:mobile_app/features/payments/presentation/widgets/payment_gateway_bottom_sheet.dart';
import 'package:mobile_app/core/services/booking_service.dart';
import 'package:mobile_app/core/providers/tickets_provider.dart';
import 'package:mobile_app/core/providers/points_provider.dart';
import 'package:mobile_app/core/providers/user_provider.dart';
import 'package:mobile_app/core/services/points_service.dart';
import 'package:mobile_app/features/tickets/presentation/screens/my_tickets_screen.dart';
import 'package:mobile_app/features/tickets/presentation/screens/ticket_receipt_screen.dart';
import 'package:mobile_app/features/community/presentation/screens/event_community_screen.dart';

// Helper function to validate UUID
bool _isValidUUID(String? value) {
  if (value == null || value.isEmpty) return false;
  final uuidRegex = RegExp(
    r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
    caseSensitive: false,
  );
  return uuidRegex.hasMatch(value);
}

class TicketSelectionScreen extends ConsumerStatefulWidget {
  final String eventId;
  final String eventTitle;

  const TicketSelectionScreen({
    super.key,
    required this.eventId,
    required this.eventTitle,
  });

  @override
  ConsumerState<TicketSelectionScreen> createState() => _TicketSelectionScreenState();
}

class _TicketSelectionScreenState extends ConsumerState<TicketSelectionScreen> {
  final PageController _pageController = PageController();
  int _currentStep = 0; // 0 = ticket selection, 1 = contact info
  bool _hasLoaded = false;
  // Store user-selected quantities (ticketId -> quantity)
  final Map<String, int> _selectedQuantities = {};
  
  // Points redemption state
  int? _pointsToUse = 0;
  double _pointsDiscount = 0.0;
  bool _isCalculatingDiscount = false;
  final PointsService _pointsService = PointsService();

  int _getTotalPrice(List<Map<String, dynamic>> tickets) {
    int total = 0;
    for (var ticket in tickets) {
      if (!(ticket['isSoldOut'] as bool) && (ticket['quantity'] as int) > 0) {
        final price = ticket['price'] as int;
        final fee = ticket['fee'] as int;
        final quantity = ticket['quantity'] as int;
        total += (price + fee) * quantity;
      }
    }
    return total;
  }

  List<Map<String, dynamic>> _getTicketSelections(List<Map<String, dynamic>> tickets) {
    // Only include tickets that are not sold out and have quantity > 0
    // Note: We allow tickets that are not on sale yet, they just won't be selectable
    return tickets
        .where((ticket) => !(ticket['isSoldOut'] as bool) && (ticket['quantity'] as int) > 0)
        .map((ticket) => <String, dynamic>{
          'ticket_id': ticket['id'],
          'quantity': ticket['quantity'],
        })
        .toList();
  }

  void _updateQuantity(String ticketId, int quantity) {
    setState(() {
      _selectedQuantities[ticketId] = quantity;
    });
  }

  String _formatPrice(int price) {
    return '₦${price.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }

  Future<void> _calculateBestDiscount(int totalAmount, int availablePoints) async {
    if (availablePoints < 50) return;

    try {
      // Get available discount options
      final discounts = await _pointsService.getAvailableDiscounts(
        totalAmount: totalAmount.toDouble(),
      );

      // Find the best available discount
      Map<String, dynamic>? bestDiscount;
      for (final discount in discounts) {
        if (discount['available'] == true) {
          if (bestDiscount == null ||
              (discount['discountPercentage'] as num) >
                  (bestDiscount['discountPercentage'] as num)) {
            bestDiscount = discount;
          }
        }
      }

      if (bestDiscount != null) {
        setState(() {
          _pointsToUse = bestDiscount!['pointsRequired'] as int;
          _pointsDiscount = (bestDiscount!['discountAmount'] as num).toDouble();
        });
      } else {
        // Use linear calculation if no predefined discount matches
        final calculated = await _pointsService.calculateDiscount(
          totalAmount: totalAmount.toDouble(),
          pointsToUse: availablePoints,
        );
        setState(() {
          _pointsToUse = calculated['pointsRequired'] as int;
          _pointsDiscount = (calculated['discountAmount'] as num).toDouble();
        });
      }
    } catch (e) {
      print('Error calculating discount: $e');
      setState(() {
        _pointsToUse = 0;
        _pointsDiscount = 0.0;
      });
    }
  }

  @override
  void initState() {
    super.initState();
  }

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> _mapTicketsToUI(List<Map<String, dynamic>> backendTickets) {
    final now = DateTime.now();
    print('🎫 Mapping ${backendTickets.length} tickets to UI format');
    return backendTickets.map((ticket) {
      final ticketId = ticket['id'] ?? '';
      final saleStartStr = ticket['sale_start_date']?.toString() ?? '';
      final saleEndStr = ticket['sale_end_date']?.toString() ?? '';
      
      // Parse sale dates - use a default date far in the past if parsing fails
      DateTime saleStart;
      DateTime saleEnd;
      
      if (saleStartStr.isNotEmpty) {
        saleStart = DateTime.tryParse(saleStartStr) ?? DateTime(2000, 1, 1);
      } else {
        saleStart = DateTime(2000, 1, 1); // Default to past date if not set
      }
      
      if (saleEndStr.isNotEmpty) {
        saleEnd = DateTime.tryParse(saleEndStr) ?? DateTime(2100, 12, 31);
      } else {
        saleEnd = DateTime(2100, 12, 31); // Default to far future if not set
      }
      
      // Safely parse available (can be int, double, or string from backend)
      int? available;
      if (ticket['available'] != null) {
        if (ticket['available'] is num) {
          available = (ticket['available'] as num).toInt();
        } else {
          available = int.tryParse(ticket['available'].toString());
        }
      }
      
      // Check if ticket is on sale (sale period is active)
      final isOnSale = now.isAfter(saleStart) && now.isBefore(saleEnd);
      // Check if ticket is sold out (available count is 0 or less)
      final isSoldOut = available != null && available <= 0;
      
      print('  📋 Ticket ${ticket['type_name']}: isOnSale=$isOnSale, isSoldOut=$isSoldOut, available=$available, saleStart=$saleStart, saleEnd=$saleEnd');

      // Safely parse price (can be int, double, or string from backend)
      int price = 0;
      if (ticket['price'] != null) {
        if (ticket['price'] is num) {
          price = (ticket['price'] as num).toInt();
        } else {
          price = (double.tryParse(ticket['price'].toString()) ?? 0.0).toInt();
        }
      }

      // Parse platform fee from backend (if available, otherwise calculate as fallback)
      int fee = 0;
      if (ticket['platform_fee'] != null) {
        if (ticket['platform_fee'] is num) {
          fee = (ticket['platform_fee'] as num).toInt();
        } else {
          fee = (double.tryParse(ticket['platform_fee'].toString()) ?? 0.0).toInt();
        }
      } else if (price > 0) {
        // Fallback: Calculate fee if backend doesn't provide it (shouldn't happen in production)
        final percentageFee = (price * 0.08).round(); // 8% of ticket price
        fee = percentageFee + 100; // Add 100 Naira flat fee
      }

      // Only mark as sold out if actually sold out, not if just not on sale
      // We'll show tickets even if not on sale, but disable them
      final finalIsSoldOut = isSoldOut; // Only mark as sold out if actually sold out
      
      return <String, dynamic>{
        'id': ticketId,
        'label': ticket['type_name'] ?? '',
        'price': price,
        'fee': fee, // 6% + 100 Naira fee per ticket
        'description': ticket['description'] ?? '',
        'isSoldOut': finalIsSoldOut, // Only mark as sold out if actually sold out
        'isOnSale': isOnSale, // Track sale status separately
        'quantity': _selectedQuantities[ticketId] ?? 0, // User-selected quantity from state
        'available': available,
        'is_group_ticket': ticket['is_group_ticket'] ?? false,
        'group_size': ticket['group_size'] != null 
            ? (ticket['group_size'] is num 
                ? (ticket['group_size'] as num).toInt() 
                : int.tryParse(ticket['group_size'].toString()))
            : null,
        'sale_start_date': saleStart,
        'sale_end_date': saleEnd,
      };
    }).toList();
  }

  void _goToNextStep() {
    if (_currentStep == 0) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
      setState(() {
        _currentStep = 1;
      });
    }
  }

  void _goToPreviousStep() {
    if (_currentStep == 1) {
      _pageController.previousPage(
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
      setState(() {
        _currentStep = 0;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    // Load tickets if not already loaded using addPostFrameCallback to ensure ref is available
    if (!_hasLoaded) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted && !_hasLoaded) {
          ref.read(ticketsProvider.notifier).preloadTickets(widget.eventId);
          _hasLoaded = true;
        }
      });
    }

    // Watch tickets state
    final ticketsState = ref.watch(ticketsProvider);
    final backendTickets = ticketsState.getTicketsForEvent(widget.eventId);
    final isLoading = ticketsState.isLoadingForEvent(widget.eventId);
    final error = ticketsState.getErrorForEvent(widget.eventId);
    
    // Debug logging
    if (backendTickets.isNotEmpty) {
      print('📋 Backend tickets received: ${backendTickets.length}');
    } else if (!isLoading && error == null) {
      print('⚠️ No backend tickets found for event ${widget.eventId}');
    }
    
    // Map backend tickets to UI format
    final _tickets = _mapTicketsToUI(backendTickets);
    print('🎫 Mapped to UI: ${_tickets.length} tickets');
    final totalPrice = _getTotalPrice(_tickets);

    return Scaffold(
      backgroundColor: const Color(0xFFFAFAFA),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          color: AppTheme.textPrimary,
          onPressed: () {
            if (_currentStep == 1) {
              _goToPreviousStep();
            } else {
              Navigator.pop(context);
            }
          },
        ),
        title: Text(
          _currentStep == 0 ? 'Choose Tickets' : 'Contact Information',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
      ),
      body: PageView(
        controller: _pageController,
        physics: const NeverScrollableScrollPhysics(),
        children: [
          // Step 1: Ticket Selection
          Column(
            children: [
              Expanded(
                child: isLoading && _tickets.isEmpty
                    ? const Center(
                        child: CircularProgressIndicator(),
                      )
                    : error != null && _tickets.isEmpty
                        ? Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.error_outline,
                                  size: 48,
                                  color: AppTheme.errorColor,
                                ),
                                const SizedBox(height: 16),
                                Text(
                                  'Failed to load tickets',
                                  style: AppTheme.heading3,
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  error,
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                                  textAlign: TextAlign.center,
                                ),
                                const SizedBox(height: 24),
                                ElevatedButton(
                                  onPressed: () {
                                    ref.read(ticketsProvider.notifier).refresh(widget.eventId);
                                  },
                                  child: const Text('Retry'),
                                ),
                              ],
                            ),
                          )
                        : _tickets.isEmpty
                            ? Center(
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  children: [
                                    Icon(
                                      Icons.event_busy,
                                      size: 48,
                                      color: AppTheme.textSecondary,
                                    ),
                                    const SizedBox(height: 16),
                                    Text(
                                      'No tickets available',
                                      style: AppTheme.heading3,
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      'Tickets for this event are not yet available',
                                      style: AppTheme.bodyMedium.copyWith(
                                        color: AppTheme.textSecondary,
                                      ),
                                      textAlign: TextAlign.center,
                                    ),
                                  ],
                                ),
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(24),
                                itemCount: _tickets.length,
                                itemBuilder: (context, index) {
                                  final ticket = _tickets[index];
                                  return _buildTicketCard(ticket);
                                },
                              ),
              ),
              // Bottom Checkout Button
              Container(
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Colors.white,
                  border: Border(
                    top: BorderSide(
                      color: AppTheme.borderColor,
                      width: 1,
                    ),
                  ),
                ),
                  child: ElevatedButton(
                  onPressed: totalPrice > 0 ? _goToNextStep : null,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primaryColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    elevation: 0,
                    disabledBackgroundColor: AppTheme.textDisabled,
                    minimumSize: const Size(double.infinity, 0),
                  ),
                  child: Text(
                    'Proceed',
                    style: AppTheme.bodyLarge.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ),
            ],
          ),
          // Step 2: Contact Information
          _ContactInformationForm(
            onBack: _goToPreviousStep,
            totalPrice: _getTotalPrice(_tickets),
            eventId: widget.eventId,
            pointsToUse: _pointsToUse,
            pointsDiscount: _pointsDiscount,
            onPointsToggle: (value) async {
              if (value) {
                final grandTotal = _getTotalPrice(_tickets);
                final pointsState = ref.read(pointsProvider);
                await _calculateBestDiscount(grandTotal, pointsState.points);
              } else {
                setState(() {
                  _pointsToUse = 0;
                  _pointsDiscount = 0.0;
                });
                // Trigger rebuild of contact form
                if (mounted) setState(() {});
              }
            },
            eventTitle: widget.eventTitle,
            ticketSelections: _getTicketSelections(_tickets),
            tickets: _tickets.where((ticket) => 
              !(ticket['isSoldOut'] as bool) && 
              (ticket['quantity'] as int) > 0
            ).toList(), // Pass full ticket data for display
            userName: ref.watch(userProvider).user?['name'] as String?,
          ),
        ],
      ),
    );
  }

  Widget _buildTicketCard(Map<String, dynamic> ticket) {
    final isSoldOut = ticket['isSoldOut'] as bool;
    final quantity = ticket['quantity'] as int;
    final price = ticket['price'] as int;
    final fee = ticket['fee'] as int;
    final label = ticket['label'] as String;
    final description = ticket['description'] as String;

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Label
          Text(
            label,
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
          if (isSoldOut) ...[
            const SizedBox(height: 8),
            Text(
              'Sold Out',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.errorColor,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
          if (!isSoldOut && price > 0) ...[
            const SizedBox(height: 12),
            // Price and Fee
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      _formatPrice(price),
                      style: AppTheme.heading3.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    if (fee > 0) ...[
                      const SizedBox(width: 8),
                      Text(
                        '+ ${_formatPrice(fee)} Fee',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ],
                ),
                if (fee > 0) ...[
                  const SizedBox(height: 4),
                  Text(
                    'Total: ${_formatPrice(price + fee)} per ticket',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            ),
          ],
          if (description.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              description,
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
                height: 1.4,
              ),
            ),
          ],
          const SizedBox(height: 16),
          // Quantity Selector or Sold Out Button
          if (isSoldOut)
            SizedBox(
              width: double.infinity,
              child: OutlinedButton(
                onPressed: null,
                style: OutlinedButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 12),
                  side: BorderSide(color: AppTheme.borderColor),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  'Sold Out',
                  style: AppTheme.bodyMedium.copyWith(
                    color: AppTheme.textDisabled,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            )
          else
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Quantity',
                  style: AppTheme.bodyMedium.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                _CustomQuantityDropdown(
                  value: quantity,
                  onChanged: (newValue) {
                    _updateQuantity(ticket['id'], newValue);
                  },
                ),
              ],
            ),
        ],
      ),
    );
  }
}

class _ContactInformationForm extends StatefulWidget {
  final VoidCallback onBack;
  final int totalPrice;
  final String eventId;
  final int? pointsToUse;
  final double pointsDiscount;
  final Future<void> Function(bool) onPointsToggle;
  final String eventTitle;
  final List<Map<String, dynamic>> ticketSelections;
  final List<Map<String, dynamic>> tickets; // Full ticket data for display
  final String? userName; // User's full name from profile

  const _ContactInformationForm({
    required this.onBack,
    required this.totalPrice,
    required this.eventId,
    required this.pointsToUse,
    required this.pointsDiscount,
    required this.onPointsToggle,
    required this.eventTitle,
    required this.ticketSelections,
    required this.tickets,
    this.userName,
  });

  @override
  State<_ContactInformationForm> createState() => _ContactInformationFormState();
}

class _ContactInformationFormState extends State<_ContactInformationForm> {
  final _formKey = GlobalKey<FormState>();
  final _firstNameController = TextEditingController();
  final _lastNameController = TextEditingController();
  final BookingService _bookingService = BookingService();
  bool _isProcessing = false;
  final _emailController = TextEditingController();
  final _confirmEmailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _differentAddressFullNameController = TextEditingController();
  final _differentAddressEmailController = TextEditingController();
  bool _sendToDifferentAddress = false;
  bool _hasLoadedProfile = false;

  @override
  void initState() {
    super.initState();
    _loadUserProfile();
  }

  @override
  void didUpdateWidget(_ContactInformationForm oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Reload profile if userName changed
    if (oldWidget.userName != widget.userName && !_hasLoadedProfile) {
      _loadUserProfile();
    }
  }

  void _loadUserProfile() {
    // Load user profile and populate first name and last name
    if (!_hasLoadedProfile && widget.userName != null && widget.userName!.isNotEmpty) {
      final fullName = widget.userName!.trim();
      if (fullName.isNotEmpty) {
        // Split full name into first name and last name
        final nameParts = fullName.split(' ');
        if (nameParts.isNotEmpty) {
          _firstNameController.text = nameParts.first;
          if (nameParts.length > 1) {
            // Join all remaining parts as last name (handles middle names)
            _lastNameController.text = nameParts.sublist(1).join(' ');
          }
          _hasLoadedProfile = true;
        }
      }
    }
  }

  @override
  void dispose() {
    _firstNameController.dispose();
    _lastNameController.dispose();
    _emailController.dispose();
    _confirmEmailController.dispose();
    _phoneController.dispose();
    _differentAddressFullNameController.dispose();
    _differentAddressEmailController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Load profile data if available and not already loaded
    if (widget.userName != null && !_hasLoadedProfile) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          _loadUserProfile();
        }
      });
    }
    
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Price Breakdown
                  _buildOrderSummary(),
                  const SizedBox(height: 24),
                  // First Name
                  AppTextField(
                    label: 'First Name',
                    controller: _firstNameController,
                    hint: 'Enter your first name',
                    isRequired: true,
                  ),
                  const SizedBox(height: 20),
                  // Last Name
                  AppTextField(
                    label: 'Last Name',
                    controller: _lastNameController,
                    hint: 'Enter your last name',
                    isRequired: true,
                  ),
                  const SizedBox(height: 20),
                  // Email Address
                  AppTextField(
                    label: 'Email Address',
                    controller: _emailController,
                    hint: 'Enter your email address',
                    isRequired: true,
                    keyboardType: TextInputType.emailAddress,
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Email is required';
                      }
                      if (!value.contains('@')) {
                        return 'Email must contain @';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 20),
                  // Confirm Email Address
                  AppTextField(
                    label: 'Confirm Email Address',
                    controller: _confirmEmailController,
                    hint: 'Re-enter your email address',
                    isRequired: true,
                    keyboardType: TextInputType.emailAddress,
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Please confirm your email';
                      }
                      if (value != _emailController.text) {
                        return 'Emails do not match';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 20),
                  // Phone Number
                  AppTextField(
                    label: 'Phone Number',
                    controller: _phoneController,
                    hint: 'Enter your phone number',
                    isRequired: true,
                    keyboardType: TextInputType.phone,
                    validator: (value) {
                      if (value == null || value.isEmpty) {
                        return 'Phone number is required';
                      }
                      // Remove any non-digit characters for validation
                      final digitsOnly = value.replaceAll(RegExp(r'[^0-9]'), '');
                      if (digitsOnly.length != 11) {
                        return 'Phone number must be 11 digits';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 32),
                  // Send Ticket To Different Addresses
                  Text(
                    'Send Ticket To Different Addresses ?',
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AppTheme.accentColor.withOpacity(0.1),
                      borderRadius: BorderRadius.circular(8),
                      border: Border(
                        left: BorderSide(
                          color: AppTheme.accentColor,
                          width: 3,
                        ),
                        right: BorderSide(
                          color: AppTheme.accentColor,
                          width: 1,
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          Icons.info_outline,
                          size: 16,
                          color: AppTheme.accentColor,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            'Tickets Will Only Be Sent To The Email Address You Provide Here',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.accentColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      _buildRadioButton(
                        value: true,
                        label: 'Yes',
                        groupValue: _sendToDifferentAddress,
                        onChanged: (value) {
                          setState(() {
                            _sendToDifferentAddress = value;
                          });
                        },
                      ),
                      const SizedBox(width: 24),
                      _buildRadioButton(
                        value: false,
                        label: 'No',
                        groupValue: _sendToDifferentAddress,
                        onChanged: (value) {
                          setState(() {
                            _sendToDifferentAddress = value;
                          });
                        },
                      ),
                    ],
                  ),
                  // Conditional fields when Yes is selected
                  if (_sendToDifferentAddress) ...[
                    const SizedBox(height: 24),
                    AppTextField(
                      label: 'Full Name',
                      controller: _differentAddressFullNameController,
                      hint: 'Enter full name',
                      isRequired: true,
                    ),
                    const SizedBox(height: 20),
                    AppTextField(
                      label: 'Email',
                      controller: _differentAddressEmailController,
                      hint: 'Enter email address',
                      isRequired: true,
                      keyboardType: TextInputType.emailAddress,
                      validator: (value) {
                        if (value == null || value.isEmpty) {
                          return 'Email is required';
                        }
                        if (!value.contains('@')) {
                          return 'Email must contain @';
                        }
                        return null;
                      },
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
        // Bottom Continue Button
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border(
              top: BorderSide(
                color: AppTheme.borderColor,
                width: 1,
              ),
            ),
          ),
            child: ElevatedButton(
            onPressed: () async {
              if (_formKey.currentState!.validate()) {
                // Show payment gateway selection bottom sheet
                final finalAmount = (widget.totalPrice - widget.pointsDiscount).toInt();
                PaymentGatewayBottomSheet.show(
                  context: context,
                  totalAmount: finalAmount,
                  onGatewaySelected: (provider) async {
                    await _initiatePayment(provider, pointsToUse: widget.pointsToUse);
                  },
                );
              }
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 16),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
              elevation: 0,
              minimumSize: const Size(double.infinity, 0),
            ),
            child: Text(
              'Checkout',
              style: AppTheme.bodyLarge.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildOrderSummary() {
    // Calculate from actual ticket data
    int subtotal = 0;
    int totalFees = 0;
    
    // Calculate from actual tickets
    for (var ticket in widget.tickets) {
      final price = ticket['price'] as int;
      final fee = ticket['fee'] as int;
      final quantity = ticket['quantity'] as int;
      
      subtotal += price * quantity;
      totalFees += fee * quantity;
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppTheme.surfaceColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Order Summary',
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 16),
          // Ticket breakdown
          ...widget.tickets.map((ticket) {
            final ticketName = ticket['label'] as String;
            final price = ticket['price'] as int;
            final quantity = ticket['quantity'] as int;
            final ticketAmount = price * quantity;
            
            return Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          ticketName,
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textPrimary,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Qty: $quantity',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Text(
                    _formatPrice(ticketAmount),
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            );
          }).toList(),
          const SizedBox(height: 16),
          _buildPriceRow('Fee', totalFees, isFee: true),
          // Points Redemption Section
          Consumer(
            builder: (context, ref, child) {
              final pointsState = ref.watch(pointsProvider);
              final availablePoints = pointsState.points;
              final grandTotal = subtotal + totalFees;
              
              return Column(
                children: [
                  const SizedBox(height: 12),
                  if (widget.pointsDiscount > 0) ...[
                    _buildPriceRow(
                      'Points Discount',
                      -widget.pointsDiscount.toInt(),
                      isDiscount: true,
                    ),
                    const SizedBox(height: 8),
                  ],
                  // Points redemption toggle
                  if (availablePoints >= 50 && grandTotal > 0)
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppTheme.primaryColor.withOpacity(0.05),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(
                          color: AppTheme.primaryColor.withOpacity(0.2),
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            Icons.stars_rounded,
                            color: AppTheme.primaryColor,
                            size: 20,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Use PassPoints',
                                  style: AppTheme.bodyMedium.copyWith(
                                    fontWeight: FontWeight.w600,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                                Text(
                                  'You have $availablePoints points available',
                                  style: AppTheme.bodySmall.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Switch(
                            value: widget.pointsToUse != null && widget.pointsToUse! > 0,
                            onChanged: widget.onPointsToggle,
                            activeColor: AppTheme.primaryColor,
                          ),
                        ],
                      ),
                    ),
                  if (widget.pointsToUse != null && widget.pointsToUse! > 0) ...[
                    const SizedBox(height: 8),
                    Text(
                      'Using ${widget.pointsToUse} points (${widget.pointsDiscount.toInt()} discount)',
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.primaryColor,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                  ],
                ],
              );
            },
          ),
          Divider(
            height: 24,
            thickness: 0.5,
            color: Colors.grey[300],
          ),
          _buildPriceRow(
            'Total',
            (widget.totalPrice - widget.pointsDiscount).toInt(),
            isTotal: true,
          ),
        ],
      ),
    );
  }

  String _formatPrice(int price) {
    return '₦${price.toString().replaceAllMapped(
      RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
      (Match m) => '${m[1]},',
    )}';
  }


  Widget _buildPriceRow(String label, int amount,
      {bool isFee = false, bool isTotal = false, bool isDiscount = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(
          label,
          style: isTotal
              ? AppTheme.bodyLarge.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.bold,
                )
              : AppTheme.bodyMedium.copyWith(
                  color: isFee
                      ? AppTheme.textSecondary
                      : isDiscount
                          ? AppTheme.successColor
                          : AppTheme.textPrimary,
                ),
        ),
        Text(
          _formatPrice(amount),
          style: isTotal
              ? AppTheme.heading3.copyWith(
                  color: AppTheme.primaryColor,
                  fontWeight: FontWeight.bold,
                )
              : AppTheme.bodyMedium.copyWith(
                  color: isFee ? AppTheme.textSecondary : AppTheme.textPrimary,
                  fontWeight: isTotal ? FontWeight.bold : FontWeight.normal,
                ),
        ),
      ],
    );
  }

  Future<void> _initiatePayment(String paymentProvider, {int? pointsToUse}) async {
    if (_isProcessing) return;

    // Format ticket selections for API (ensure correct structure)
    final ticketSelections = widget.ticketSelections
        .map((ticket) => <String, dynamic>{
              'ticket_id': ticket['ticket_id'] ?? ticket['id'], // Support both formats
              'quantity': ticket['quantity'] is int 
                  ? ticket['quantity'] 
                  : int.tryParse(ticket['quantity'].toString()) ?? 0,
            })
        .where((ticket) => 
            ticket['ticket_id'] != null && 
            ticket['ticket_id'].toString().isNotEmpty &&
            (ticket['quantity'] as int) > 0)
        .toList();
        
    if (ticketSelections.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select at least one ticket'),
          backgroundColor: Colors.red,
        ),
      );
      return;
    }

    // Debug: Print what we're sending
    print('Event ID: ${widget.eventId}');
    print('Ticket Selections: $ticketSelections');
    print('Payment Provider: $paymentProvider');
    print('Event ID is UUID: ${_isValidUUID(widget.eventId)}');

    setState(() {
      _isProcessing = true;
    });

    Map<String, dynamic>? bookingData;
    try {
      // Show loading indicator
      if (context.mounted) {
        showDialog(
          context: context,
          barrierDismissible: false,
          builder: (context) => const Center(
            child: CircularProgressIndicator(),
          ),
        );
      }

      // Check if this is a wallet payment
      final isWalletPayment = paymentProvider == 'wallet';
      
      // Book tickets via API - use the formatted ticketSelections and selected provider
      bookingData = await _bookingService.bookTickets(
        eventId: widget.eventId,
        ticketSelections: ticketSelections,
        paymentProvider: isWalletPayment ? 'paystack' : paymentProvider, // Use paystack as default for wallet
        paymentMethod: isWalletPayment ? 'wallet' : null,
        pointsToUse: pointsToUse,
      );

      // Close loading dialog
      if (context.mounted) Navigator.pop(context);

      // Debug: Print the booking response
      print('Booking response: $bookingData');
      if (bookingData != null) {
        print('Full booking data keys: ${bookingData.keys.toList()}');
        
        // Handle wallet payment - no webview needed
        if (isWalletPayment) {
          // Wallet payment completes immediately
          final bookingStatus = bookingData['status'] as String?;
          final transactionReference = bookingData['transaction_reference'] as String? ??
              bookingData['reference'] as String?;
          
          if (bookingStatus == 'success' || bookingStatus == 'completed') {
            // Wallet payment successful - navigate to receipt screen
            await Future.delayed(const Duration(milliseconds: 300));
            
            if (context.mounted) {
              // Get event image if available
              String? eventImage;
              if (bookingData['event'] != null) {
                final event = bookingData['event'] as Map<String, dynamic>?;
                eventImage = event?['cover_image_url'] as String?;
              }
              
              // Navigate to receipt screen
              Navigator.of(context).pushReplacement(
                MaterialPageRoute(
                  builder: (context) => TicketReceiptScreen(
                    transactionReference: transactionReference ?? 'N/A',
                    eventId: widget.eventId,
                    eventTitle: widget.eventTitle,
                    eventImage: eventImage,
                    bookingData: bookingData,
                  ),
                ),
              );
            }
            return;
          } else {
            // Wallet payment failed
            if (context.mounted) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(bookingData['message'] as String? ?? 'Insufficient wallet balance. Please top up your wallet.'),
                  backgroundColor: AppTheme.errorColor,
                  duration: const Duration(seconds: 4),
                ),
              );
            }
            return;
          }
        }
        
        // Get payment URL and reference - check multiple possible response structures
        final paymentUrl = bookingData['payment']?['authorization_url'] as String? ??
            bookingData['authorization_url'] as String?;
        final transactionReference = bookingData['payment']?['reference'] as String? ??
            bookingData['transaction_reference'] as String? ??
            bookingData['reference'] as String?;

        print('Payment URL: $paymentUrl');
        print('Transaction Reference: $transactionReference');

        if (paymentUrl != null && paymentUrl.isNotEmpty) {
          print('✅ Payment URL is valid, opening WebView...');
        
          // Navigate to WebView for payment
          print('🚀 About to navigate to WebView with URL: $paymentUrl');
          if (context.mounted) {
            print('✅ Context is mounted, pushing WebView screen...');
            
            // CRITICAL: Capture the TicketSelectionScreen's context and booking data BEFORE opening WebView
            // This ensures we have a valid context even after WebView closes
            final ticketSelectionContext = context;
            final capturedBookingData = bookingData; // Capture booking data for receipt screen
            // CRITICAL: Capture transaction reference as fallback if callback doesn't provide it
            final capturedTransactionReference = transactionReference;
            
            if (capturedTransactionReference == null || capturedTransactionReference.isEmpty) {
              print('❌ ERROR: Transaction reference is null or empty before opening WebView!');
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('Error: Missing transaction reference. Please try again.'),
                    backgroundColor: AppTheme.errorColor,
                    duration: const Duration(seconds: 4),
                  ),
                );
              }
              return;
            }
            
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (webViewRouteContext) {
                  print('🔨 Building PaymentWebViewScreen widget...');
                  return PaymentWebViewScreen(
                    paymentUrl: paymentUrl, // Already checked for null above
                    reference: capturedTransactionReference,
                    onPaymentSuccess: (reference) async {
                      // Use callback reference if valid, otherwise fallback to captured reference
                      final validReference = (reference != null && reference.isNotEmpty) 
                          ? reference 
                          : capturedTransactionReference;
                      
                      print('✅ Payment success callback triggered');
                      print('📋 Callback reference: $reference');
                      print('📋 Captured reference: $capturedTransactionReference');
                      print('📋 Using reference: $validReference');
                      
                      // Validate reference before proceeding
                      if (validReference == null || validReference.isEmpty) {
                        print('❌ ERROR: No valid reference available!');
                        if (ticketSelectionContext.mounted) {
                          ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                            SnackBar(
                              content: Text('Error: Missing transaction reference. Please contact support.'),
                              backgroundColor: AppTheme.errorColor,
                              duration: const Duration(seconds: 5),
                            ),
                          );
                        }
                        return;
                      }
                      
                      // Payment successful - wait for WebView to fully close
                      await Future.delayed(const Duration(milliseconds: 500));
                      
                      // Use the captured TicketSelectionScreen context, not the route builder context
                      if (!ticketSelectionContext.mounted) {
                        print('⚠️ TicketSelectionScreen context not mounted, cannot proceed');
                        return;
                      }
                      
                      // Show loading indicator while waiting for webhook to process
                      // Use the captured TicketSelectionScreen context
                      showDialog(
                        context: ticketSelectionContext,
                        barrierDismissible: false,
                        builder: (dialogContext) => const Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              CircularProgressIndicator(),
                              SizedBox(height: 16),
                              Text(
                                'Confirming payment...',
                                style: TextStyle(color: Colors.white),
                              ),
                            ],
                          ),
                        ),
                      );

                      bool webhookConfirmed = false;
                      bool fallbackVerified = false;
                      Map<String, dynamic>? transactionStatus;
                      
                      try {
                        // Poll backend to check if webhook has processed the transaction
                        print('🔄 Starting to poll for webhook confirmation with reference: $validReference');
                        int pollCount = 0;
                        const maxPolls = 15; // Poll for up to 30 seconds (15 * 2 seconds)
                        const pollDelay = Duration(seconds: 2);

                        while (pollCount < maxPolls && !webhookConfirmed) {
                          try {
                            print('📊 Poll attempt ${pollCount + 1}/$maxPolls for reference: $validReference');
                            transactionStatus = await _bookingService.getTransactionStatus(
                              reference: validReference,
                            );
                            
                            print('📊 Transaction status response: $transactionStatus');
                            
                            if (transactionStatus != null) {
                              final status = transactionStatus['status'] as String?;
                              print('📊 Current transaction status: $status');
                              
                              // If webhook has processed it, status will be 'success'
                              if (status == 'success') {
                                webhookConfirmed = true;
                                print('✅ Webhook confirmed! Transaction status: success');
                                break;
                              } else if (status == 'failed') {
                                // Payment failed
                                print('❌ Payment failed according to database');
                                if (ticketSelectionContext.mounted) {
                                  Navigator.of(ticketSelectionContext, rootNavigator: true).pop();
                                }
                                if (ticketSelectionContext.mounted) {
                                  ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                                    SnackBar(
                                      content: Text('Payment failed. Please try again.'),
                                      backgroundColor: AppTheme.errorColor,
                                      duration: const Duration(seconds: 4),
                                    ),
                                  );
                                }
                                return;
                              } else {
                                // Still pending, continue polling
                                print('⏳ Transaction still pending, will retry...');
                              }
                            }
                          } catch (e) {
                            print('⚠️ Poll attempt ${pollCount + 1} error: $e');
                            print('⚠️ Error type: ${e.runtimeType}');
                            print('⚠️ Error details: ${e.toString()}');
                            // Continue polling even if one attempt fails
                          }
                          
                          // Wait before next poll (except on last iteration)
                          if (!webhookConfirmed && pollCount < maxPolls - 1) {
                            await Future.delayed(pollDelay);
                            pollCount++;
                          } else {
                            break;
                          }
                        }

                        print('🔄 Polling completed. Webhook confirmed: $webhookConfirmed');
                        
                        // If webhook polling failed, try fallback verification with Paystack
                        if (!webhookConfirmed) {
                          print('⚠️ Webhook not confirmed after polling. Trying fallback verification...');
                          try {
                            final verificationResult = await _bookingService.verifyPayment(
                              reference: validReference,
                              provider: 'paystack',
                            );
                            
                            print('🔍 Fallback verification result: $verificationResult');
                            
                            if (verificationResult != null) {
                              final verifiedStatus = verificationResult['status'] as String?;
                              if (verifiedStatus == 'success' || verifiedStatus == 'successful') {
                                fallbackVerified = true;
                                print('✅ Fallback verification successful!');
                              } else {
                                print('⚠️ Fallback verification shows status: $verifiedStatus');
                              }
                            }
                          } catch (e) {
                            print('⚠️ Fallback verification error: $e');
                            // Continue - we'll show a message to user
                          }
                        }
                      } catch (e) {
                        print('❌ Error during polling: $e');
                        print('❌ Error type: ${e.runtimeType}');
                        print('❌ Error details: ${e.toString()}');
                      }

                      // Close loading dialog - ensure it's fully closed
                      if (ticketSelectionContext.mounted) {
                        try {
                          Navigator.of(ticketSelectionContext, rootNavigator: true).pop();
                          print('✅ Loading dialog closed');
                        } catch (e) {
                          print('⚠️ Error closing dialog (might already be closed): $e');
                        }
                      }

                      // Validate that we have confirmation before navigating
                      if (!webhookConfirmed && !fallbackVerified) {
                        print('⚠️ WARNING: Payment completed but webhook not confirmed and fallback verification failed');
                        print('⚠️ Reference: $validReference');
                        
                        if (ticketSelectionContext.mounted) {
                          ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                            SnackBar(
                              content: Text('Payment received but confirmation is pending. Your tickets will be processed shortly.'),
                              backgroundColor: AppTheme.warningColor,
                              duration: const Duration(seconds: 5),
                            ),
                          );
                        }
                        
                        // Still navigate but with a note that confirmation is pending
                        // The user can check their bookings later
                      }

                      // Navigate to ticket receipt page
                      print('🎉 Preparing to navigate to ticket receipt...');
                      print('📋 Using transaction reference: $validReference');
                      print('📋 Webhook confirmed: $webhookConfirmed');
                      print('📋 Fallback verified: $fallbackVerified');
                      
                      // Wait longer to ensure dialog is fully closed and navigation stack is stable
                      await Future.delayed(const Duration(milliseconds: 500));
                      
                      // Double-check context is still valid
                      if (!ticketSelectionContext.mounted) {
                        print('⚠️ TicketSelectionScreen context not mounted after delay, cannot navigate');
                        return;
                      }
                      
                      // Final validation: ensure we have a valid reference
                      if (validReference == null || validReference.isEmpty) {
                        print('❌ ERROR: Reference is null/empty before navigation!');
                        if (ticketSelectionContext.mounted) {
                          ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                            SnackBar(
                              content: Text('Error: Missing transaction reference. Please contact support with your payment details.'),
                              backgroundColor: AppTheme.errorColor,
                              duration: const Duration(seconds: 6),
                            ),
                          );
                        }
                        return;
                      }
                      
                      print('🎯 Navigating to ticket receipt screen...');
                      try {
                        // Get event image if available (from widget or booking data)
                        String? eventImage;
                        if (capturedBookingData != null && capturedBookingData['event'] != null) {
                          final event = capturedBookingData['event'] as Map<String, dynamic>?;
                          eventImage = event?['cover_image_url'] as String?;
                        }
                        
                        // Navigate to receipt screen - use pushReplacement to replace the ticket selection screen
                        // This way user can't go back to ticket selection after payment
                        Navigator.of(ticketSelectionContext).pushReplacement(
                          MaterialPageRoute(
                            builder: (context) => TicketReceiptScreen(
                              transactionReference: validReference,
                              eventId: widget.eventId,
                              eventTitle: widget.eventTitle,
                              eventImage: eventImage,
                              bookingData: capturedBookingData,
                            ),
                          ),
                        );
                        print('✅ Navigated to ticket receipt screen successfully!');
                      } catch (e, stackTrace) {
                        print('❌ Error navigating to receipt screen: $e');
                        print('❌ Stack trace: $stackTrace');
                        // Fallback: Show snackbar
                        if (ticketSelectionContext.mounted) {
                          ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                            SnackBar(
                              content: Text('🎉 Payment successful! Your tickets are being processed.'),
                              backgroundColor: AppTheme.successColor,
                              duration: const Duration(seconds: 4),
                            ),
                          );
                        }
                      }
                  },
                  onPaymentError: (error) {
                    print('❌ Payment error callback triggered: $error');
                    // Payment failed or cancelled - use captured context
                    if (ticketSelectionContext.mounted) {
                      ScaffoldMessenger.of(ticketSelectionContext).showSnackBar(
                        SnackBar(
                          content: Text(error ?? 'Payment was cancelled or failed. Please try again.'),
                          backgroundColor: AppTheme.errorColor,
                          duration: const Duration(seconds: 4),
                        ),
                      );
                    }
                  },
                );
              },
            ),
          ).then((_) {
            print('📱 WebView screen closed/popped');
          }).catchError((error) {
            print('❌ Error navigating to WebView: $error');
          });
            print('✅ Navigator.push called');
          } else {
            print('❌ Context not mounted, cannot navigate to WebView');
          }
        } else {
          // Show detailed error message
          print('❌ Payment URL is null or empty!');
          print('Booking data structure: $bookingData');
          final errorMessage = bookingData['message'] as String? ?? 
              bookingData['error'] as String? ??
              'Payment URL not available. Please check your Paystack configuration.';
          
          print('Error message: $errorMessage');
          
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: Text('❌ $errorMessage\n\nCheck console for full booking data.'),
                backgroundColor: Colors.red,
                duration: const Duration(seconds: 5),
              ),
            );
          }
          
          // Print full response for debugging
          print('Payment URL missing. Full booking data: $bookingData');
        }
      } else {
        // bookingData is null
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('❌ Failed to get booking data from server. Please try again.'),
              backgroundColor: Colors.red,
              duration: Duration(seconds: 5),
            ),
          );
        }
      }
    } catch (e) {
      // Close loading dialog if still open
      if (context.mounted) {
        Navigator.popUntil(context, (route) => route.isFirst || route.settings.name == '/');
      }
      
      // Print error for debugging
      print('Booking error: $e');
      
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to book tickets: ${e.toString()}'),
            backgroundColor: Colors.red,
            duration: const Duration(seconds: 5),
          ),
        );
      }
    } finally {
      setState(() {
        _isProcessing = false;
      });
    }
  }

  /* 
  // OLD PAYMENT CODE - Kept for reference
    try {
      // Get total amount from parent widget
      final totalAmount = widget.totalPrice;
      
      // Call backend to initialize Paystack payment
      final response = await http.post(
        Uri.parse('${AppConstants.baseUrl}/api/v1/payments/initialize'),
        headers: {
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'amount': totalAmount,
          'email': _emailController.text,
          'firstName': _firstNameController.text,
          'lastName': _lastNameController.text,
          'phone': _phoneController.text,
          'eventId': widget.eventId,
          'ticketSelections': widget.ticketSelections,
          'provider': 'paystack',
          'currency': 'NGN',
        }),
      );

      if (response.statusCode == 200) {
        final responseData = jsonDecode(response.body);
        final data = responseData['data'] as Map<String, dynamic>;
        final authorizationUrl = data['authorization_url'] as String;
        final reference = data['reference'] as String;

        // Close loading dialog
        if (context.mounted) Navigator.pop(context);

        // Capture state variables before defining callback
        final currentStep = _currentStep;
        final pageController = _pageController;
        
        // Open Paystack payment in WebView
        if (context.mounted) {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => PaymentWebViewScreen(
                paymentUrl: authorizationUrl,
                reference: reference,
                onPaymentSuccess: (ref) async {
                  // Payment successful - wait for WebView to fully close and ensure we're on ticket selection page
                  await Future.delayed(const Duration(milliseconds: 500));
                  
                  if (!context.mounted) return;
                  
                  // Navigate back to ticket selection page (step 0) if we're on contact form (step 1)
                  if (currentStep == 1) {
                    pageController.animateToPage(
                      0,
                      duration: const Duration(milliseconds: 300),
                      curve: Curves.easeInOut,
                    );
                    await Future.delayed(const Duration(milliseconds: 300));
                  }
                  
                  if (!context.mounted) return;
                  
                  // Show verifying dialog on the ticket selection screen (not contact form)
                  showDialog(
                    context: context,
                    barrierDismissible: false,
                    builder: (dialogContext) => const Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircularProgressIndicator(),
                          SizedBox(height: 16),
                          Text(
                            'Verifying payment...',
                            style: TextStyle(color: Colors.white),
                          ),
                        ],
                      ),
                    ),
                  );

                  try {
                    // Verify payment with Paystack (with retries for webhook delay)
                    Map<String, dynamic>? verificationResult;
                    int retryCount = 0;
                    const maxRetries = 5;
                    const retryDelay = Duration(seconds: 2);

                    while (retryCount < maxRetries && verificationResult == null) {
                      try {
                        verificationResult = await _bookingService.verifyPayment(
                          reference: ref,
                          provider: 'paystack',
                        );
                        
                        // Check if payment is successful
                        if (verificationResult['status'] == 'success') {
                          break; // Payment verified, exit retry loop
                        } else {
                          verificationResult = null; // Not verified yet, retry
                        }
                      } catch (e) {
                        print('Verification attempt ${retryCount + 1} failed: $e');
                        verificationResult = null;
                      }
                      
                      if (verificationResult == null && retryCount < maxRetries - 1) {
                        await Future.delayed(retryDelay);
                        retryCount++;
                      }
                    }

                    // Close verifying dialog - use rootNavigator to ensure we close the dialog
                    if (context.mounted) {
                      Navigator.of(context, rootNavigator: true).pop();
                    }

                    if (verificationResult != null && verificationResult['status'] == 'success') {
                      // Payment verified - confirm booking
                      await _bookingService.confirmBooking(
                        transactionReference: ref,
                        paymentStatus: 'success',
                      );
                      
                      // Show in-app notification (SnackBar)
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Row(
                              children: [
                                const Icon(
                                  Icons.check_circle,
                                  color: Colors.white,
                                  size: 20,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    '🎉 Tickets booked successfully! Your tickets are ready.',
                                    style: AppTheme.bodyMedium.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            backgroundColor: AppTheme.successColor,
                            behavior: SnackBarBehavior.floating,
                            duration: const Duration(seconds: 4),
                            margin: const EdgeInsets.all(16),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        );
                      }
                      
                      // Show success bottom sheet - wait a bit to ensure WebView is fully closed
                      Future.delayed(const Duration(milliseconds: 300), () {
                        if (context.mounted) {
                          PaymentSuccessBottomSheet.show(
                            context: context,
                            passpointsAwarded: 10,
                            eventName: widget.eventTitle,
                            onMyTickets: () {
                              Navigator.pop(context); // Close bottom sheet
                              // Navigate to My Tickets screen
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => const MyTicketsScreen(),
                                ),
                              );
                            },
                            onJoinEventGroup: () {
                              Navigator.pop(context); // Close bottom sheet
                              // Navigate to Event Community screen
                              Navigator.push(
                                context,
                                MaterialPageRoute(
                                  builder: (context) => EventCommunityScreen(
                                    eventId: widget.eventId,
                                    eventTitle: widget.eventTitle,
                                  ),
                                ),
                              );
                            },
                          );
                        }
                      });
                    } else {
                      // Verification failed or timeout
                      if (context.mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text('Payment verification is taking longer than expected. Your payment will be processed shortly.'),
                            backgroundColor: AppTheme.warningColor,
                            duration: const Duration(seconds: 5),
                          ),
                        );
                      }
                    }
                  } catch (e) {
                    // Close verifying dialog if still open
                    if (context.mounted) {
                      Navigator.of(context, rootNavigator: true).pop();
                    }
                    
                    // Payment succeeded but verification/confirmation failed
                    print('Payment verification/confirmation error: $e');
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text('Payment received but verification failed. Please check your bookings or contact support.'),
                          backgroundColor: AppTheme.warningColor,
                          duration: const Duration(seconds: 5),
                        ),
                      );
                    }
                  }
                },
                onPaymentError: (error) {
                  // Handle payment error
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(error ?? 'Payment failed. Please try again.'),
                      backgroundColor: AppTheme.errorColor,
                    ),
                  );
                },
              ),
            ),
          );
        }
      } else {
        // Close loading dialog
        if (context.mounted) Navigator.pop(context);
        
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(
              content: Text('Failed to initialize payment. Please try again.'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
        }
      }
    } catch (e) {
      // Close loading dialog
      if (context.mounted) Navigator.pop(context);
      
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
    */

  Widget _buildRadioButton({
    required bool value,
    required String label,
    required bool? groupValue,
    required Function(bool) onChanged,
  }) {
    final isSelected = groupValue == value;
    return GestureDetector(
      onTap: () => onChanged(value),
      child: Row(
        children: [
          Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(
                color: isSelected
                    ? AppTheme.primaryColor
                    : AppTheme.borderColor,
                width: 2,
              ),
              color: Colors.white,
            ),
            child: isSelected
                ? Center(
                    child: Container(
                      width: 10,
                      height: 10,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: AppTheme.primaryColor,
                      ),
                    ),
                  )
                : null,
          ),
          const SizedBox(width: 8),
          Text(
            label,
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

class _CustomQuantityDropdown extends StatefulWidget {
  final int value;
  final Function(int) onChanged;

  const _CustomQuantityDropdown({
    required this.value,
    required this.onChanged,
  });

  @override
  State<_CustomQuantityDropdown> createState() => _CustomQuantityDropdownState();
}

class _CustomQuantityDropdownState extends State<_CustomQuantityDropdown> {
  final List<int> _quantities = List.generate(11, (index) => index);
  OverlayEntry? _overlayEntry;
  final LayerLink _layerLink = LayerLink();
  bool _isOpen = false;

  @override
  void dispose() {
    _overlayEntry?.remove();
    super.dispose();
  }

  void _toggleDropdown() {
    if (_isOpen) {
      _overlayEntry?.remove();
      setState(() {
        _isOpen = false;
      });
    } else {
      _overlayEntry = _createOverlay();
      Overlay.of(context).insert(_overlayEntry!);
      setState(() {
        _isOpen = true;
      });
    }
  }

  OverlayEntry _createOverlay() {
    RenderBox? renderBox = context.findRenderObject() as RenderBox?;
    final size = renderBox?.size ?? Size.zero;

    return OverlayEntry(
      builder: (context) => Positioned(
        width: size.width,
        child: CompositedTransformFollower(
          link: _layerLink,
          showWhenUnlinked: false,
          offset: Offset(0, size.height + 4),
          child: Material(
            elevation: 0,
            borderRadius: BorderRadius.circular(12),
            color: Colors.white,
            child: Container(
              constraints: const BoxConstraints(maxHeight: 200),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppTheme.borderColor,
                  width: 1,
                ),
              ),
              child: ListView.builder(
                shrinkWrap: true,
                padding: const EdgeInsets.symmetric(vertical: 4),
                itemCount: _quantities.length,
                itemBuilder: (context, index) {
                  final qty = _quantities[index];
                  final isSelected = qty == widget.value;
                  return InkWell(
                    onTap: () {
                      widget.onChanged(qty);
                      _overlayEntry?.remove();
                      setState(() {
                        _isOpen = false;
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 12,
                      ),
                      color: isSelected
                          ? AppTheme.primaryColor.withOpacity(0.1)
                          : Colors.transparent,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            qty.toString(),
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textPrimary,
                              fontWeight: isSelected
                                  ? FontWeight.w600
                                  : FontWeight.normal,
                            ),
                          ),
                          if (isSelected)
                            Icon(
                              Icons.check,
                              size: 20,
                              color: AppTheme.primaryColor,
                            ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return CompositedTransformTarget(
      link: _layerLink,
      child: GestureDetector(
        onTap: _toggleDropdown,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border.all(color: AppTheme.borderColor),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                widget.value.toString(),
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                _isOpen ? Icons.arrow_drop_up : Icons.arrow_drop_down,
                color: AppTheme.textPrimary,
                size: 24,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

