import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/create_event_provider.dart';
import 'package:mobile_app/shared/widgets/app_text_field.dart';
import 'package:mobile_app/shared/widgets/app_bottom_sheet.dart';

class AddTicketBottomSheet extends ConsumerStatefulWidget {
  final TicketData? ticketToEdit;
  final int? editIndex;

  const AddTicketBottomSheet({
    super.key,
    this.ticketToEdit,
    this.editIndex,
  });

  @override
  ConsumerState<AddTicketBottomSheet> createState() => _AddTicketBottomSheetState();
}

class _AddTicketBottomSheetState extends ConsumerState<AddTicketBottomSheet> {
  final _formKey = GlobalKey<FormState>();
  final _ticketNameController = TextEditingController();
  final _ticketDescriptionController = TextEditingController();
  final _quantityController = TextEditingController();
  final _priceController = TextEditingController();
  final _purchaseLimitController = TextEditingController();
  final _groupSizeController = TextEditingController();

  bool _isGroupTicket = false;
  bool _isFree = true;
  String _ticketStock = 'limited';
  bool _transferFeesToGuest = false;
  DateTime? _saleStartDate;
  DateTime? _saleEndDate;

  bool get _isEditing => widget.ticketToEdit != null;

  @override
  void initState() {
    super.initState();
    // Initialize default values
    _purchaseLimitController.text = '1'; // Default to 1 ticket per purchase
    _groupSizeController.text = '2';
    // Set default sale dates (today to 30 days from now)
    final now = DateTime.now();
    _saleStartDate = now;
    _saleEndDate = now.add(const Duration(days: 30));
    if (_isEditing) {
      _loadTicketData();
    }
  }

  void _loadTicketData() {
    final ticket = widget.ticketToEdit!;
    _ticketNameController.text = ticket.ticketName;
    _ticketDescriptionController.text = ticket.ticketDescription;
    _quantityController.text = ticket.quantity.toString();
    _priceController.text = ticket.price.toString();
    _purchaseLimitController.text = ticket.purchaseLimit.toString();
    _groupSizeController.text = ticket.groupSize?.toString() ?? '2';
    _isGroupTicket = ticket.isGroupTicket;
    _isFree = ticket.isFree;
    _ticketStock = ticket.ticketStock;
    _transferFeesToGuest = ticket.transferFeesToGuest;
    _saleStartDate = ticket.saleStartDate;
    _saleEndDate = ticket.saleEndDate;
  }

  @override
  void dispose() {
    _ticketNameController.dispose();
    _ticketDescriptionController.dispose();
    _quantityController.dispose();
    _priceController.dispose();
    _purchaseLimitController.dispose();
    _groupSizeController.dispose();
    super.dispose();
  }

