import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/create_event_provider.dart';
import 'package:mobile_app/core/services/category_service.dart';
import 'package:mobile_app/shared/widgets/app_text_field.dart';
import 'package:mobile_app/features/events/presentation/screens/create_event/widgets/promotion_plan_bottom_sheet.dart';

class Step1EventDetailsScreen extends ConsumerStatefulWidget {
  const Step1EventDetailsScreen({super.key});

  @override
  ConsumerState<Step1EventDetailsScreen> createState() => _Step1EventDetailsScreenState();
}

class _Step1EventDetailsScreenState extends ConsumerState<Step1EventDetailsScreen> {
  final _formKey = GlobalKey<FormState>();
  final _eventNameController = TextEditingController();
  final _eventDescriptionController = TextEditingController();
  final _eventLocationController = TextEditingController();
  final _eventCityController = TextEditingController();
  final _eventStateController = TextEditingController();
  final _eventCountryController = TextEditingController();
  final _locationTipsController = TextEditingController();
  
  final ImagePicker _imagePicker = ImagePicker();
  final CategoryService _categoryService = CategoryService();
  bool _isLoadingCategories = false;
  List<Map<String, dynamic>> _availableCategories = [];

  @override
  void initState() {
    super.initState();
    _loadCategories();
    _loadExistingData();
  }

  void _loadExistingData() {
    final state = ref.read(createEventProvider);
    _eventNameController.text = state.eventName;
    _eventDescriptionController.text = state.eventDescription;
    _eventLocationController.text = state.eventLocation;
    _eventCityController.text = state.eventCity;
    _eventStateController.text = state.eventState;
    _eventCountryController.text = state.eventCountry;
    _locationTipsController.text = state.locationTips;
  }

