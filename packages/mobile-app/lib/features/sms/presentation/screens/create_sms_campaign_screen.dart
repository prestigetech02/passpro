import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/sms_service.dart';
import 'package:mobile_app/core/services/organizer_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:intl/intl.dart';

class CreateSmsCampaignScreen extends ConsumerStatefulWidget {
  const CreateSmsCampaignScreen({super.key});

  @override
  ConsumerState<CreateSmsCampaignScreen> createState() => _CreateSmsCampaignScreenState();
}

class _CreateSmsCampaignScreenState extends ConsumerState<CreateSmsCampaignScreen> {
  final SmsService _smsService = SmsService();
  final OrganizerService _organizerService = OrganizerService();
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _messageController = TextEditingController();

  List<Map<String, dynamic>> _events = [];
  Map<String, dynamic>? _selectedEvent;
  String _recipientType = 'purchased';
  DateTime? _scheduledDate;
  TimeOfDay? _scheduledTime;
  bool _isLoading = false;
  bool _isLoadingEvents = true;

  @override
  void initState() {
    super.initState();
    _loadEvents();
  }

  Future<void> _loadEvents() async {
    try {
      final events = await _organizerService.getMyEvents();
      setState(() {
        _events = events;
        _isLoadingEvents = false;
      });
    } catch (e) {
      setState(() {
        _isLoadingEvents = false;
      });
      if (mounted) {
        MinimalToast.showError(context, message: 'Failed to load events');
      }
    }
  }

  Future<void> _selectDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) {
      setState(() {
        _scheduledDate = picked;
      });
    }
  }

  Future<void> _selectTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.now(),
    );
    if (picked != null) {
      setState(() {
        _scheduledTime = picked;
      });
    }
  }

  Future<void> _createCampaign() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedEvent == null) {
      MinimalToast.showError(context, message: 'Please select an event');
      return;
    }

    setState(() {
      _isLoading = true;
    });

    try {
      DateTime? scheduledAt;
      if (_scheduledDate != null && _scheduledTime != null) {
        scheduledAt = DateTime(
          _scheduledDate!.year,
          _scheduledDate!.month,
          _scheduledDate!.day,
          _scheduledTime!.hour,
          _scheduledTime!.minute,
        );
      }

      await _smsService.createCampaign(
        eventId: _selectedEvent!['id'] as String,
        name: _nameController.text.trim(),
        message: _messageController.text.trim(),
        recipientType: _recipientType,
        scheduledAt: scheduledAt,
      );

      if (mounted) {
        MinimalToast.showSuccess(context, message: 'Campaign created successfully');
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) {
        MinimalToast.showError(context, message: 'Failed to create campaign: ${e.toString()}');
      }
    } finally {
      if (mounted) {
        setState(() {
          _isLoading = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _messageController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Create SMS Campaign',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: _isLoadingEvents
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: SingleChildScrollView(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Event Selection
                    Text(
                      'Select Event',
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    DropdownButtonFormField<Map<String, dynamic>>(
                      value: _selectedEvent,
                      decoration: InputDecoration(
                        hintText: 'Choose an event',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      items: _events.map((event) {
                        return DropdownMenuItem<Map<String, dynamic>>(
                          value: event,
                          child: Text(
                            event['title'] as String? ?? 'Untitled Event',
                            style: AppTheme.bodyMedium,
                          ),
                        );
                      }).toList(),
                      onChanged: (value) {
                        setState(() {
                          _selectedEvent = value;
                        });
                      },
                      validator: (value) {
                        if (value == null) {
                          return 'Please select an event';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 24),

                    // Campaign Name
                    Text(
                      'Campaign Name',
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextFormField(
                      controller: _nameController,
                      decoration: InputDecoration(
                        hintText: 'e.g., Event Reminder',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) {
                          return 'Please enter a campaign name';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 24),

                    // Recipient Type
                    Text(
                      'Recipients',
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(
                          value: 'purchased',
                          label: Text('Purchased'),
                        ),
                        ButtonSegment(
                          value: 'bookmarked',
                          label: Text('Bookmarked'),
                        ),
                        ButtonSegment(
                          value: 'all',
                          label: Text('All'),
                        ),
                      ],
                      selected: {_recipientType},
                      onSelectionChanged: (Set<String> newSelection) {
                        setState(() {
                          _recipientType = newSelection.first;
                        });
                      },
                    ),
                    const SizedBox(height: 24),

                    // Message
                    Text(
                      'Message',
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextFormField(
                      controller: _messageController,
                      maxLines: 5,
                      decoration: InputDecoration(
                        hintText: 'Enter your message here...',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) {
                          return 'Please enter a message';
                        }
                        if (value.length > 160) {
                          return 'Message is too long (max 160 characters)';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 8),
                    Text(
                      '${_messageController.text.length}/160 characters',
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                    const SizedBox(height: 24),

                    // Schedule (Optional)
                    Text(
                      'Schedule (Optional)',
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.w600,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: _selectDate,
                            icon: const Icon(Icons.calendar_today),
                            label: Text(
                              _scheduledDate != null
                                  ? DateFormat('MMM d, y').format(_scheduledDate!)
                                  : 'Select Date',
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: _selectTime,
                            icon: const Icon(Icons.access_time),
                            label: Text(
                              _scheduledTime != null
                                  ? _scheduledTime!.format(context)
                                  : 'Select Time',
                            ),
                          ),
                        ),
                      ],
                    ),
                    if (_scheduledDate != null || _scheduledTime != null) ...[
                      const SizedBox(height: 8),
                      TextButton(
                        onPressed: () {
                          setState(() {
                            _scheduledDate = null;
                            _scheduledTime = null;
                          });
                        },
                        child: const Text('Clear Schedule'),
                      ),
                    ],
                    const SizedBox(height: 32),

                    // Create Button
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: _isLoading ? null : _createCampaign,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primaryColor,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: _isLoading
                            ? const SizedBox(
                                height: 20,
                                width: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                ),
                              )
                            : const Text(
                                'Create Campaign',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
    );
  }
}

