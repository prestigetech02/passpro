import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/shared/widgets/calendar_picker_bottom_sheet.dart';
import 'package:intl/intl.dart';

class FilterBottomSheet extends StatefulWidget {
  const FilterBottomSheet({super.key});

  @override
  State<FilterBottomSheet> createState() => _FilterBottomSheetState();
}

class _FilterBottomSheetState extends State<FilterBottomSheet> {
  // Category selection
  final List<Map<String, dynamic>> _categories = [
    {'label': 'Sports', 'icon': Icons.sports_basketball, 'selected': true},
    {'label': 'Music', 'icon': Icons.music_note, 'selected': false},
    {'label': 'Art', 'icon': Icons.palette, 'selected': true},
    {'label': 'Food', 'icon': Icons.restaurant, 'selected': false},
  ];

  // Date selection
  String _selectedDate = 'Tomorrow'; // 'Today', 'Tomorrow', 'This week', 'This month'
  DateTime? _selectedCalendarDate;

  // Price range
  double _minPrice = 20.0;
  double _maxPrice = 120.0;
  final double _minPriceLimit = 0.0;
  final double _maxPriceLimit = 200.0;

  // Location
  String _location = 'New York, USA';

  void _toggleCategory(int index) {
    setState(() {
      _categories[index]['selected'] = !_categories[index]['selected'];
    });
  }

  void _selectDate(String date) {
    setState(() {
      _selectedDate = date;
      // Clear calendar date when selecting preset dates
      if (date != 'Custom') {
        _selectedCalendarDate = null;
      }
    });
  }

  void _onCalendarDateSelected(DateTime date) {
    setState(() {
      _selectedDate = 'Custom';
      _selectedCalendarDate = date;
    });
  }