  void _handleSave() {
    if (_formKey.currentState!.validate()) {
      try {
        // Ensure quantity is valid for limited stock
        int quantity = 0;
        if (_ticketStock == 'limited') {
          if (_quantityController.text.isEmpty) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Ticket quantity is required for limited stock'),
                backgroundColor: AppTheme.errorColor,
              ),
            );
            return;
          }
          quantity = int.parse(_quantityController.text);
          if (quantity <= 0) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Ticket quantity must be greater than 0'),
                backgroundColor: AppTheme.errorColor,
              ),
            );
            return;
          }
        }

        // Ensure purchase limit is valid
        final purchaseLimit = int.parse(_purchaseLimitController.text.isEmpty ? '1' : _purchaseLimitController.text);
        if (purchaseLimit < 1) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Purchase limit must be at least 1'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
          return;
        }

        // Validate sale dates
        if (_saleStartDate == null || _saleEndDate == null) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Please select sale start and end dates'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
          return;
        }

        if (_saleEndDate!.isBefore(_saleStartDate!)) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Sale end date must be after start date'),
              backgroundColor: AppTheme.errorColor,
            ),
          );
          return;
        }

        final ticket = TicketData(
          id: widget.ticketToEdit?.id,
          isGroupTicket: _isGroupTicket,
          isFree: _isFree,
          ticketName: _ticketNameController.text.trim(),
          ticketDescription: _ticketDescriptionController.text.trim(),
          ticketStock: _ticketStock,
          quantity: quantity,
          price: _isFree ? 0.0 : double.parse(_priceController.text.isEmpty ? '0' : _priceController.text),
          purchaseLimit: purchaseLimit,
          groupSize: _isGroupTicket ? int.parse(_groupSizeController.text.isEmpty ? '2' : _groupSizeController.text) : null,
          transferFeesToGuest: _transferFeesToGuest,
          saleStartDate: _saleStartDate!,
          saleEndDate: _saleEndDate!,
        );

        if (_isEditing && widget.editIndex != null) {
          ref.read(createEventProvider.notifier).updateTicket(widget.editIndex!, ticket);
        } else {
          ref.read(createEventProvider.notifier).addTicket(ticket);
        }

        if (context.mounted) {
          Navigator.of(context).pop();
        }
      } catch (e) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error saving ticket: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    } else {
      // Show validation errors
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please fill in all required fields correctly'),
          backgroundColor: AppTheme.errorColor,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return AppBottomSheet(
      title: _isEditing ? 'Edit Ticket' : 'Add New Ticket',
      titleFontSize: 18,
      showDragHandle: true,
      initialChildSize: 0.9,
      minChildSize: 0.5,
      maxChildSize: 0.95,
      isScrollable: true,
      padding: const EdgeInsets.all(24),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            // Ticket Type (Single/Group Selection)
            Text(
              'Ticket Type',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _buildRadioOption(
                    value: false,
                    label: 'Single Ticket',
                    isSelected: !_isGroupTicket,
                    onTap: () => setState(() => _isGroupTicket = false),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _buildRadioOption(
                    value: true,
                    label: 'Group Ticket',
                    isSelected: _isGroupTicket,
                    onTap: () => setState(() => _isGroupTicket = true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Free/Paid Toggle
            Text(
              'Pricing',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _buildFreePaidToggle(),
            const SizedBox(height: 20),

            // Ticket Name
            AppTextField(
              controller: _ticketNameController,
              label: 'Ticket Name',
              hint: 'Enter Your Ticket Name',
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Ticket name is required';
                }
                return null;
              },
            ),
            const SizedBox(height: 20),

            // Ticket Description
            AppTextField(
              controller: _ticketDescriptionController,
              label: 'Ticket Description',
              hint: 'Describe Your Ticket Here',
              maxLines: 5,
              maxLength: 300,
            ),
            const SizedBox(height: 20),

            // Ticket Stock
            _buildDropdownField(
              label: 'Ticket Stock',
              value: _ticketStock == 'limited' 
                  ? 'Limited Stock' 
                  : _ticketStock == 'unlimited' 
                      ? 'Unlimited Stock' 
                      : 'Limited Stock',
              items: const ['Limited Stock', 'Unlimited Stock'],
              onChanged: (value) {
                setState(() {
                  _ticketStock = value?.toLowerCase().replaceAll(' ', '_') ?? 'limited';
                  // Clear quantity if switching to unlimited
                  if (_ticketStock == 'unlimited') {
                    _quantityController.clear();
                  }
                });
              },
            ),
            
            // Ticket Quantity (only shown when Limited Stock is selected)
            if (_ticketStock == 'limited') ...[
              const SizedBox(height: 20),
              AppTextField(
                controller: _quantityController,
                label: 'Ticket Quantity',
                hint: 'Enter total number of tickets available',
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                validator: (value) {
                  if (_ticketStock == 'limited') {
                    if (value == null || value.isEmpty) {
                      return 'Ticket quantity is required';
                    }
                    final qty = int.tryParse(value);
                    if (qty == null || qty <= 0) {
                      return 'Quantity must be greater than 0';
                    }
                  }
                  return null;
                },
              ),
            ],
            
            const SizedBox(height: 20),

            // Ticket Purchase Limit (max tickets per purchase)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Ticket Purchase Limit',
                  style: AppTheme.bodyMedium.copyWith(
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Maximum number of tickets an attendee can purchase at once',
                  style: AppTheme.bodySmall.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppTheme.borderColor, width: 1),
                  ),
                  child: DropdownButtonHideUnderline(
                    child: DropdownButton<String>(
                      value: _purchaseLimitController.text.isEmpty || 
                             int.tryParse(_purchaseLimitController.text) == null ||
                             int.parse(_purchaseLimitController.text) < 1 ||
                             int.parse(_purchaseLimitController.text) > 10
                          ? '1'
                          : _purchaseLimitController.text,
                      isExpanded: true,
                      items: List.generate(10, (i) => DropdownMenuItem<String>(
                        value: (i + 1).toString(),
                        child: Text(
                          (i + 1).toString(),
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      )),
                      onChanged: (value) {
                        setState(() {
                          _purchaseLimitController.text = value ?? '1';
                        });
                      },
                    ),
                  ),
                ),
              ],
            ),
            
            // Group Size (if Group Ticket)
            if (_isGroupTicket) ...[
              const SizedBox(height: 20),
              _buildDropdownField(
                label: 'Group Size',
                value: _groupSizeController.text.isEmpty ||
                       int.tryParse(_groupSizeController.text) == null ||
                       int.parse(_groupSizeController.text) < 2 ||
                       int.parse(_groupSizeController.text) > 21
                    ? '2'
                    : _groupSizeController.text,
                items: List.generate(20, (i) => (i + 2).toString()),
                onChanged: (value) {
                  _groupSizeController.text = value ?? '2';
                },
              ),
            ],

            // Price (if Paid)
            if (!_isFree) ...[
              const SizedBox(height: 20),
              AppTextField(
                controller: _priceController,
                label: _isGroupTicket ? 'Group Price' : 'Ticket Price',
                hint: 'N 0',
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                validator: (value) {
                  if (!_isFree && (value == null || value.isEmpty)) {
                    return 'Price is required';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Checkbox(
                    value: _transferFeesToGuest,
                    onChanged: (value) {
                      setState(() {
                        _transferFeesToGuest = value ?? false;
                      });
                    },
                    activeColor: AppTheme.primaryColor,
                  ),
                  Expanded(
                    child: Text(
                      'Transfer Fees To Guest',
                      style: AppTheme.bodyMedium,
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 20),

            // Sale Start Date
            _buildDateField(
              label: 'Sale Start Date',
              date: _saleStartDate,
              onTap: () async {
                final picked = await showDatePicker(
                  context: context,
                  initialDate: _saleStartDate ?? DateTime.now(),
                  firstDate: DateTime.now(),
                  lastDate: DateTime.now().add(const Duration(days: 365 * 2)),
                );
                if (picked != null) {
                  setState(() {
                    _saleStartDate = picked;
                  });
                }
              },
            ),
            const SizedBox(height: 20),

            // Sale End Date
            _buildDateField(
              label: 'Sale End Date',
              date: _saleEndDate,
              onTap: () async {
                final picked = await showDatePicker(
                  context: context,
                  initialDate: _saleEndDate ?? (_saleStartDate ?? DateTime.now()).add(const Duration(days: 30)),
                  firstDate: _saleStartDate ?? DateTime.now(),
                  lastDate: DateTime.now().add(const Duration(days: 365 * 2)),
                );
                if (picked != null) {
                  setState(() {
                    _saleEndDate = picked;
                  });
                }
              },
            ),
            const SizedBox(height: 32),

            // Action Buttons
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      side: BorderSide(color: AppTheme.borderColor, width: 1),
                    ),
                    child: Text(
                      'Cancel',
                      style: AppTheme.bodyMedium.copyWith(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  flex: 2,
                  child: ElevatedButton(
                    onPressed: _handleSave,
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      backgroundColor: AppTheme.primaryColor,
                    ),
                    child: Text(
                      _isEditing ? 'Update Ticket' : 'Add New Ticket',
                      style: AppTheme.bodyMedium.copyWith(
                        fontSize: 14,
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRadioOption({
    required bool value,
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 16),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor.withOpacity(0.1) : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? AppTheme.primaryColor : AppTheme.borderColor,
            width: isSelected ? 1.5 : 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected ? AppTheme.primaryColor : AppTheme.borderColor,
                  width: isSelected ? 1.5 : 1,
                ),
                color: Colors.white,
              ),
              child: isSelected
                  ? Center(
                      child: Container(
                        width: 10,
                        height: 10,
                        decoration: const BoxDecoration(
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
                fontSize: 14,
                fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                color: isSelected ? AppTheme.primaryColor : AppTheme.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFreePaidToggle() {
    return Row(
      children: [
        Expanded(
          child: _buildToggleButton(
            label: 'Free',
            isSelected: _isFree,
            onTap: () => setState(() => _isFree = true),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: _buildToggleButton(
            label: 'Paid',
            isSelected: !_isFree,
            onTap: () => setState(() => _isFree = false),
          ),
        ),
      ],
    );
  }

  Widget _buildToggleButton({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Center(
          child: Text(
            label,
            style: AppTheme.bodyMedium.copyWith(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: isSelected ? Colors.white : AppTheme.textPrimary,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDropdownField({
    required String label,
    required String? value,
    required List<String> items,
    required Function(String?) onChanged,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTheme.bodyMedium.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppTheme.borderColor, width: 1),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: value,
              isExpanded: true,
              items: items.map((String item) {
                return DropdownMenuItem<String>(
                  value: item,
                  child: Text(
                    item,
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.textPrimary,
                    ),
                  ),
                );
              }).toList(),
              onChanged: onChanged,
              hint: Text(
                'Select One',
                style: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDateField({
    required String label,
    required DateTime? date,
    required VoidCallback onTap,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppTheme.bodyMedium.copyWith(
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 8),
        GestureDetector(
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.borderColor, width: 1),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  date != null
                      ? DateFormat('MMM dd, yyyy').format(date)
                      : 'Select date',
                  style: AppTheme.bodyMedium.copyWith(
                    color: date != null ? AppTheme.textPrimary : AppTheme.textSecondary,
                  ),
                ),
                Icon(
                  Icons.calendar_today,
                  size: 20,
                  color: AppTheme.textSecondary,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