  Future<void> _loadCategories() async {
    setState(() {
      _isLoadingCategories = true;
    });
    
    try {
      final categories = await _categoryService.getCategories();
      setState(() {
        _availableCategories = categories;
      });
    } catch (e) {
      // If categories fail to load, show empty list
      setState(() {
        _availableCategories = [];
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load categories. Please try again.'),
            backgroundColor: AppTheme.errorColor,
            action: SnackBarAction(
              label: 'Retry',
              textColor: Colors.white,
              onPressed: _loadCategories,
            ),
          ),
        );
      }
    } finally {
      setState(() {
        _isLoadingCategories = false;
      });
    }
  }

  @override
  void dispose() {
    _eventNameController.dispose();
    _eventDescriptionController.dispose();
    _eventLocationController.dispose();
    _eventCityController.dispose();
    _eventStateController.dispose();
    _eventCountryController.dispose();
    _locationTipsController.dispose();
    super.dispose();
  }

  Future<void> _pickCoverPhoto() async {
    try {
      final XFile? image = await _imagePicker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1280,
        maxHeight: 1024,
        imageQuality: 85,
      );

      if (image != null) {
        ref.read(createEventProvider.notifier).updateCoverPhoto(File(image.path));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to pick image: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
  }

  Future<void> _selectDate(
    BuildContext context,
    bool isStartDate,
  ) async {
    final state = ref.read(createEventProvider);
    final initialDate = isStartDate
        ? state.startDate ?? DateTime.now()
        : state.endDate ?? DateTime.now().add(const Duration(days: 1));

    final pickedDate = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365 * 2)),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: ColorScheme.light(
              primary: AppTheme.primaryColor,
            ),
          ),
          child: child!,
        );
      },
    );

    if (pickedDate != null) {
      if (isStartDate) {
        ref.read(createEventProvider.notifier).updateStartDate(pickedDate);
      } else {
        ref.read(createEventProvider.notifier).updateEndDate(pickedDate);
      }
    }
  }

  Future<void> _selectTime(
    BuildContext context,
    bool isStartTime,
  ) async {
    final state = ref.read(createEventProvider);
    final initialTime = isStartTime
        ? state.startTime ?? const TimeOfDay(hour: 9, minute: 0)
        : state.endTime ?? const TimeOfDay(hour: 17, minute: 0);

    final pickedTime = await showTimePicker(
      context: context,
      initialTime: initialTime,
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: ColorScheme.light(
              primary: AppTheme.primaryColor,
            ),
          ),
          child: child!,
        );
      },
    );

    if (pickedTime != null) {
      if (isStartTime) {
        ref.read(createEventProvider.notifier).updateStartTime(pickedTime);
      } else {
        ref.read(createEventProvider.notifier).updateEndTime(pickedTime);
      }
    }
  }

  String _formatDate(DateTime? date) {
    if (date == null) return '';
    return '${date.day}/${date.month}/${date.year}';
  }

  String _formatTime(TimeOfDay? time) {
    if (time == null) return '';
    return '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final createEventState = ref.watch(createEventProvider);

    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Section Title
            Text(
              'Overview',
              style: AppTheme.heading2.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
            const SizedBox(height: 24),

            // Event Name
            Text(
              'Event Name',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            AppTextField(
              controller: _eventNameController,
              label: '',
              hint: 'Type Your Event Name Here',
              onChanged: (value) {
                ref.read(createEventProvider.notifier).updateEventName(value);
              },
            ),
            const SizedBox(height: 20),

            // Promotion Plan Selection
            Text(
              'Promotion Plan',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            GestureDetector(
              onTap: () {
                PromotionPlanBottomSheet.show(
                  context: context,
                  selectedPlanId: createEventState.promotionPlan,
                  onPlanSelected: (plan) {
                    ref.read(createEventProvider.notifier).updatePromotionPlan(plan['id'] as String);
                  },
                );
              },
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
                      createEventState.promotionPlan != null
                          ? 'Promotion plan selected'
                          : 'Select promotion plan',
                      style: AppTheme.bodyMedium.copyWith(
                        color: createEventState.promotionPlan != null
                            ? AppTheme.textPrimary
                            : AppTheme.textSecondary,
                      ),
                    ),
                    Icon(
                      Icons.arrow_forward_ios,
                      size: 16,
                      color: AppTheme.textSecondary,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),

            // Event Description
            Text(
              'Event Description',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            AppTextField(
              controller: _eventDescriptionController,
              label: '',
              hint: 'Type Your Event Description Here',
              maxLines: 5,
              onChanged: (value) {
                ref.read(createEventProvider.notifier).updateEventDescription(value);
              },
            ),
            const SizedBox(height: 20),

            // Event Type
            Text(
              'Event Type',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _buildDropdownField(
              value: createEventState.eventType,
              items: const ['Physical', 'Virtual'],
              onChanged: (value) {
                if (value != null) {
                  ref.read(createEventProvider.notifier).updateEventType(value.toLowerCase());
                }
              },
            ),
            const SizedBox(height: 20),

            // Event Location (Address)
            Text(
              'Event Address',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            AppTextField(
              controller: _eventLocationController,
              label: '',
              hint: 'Type Your Event Address Here',
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Event address is required';
                }
                return null;
              },
              onChanged: (value) {
                ref.read(createEventProvider.notifier).updateEventLocation(value);
              },
            ),
            const SizedBox(height: 20),

            // City, State, Country (Row layout)
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Town / City',
                        style: AppTheme.bodyMedium.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 8),
                      AppTextField(
                        controller: _eventCityController,
                        label: '',
                        hint: 'City',
                        validator: (value) {
                          if (value == null || value.trim().isEmpty) {
                            return 'Required';
                          }
                          return null;
                        },
                        onChanged: (value) {
                          ref.read(createEventProvider.notifier).updateEventCity(value);
                        },
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'State',
                        style: AppTheme.bodyMedium.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: 8),
                      AppTextField(
                        controller: _eventStateController,
                        label: '',
                        hint: 'State',
                        validator: (value) {
                          if (value == null || value.trim().isEmpty) {
                            return 'Required';
                          }
                          return null;
                        },
                        onChanged: (value) {
                          ref.read(createEventProvider.notifier).updateEventState(value);
                        },
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // Country
            Text(
              'Country',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            AppTextField(
              controller: _eventCountryController,
              label: '',
              hint: 'Type Your Country Here',
              validator: (value) {
                if (value == null || value.trim().isEmpty) {
                  return 'Country is required';
                }
                return null;
              },
              onChanged: (value) {
                ref.read(createEventProvider.notifier).updateEventCountry(value);
              },
            ),
            const SizedBox(height: 20),

            // Event Category
            Text(
              'Event Category',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            _buildCategoryDropdown(_availableCategories),
            const SizedBox(height: 20),

            // Location Tips
            Text(
              'Location Tips',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            AppTextField(
              controller: _locationTipsController,
              label: '',
              hint: 'Type Your Location Tips Here',
              maxLines: 3,
              onChanged: (value) {
                ref.read(createEventProvider.notifier).updateLocationTips(value);
              },
            ),
            const SizedBox(height: 20),

            // Start Date & Time
            Text(
              'Start Date',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _buildDateField(
                    label: 'Date',
                    value: createEventState.startDate != null
                        ? _formatDate(createEventState.startDate)
                        : null,
                    onTap: () => _selectDate(context, true),
                    icon: Icons.calendar_today,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _buildDateField(
                    label: 'Time',
                    value: createEventState.startTime != null
                        ? _formatTime(createEventState.startTime)
                        : null,
                    onTap: () => _selectTime(context, true),
                    icon: Icons.access_time,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),

            // End Date & Time
            Text(
              'End Date',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _buildDateField(
                    label: 'Date',
                    value: createEventState.endDate != null
                        ? _formatDate(createEventState.endDate)
                        : null,
                    onTap: () => _selectDate(context, false),
                    icon: Icons.calendar_today,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _buildDateField(
                    label: 'Time',
                    value: createEventState.endTime != null
                        ? _formatTime(createEventState.endTime)
                        : null,
                    onTap: () => _selectTime(context, false),
                    icon: Icons.access_time,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 32),

            // Cover Photo Upload
            Text(
              'Upload Cover Photo',
              style: AppTheme.bodyMedium.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Supported Files: Png, Jpg.\nJpg Image Will Be Resized into 1280x1024 Px',
              style: AppTheme.bodySmall.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 12),
            _buildCoverPhotoUpload(createEventState.coverPhoto),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }


  Widget _buildDropdownField({
    required String? value,
    required List<String> items,
    required Function(String?) onChanged,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderColor, width: 1),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: value?.toLowerCase() == 'physical' ? 'Physical' : value?.toLowerCase() == 'virtual' ? 'Virtual' : null,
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
    );
  }

  Widget _buildCategoryDropdown(List<Map<String, dynamic>> categories) {
    final createEventState = ref.watch(createEventProvider);
    
    // Convert category IDs to strings (handle UUID strings from database)
    String? categoryIdToString(dynamic id) {
      if (id == null) return null;
      return id.toString();
    }
    
    // Find valid category ID that exists in the list (UUID comparison as strings)
    String? validCategoryId;
    if (createEventState.eventCategoryId != null) {
      final currentIdStr = createEventState.eventCategoryId!;
      final exists = categories.any((cat) => 
        categoryIdToString(cat['id']) == currentIdStr
      );
      validCategoryId = exists ? currentIdStr : null;
    }
    
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderColor, width: 1),
      ),
      child: DropdownButtonHideUnderline(
        child: _isLoadingCategories
            ? Padding(
                padding: const EdgeInsets.symmetric(vertical: 16),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(AppTheme.primaryColor),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Text(
                      'Loading categories...',
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              )
            : categories.isEmpty
                ? Padding(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            'No categories available',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ),
                        TextButton(
                          onPressed: _loadCategories,
                          child: Text(
                            'Retry',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.primaryColor,
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                : DropdownButton<String>(
                    value: validCategoryId,
                    isExpanded: true,
                    items: categories.map((category) {
                      final categoryId = categoryIdToString(category['id']);
                      return DropdownMenuItem<String>(
                        value: categoryId,
                        child: Text(
                          category['name'] as String? ?? '',
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      );
                    }).toList(),
                    onChanged: (value) {
                      ref.read(createEventProvider.notifier).updateEventCategory(value);
                    },
                    hint: Text(
                      'Select Category',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ),
      ),
    );
  }

  Widget _buildDateField({
    required String label,
    required String? value,
    required VoidCallback onTap,
    required IconData icon,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppTheme.borderColor, width: 1),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              color: AppTheme.textSecondary,
              size: 20,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                value ?? label,
                style: AppTheme.bodyMedium.copyWith(
                  color: value != null ? AppTheme.textPrimary : AppTheme.textSecondary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildCoverPhotoUpload(File? coverPhoto) {
    return GestureDetector(
      onTap: _pickCoverPhoto,
      child: Container(
        height: 200,
        width: double.infinity,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: coverPhoto != null
            ? Stack(
                fit: StackFit.expand,
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: Image.file(
                      coverPhoto,
                      fit: BoxFit.cover,
                    ),
                  ),
                  Positioned(
                    top: 8,
                    right: 8,
                    child: IconButton(
                      icon: const Icon(Icons.close, color: Colors.white),
                      onPressed: () {
                        ref.read(createEventProvider.notifier).updateCoverPhoto(null);
                      },
                    ),
                  ),
                ],
              )
            : Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.add_photo_alternate_outlined,
                      size: 48,
                      color: AppTheme.textSecondary.withOpacity(0.5),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Click to upload cover photo',
                      style: AppTheme.bodyMedium.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
      ),
    );
  }
}