  void _showCalendarPicker() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          bottom: MediaQuery.of(context).viewInsets.bottom,
        ),
        child: CalendarPickerBottomSheet(
          initialSelectedDate: _selectedCalendarDate,
          onDateSelected: _onCalendarDateSelected,
        ),
      ),
    );
  }

  void _resetFilters() {
    setState(() {
      // Reset categories
      for (var category in _categories) {
        category['selected'] = false;
      }
      // Reset date
      _selectedDate = 'Today';
      _selectedCalendarDate = null;
      // Reset price
      _minPrice = 0.0;
      _maxPrice = 200.0;
      // Reset location
      _location = 'New York, USA';
    });
  }

  void _applyFilters() {
    Navigator.pop(context);
    // TODO: Apply filters and update event list
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Filters applied!'),
        duration: Duration(seconds: 1),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: Radius.circular(24),
          topRight: Radius.circular(24),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Handle bar
          Center(
            child: Container(
              margin: const EdgeInsets.only(top: 12, bottom: 8),
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: AppTheme.textSecondary.withOpacity(0.3),
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          ),
          // Header
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
            child: Text(
              'Filter',
              style: AppTheme.heading2.copyWith(
                color: AppTheme.textPrimary,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
          // Content
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Categories Section
                  _buildSectionTitle('Categories'),
                  const SizedBox(height: 16),
                  SizedBox(
                    height: 80,
                    child: ListView.builder(
                      scrollDirection: Axis.horizontal,
                      itemCount: _categories.length,
                      itemBuilder: (context, index) {
                        final category = _categories[index];
                        final isSelected = category['selected'] as bool;
                        return Container(
                          margin: EdgeInsets.only(
                            right: index < _categories.length - 1 ? 12 : 0,
                          ),
                          child: _buildCategoryChip(
                            label: category['label'] as String,
                            icon: category['icon'] as IconData,
                            isSelected: isSelected,
                            onTap: () => _toggleCategory(index),
                          ),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 32),
                  // Time & Date Section
                  _buildSectionTitle('Time & Date'),
                  const SizedBox(height: 16),
                  // Date Selection Buttons
                  Row(
                    children: [
                      Expanded(
                        child: _buildDateButton('Today', _selectedDate == 'Today'),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildDateButton('Tomorrow', _selectedDate == 'Tomorrow'),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildDateButton('This week', _selectedDate == 'This week'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  // This month and Choose from calendar buttons
                  Row(
                    children: [
                      // This month button with fixed width (similar to "This week")
                      Flexible(
                        flex: 1,
                        child: _buildDateButton('This month', _selectedDate == 'This month'),
                      ),
                      const SizedBox(width: 12),
                      // Choose from calendar takes remaining space (2x flex)
                      Flexible(
                        flex: 2,
                        child: _buildCalendarButton(),
                      ),
                    ],
                  ),
                  const SizedBox(height: 32),
                  // Location Section
                  _buildSectionTitle('Location'),
                  const SizedBox(height: 16),
                  _buildLocationField(),
                  const SizedBox(height: 32),
                  // Price Range Section
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _buildSectionTitle('Select price range'),
                      Text(
                        '\$${_minPrice.toInt()}-\$${_maxPrice.toInt()}',
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.primaryColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  _buildPriceRangeSlider(),
                  const SizedBox(height: 32),
                ],
              ),
            ),
          ),
          // Action Buttons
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
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: _resetFilters,
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      side: BorderSide(color: AppTheme.borderColor),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: Text(
                      'Reset',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: ElevatedButton(
                    onPressed: _applyFilters,
                    style: ElevatedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      backgroundColor: AppTheme.primaryColor,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: Text(
                      'Apply',
                      style: AppTheme.bodyMedium.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle(String title) {
    return Text(
      title,
      style: AppTheme.bodyMedium.copyWith(
        fontSize: 15,
        color: AppTheme.textPrimary,
        fontWeight: FontWeight.w500,
      ),
    );
  }

  Widget _buildCategoryChip({
    required String label,
    required IconData icon,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 80,
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor : AppTheme.surfaceColor,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              color: isSelected ? Colors.white : AppTheme.textSecondary,
              size: 24,
            ),
            const SizedBox(height: 8),
            Text(
              label,
              style: AppTheme.bodySmall.copyWith(
                color: isSelected ? Colors.white : AppTheme.textSecondary,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDateButton(String label, bool isSelected) {
    return GestureDetector(
      onTap: () => _selectDate(label),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? AppTheme.primaryColor : AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Center(
          child: Text(
            label,
            style: AppTheme.bodyMedium.copyWith(
              color: isSelected ? Colors.white : AppTheme.textPrimary,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildCalendarButton() {
    final isSelected = _selectedDate == 'Custom';
    final displayText = _selectedCalendarDate != null
        ? DateFormat('MMM d, yyyy').format(_selectedCalendarDate!)
        : 'Calendar';

    return GestureDetector(
      onTap: _showCalendarPicker,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor : Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? AppTheme.primaryColor : AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Row(
          children: [
            Icon(
              Icons.calendar_today,
              color: isSelected ? Colors.white : AppTheme.primaryColor,
              size: 20,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                displayText,
                style: AppTheme.bodyMedium.copyWith(
                  color: isSelected ? Colors.white : AppTheme.textPrimary,
                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                ),
              ),
            ),
            Icon(
              Icons.arrow_forward_ios,
              color: isSelected ? Colors.white : AppTheme.primaryColor,
              size: 16,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLocationField() {
    return GestureDetector(
      onTap: () {
        // TODO: Show location picker
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Location picker coming soon')),
        );
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppTheme.borderColor, width: 1),
        ),
        child: Row(
          children: [
            Icon(
              Icons.location_on,
              color: AppTheme.primaryColor,
              size: 20,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                _location.isEmpty ? 'Select location' : _location,
                style: AppTheme.bodyMedium.copyWith(
                  color: _location.isEmpty ? AppTheme.textSecondary : AppTheme.textPrimary,
                ),
              ),
            ),
            Icon(
              Icons.arrow_forward_ios,
              color: AppTheme.primaryColor,
              size: 16,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPriceRangeSlider() {
    return Column(
      children: [
        // Slider
        RangeSlider(
          values: RangeValues(_minPrice, _maxPrice),
          min: _minPriceLimit,
          max: _maxPriceLimit,
          divisions: 20,
          activeColor: AppTheme.primaryColor,
          inactiveColor: AppTheme.surfaceColor,
          onChanged: (RangeValues values) {
            setState(() {
              _minPrice = values.start;
              _maxPrice = values.end;
            });
          },
        ),
        // Price labels
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              '\$${_minPriceLimit.toInt()}',
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            Text(
              '\$${_maxPriceLimit.toInt()}',
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

