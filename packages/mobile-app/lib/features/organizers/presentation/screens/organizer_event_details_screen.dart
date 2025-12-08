import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/community/presentation/screens/event_community_screen.dart';
import 'package:mobile_app/core/services/community_service.dart';
import 'package:mobile_app/core/services/ticket_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

class OrganizerEventDetailsScreen extends ConsumerStatefulWidget {
  final String eventId;

  const OrganizerEventDetailsScreen({
    super.key,
    required this.eventId,
  });

  @override
  ConsumerState<OrganizerEventDetailsScreen> createState() => _OrganizerEventDetailsScreenState();
}

class _OrganizerEventDetailsScreenState extends ConsumerState<OrganizerEventDetailsScreen> {
  final EventService _eventService = EventService();
  final ScrollController _scrollController = ScrollController();
  bool _isScrolledPastImage = false;
  bool _isLoading = true;
  bool _isUpdating = false;
  
  Map<String, dynamic>? _eventData;
  String _status = 'draft';
  int _communityMemberCount = 0;
  final TicketService _ticketService = TicketService();
  List<Map<String, dynamic>> _tickets = [];
  bool _isLoadingTickets = false;

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _loadEventDetails();
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _loadEventDetails() async {
    setState(() {
      _isLoading = true;
    });

    try {
      final eventData = await _eventService.getEventById(widget.eventId);
      
      // Also get community member count
      try {
        final communityService = CommunityService();
        _communityMemberCount = await communityService.getMemberCount(widget.eventId);
      } catch (e) {
        print('Error loading community count: $e');
      }

      // Load tickets
      _loadTickets();

      setState(() {
        _eventData = eventData;
        _status = eventData['status'] as String? ?? 'draft';
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
      });
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to load event: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
  }

  void _onScroll() {
    if (_scrollController.offset > 250 && !_isScrolledPastImage) {
      setState(() {
        _isScrolledPastImage = true;
      });
    } else if (_scrollController.offset <= 250 && _isScrolledPastImage) {
      setState(() {
        _isScrolledPastImage = false;
      });
    }
  }

  Future<void> _loadTickets() async {
    setState(() {
      _isLoadingTickets = true;
    });

    try {
      final tickets = await _ticketService.getEventTickets(widget.eventId);
      setState(() {
        _tickets = tickets;
        _isLoadingTickets = false;
      });
    } catch (e) {
      print('Error loading tickets: $e');
      setState(() {
        _isLoadingTickets = false;
      });
    }
  }

  bool _parseBoolean(dynamic value) {
    if (value == null) return false;
    if (value is bool) return value;
    if (value is int) return value == 1;
    if (value is String) {
      return value.toLowerCase() == 'true' || value == '1';
    }
    return false;
  }

  int _getSoldCount(Map<String, dynamic> ticket) {
    // Backend now returns sold_count directly
    if (ticket['sold_count'] != null) {
      final soldCount = ticket['sold_count'];
      if (soldCount is int) return soldCount;
      if (soldCount is num) return soldCount.toInt();
      if (soldCount is String) {
        return int.tryParse(soldCount) ?? 0;
      }
    }
    
    // Fallback: calculate from quantity and available
    final quantity = _parseInt(ticket['quantity']);
    final available = _parseInt(ticket['available']);
    
    if (quantity == null) {
      return 0; // Unlimited tickets - sold count comes from backend
    }
    
    // Sold = Total - Available
    return quantity - (available ?? 0);
  }

  Future<void> _handleUnpublish() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.visibility_off_rounded,
              color: AppTheme.warningColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Unpublish Event',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
        content: Text(
          'Are you sure you want to unpublish this event? It will no longer be visible to the public.',
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.warningColor,
              foregroundColor: Colors.white,
              elevation: 0,
            ),
            child: const Text('Unpublish'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() {
      _isUpdating = true;
    });

    try {
      await _eventService.updateEventStatus(widget.eventId, 'draft');
      
      setState(() {
        _status = 'draft';
        _isUpdating = false;
      });

      if (mounted) {
        MinimalToast.showSuccess(
          context,
          message: 'Event unpublished successfully',
          duration: const Duration(seconds: 2),
        );
      }
    } catch (e) {
      setState(() {
        _isUpdating = false;
      });

      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to unpublish event: ${e.toString()}',
          duration: const Duration(seconds: 2),
        );
      }
    }
  }

  Future<void> _handlePublish() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.visibility_rounded,
              color: AppTheme.primaryColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Publish Event',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
        content: Text(
          'Publish this event to make it visible to the public?',
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              elevation: 0,
            ),
            child: const Text('Publish'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() {
      _isUpdating = true;
    });

    try {
      await _eventService.updateEventStatus(widget.eventId, 'published');
      
      setState(() {
        _status = 'published';
        _isUpdating = false;
      });

      if (mounted) {
        MinimalToast.showSuccess(
          context,
          message: 'Event published successfully',
          duration: const Duration(seconds: 2),
        );
      }
    } catch (e) {
      setState(() {
        _isUpdating = false;
      });

      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to publish event: ${e.toString()}',
          duration: const Duration(seconds: 2),
        );
      }
    }
  }

  Future<void> _handleDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.delete_outline_rounded,
              color: AppTheme.errorColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Delete Event',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                  color: AppTheme.errorColor,
                ),
              ),
            ),
          ],
        ),
        content: Text(
          'Are you sure you want to delete this event? This action cannot be undone.',
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
              foregroundColor: Colors.white,
              elevation: 0,
            ),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() {
      _isUpdating = true;
    });

    try {
      await _eventService.deleteEvent(widget.eventId);
      
      if (mounted) {
        MinimalToast.showSuccess(
          context,
          message: 'Event deleted successfully',
          duration: const Duration(seconds: 2),
        );
        Navigator.of(context).pop(true); // Return true to indicate deletion
      }
    } catch (e) {
      setState(() {
        _isUpdating = false;
      });

      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to delete event: ${e.toString()}',
          duration: const Duration(seconds: 2),
        );
      }
    }
  }

  void _showManagementOptions() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: const BorderRadius.only(
            topLeft: Radius.circular(24),
            topRight: Radius.circular(24),
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle bar
            Container(
              width: 40,
              height: 4,
              margin: const EdgeInsets.only(bottom: 24),
              decoration: BoxDecoration(
                color: AppTheme.borderColor,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            // Options
            _buildManagementOption(
              icon: Icons.edit_rounded,
              title: 'Edit Event',
              subtitle: 'Update event details',
              isDestructive: false,
              onTap: () {
                Navigator.of(context).pop();
                // TODO: Navigate to edit event screen
                MinimalToast.showSuccess(
                  context,
                  message: 'Edit event feature coming soon',
                  duration: const Duration(seconds: 2),
                );
              },
            ),
            const SizedBox(height: 12),
            _buildManagementOption(
              icon: _status == 'published' ? Icons.visibility_off_rounded : Icons.visibility_rounded,
              title: _status == 'published' ? 'Unpublish Event' : 'Publish Event',
              subtitle: _status == 'published' 
                  ? 'Hide event from public' 
                  : 'Make event visible to public',
              isDestructive: false,
              onTap: () {
                Navigator.of(context).pop();
                if (_status == 'published') {
                  _handleUnpublish();
                } else {
                  _handlePublish();
                }
              },
            ),
            const SizedBox(height: 12),
            _buildManagementOption(
              icon: Icons.sms_rounded,
              title: 'Send Bulk SMS to Attendees',
              subtitle: 'Send messages to all event attendees',
              isDestructive: false,
              onTap: () {
                Navigator.of(context).pop();
                // TODO: Navigate to bulk SMS screen
                MinimalToast.showSuccess(
                  context,
                  message: 'Bulk SMS feature coming soon',
                  duration: const Duration(seconds: 2),
                );
              },
            ),
            const SizedBox(height: 12),
            _buildManagementOption(
              icon: Icons.analytics_outlined,
              title: 'View Analytics',
              subtitle: 'See event performance',
              isDestructive: false,
              onTap: () {
                Navigator.of(context).pop();
                // TODO: Navigate to analytics screen
                MinimalToast.showSuccess(
                  context,
                  message: 'Analytics feature coming soon',
                  duration: const Duration(seconds: 2),
                );
              },
            ),
            const SizedBox(height: 12),
            _buildManagementOption(
              icon: Icons.delete_outline_rounded,
              title: 'Delete Event',
              subtitle: 'Permanently remove event',
              isDestructive: true,
              onTap: () {
                Navigator.of(context).pop();
                _handleDelete();
              },
            ),
            SizedBox(height: MediaQuery.of(context).viewInsets.bottom),
          ],
        ),
      ),
    );
  }

  Widget _buildManagementOption({
    required IconData icon,
    required String title,
    required String subtitle,
    required bool isDestructive,
    required VoidCallback onTap,
  }) {
    final iconColor = isDestructive ? AppTheme.errorColor : AppTheme.textPrimary;
    final textColor = isDestructive ? AppTheme.errorColor : AppTheme.textPrimary;
    
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: AppTheme.borderColor,
            ),
          ),
          child: Row(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  icon,
                  color: iconColor,
                  size: 24,
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: AppTheme.bodyLarge.copyWith(
                        color: textColor,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Icon(
                Icons.chevron_right_rounded,
                color: AppTheme.textSecondary,
              ),
            ],
          ),
        ),
      ),
    );
  }

  double _calculateImageHeight(BuildContext context) {
    const double defaultAspectRatio = 16 / 9;
    const double minHeight = 250.0;
    const double maxHeight = 400.0;
    
    final double screenWidth = MediaQuery.of(context).size.width;
    double calculatedHeight = screenWidth / defaultAspectRatio;
    
    if (calculatedHeight < minHeight) {
      calculatedHeight = minHeight;
    } else if (calculatedHeight > maxHeight) {
      calculatedHeight = maxHeight;
    }
    
    return calculatedHeight;
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back),
            color: AppTheme.textPrimary,
            onPressed: () => Navigator.pop(context),
          ),
        ),
        body: const Center(
          child: CircularProgressIndicator(),
        ),
      );
    }

    if (_eventData == null) {
      return Scaffold(
        backgroundColor: Colors.white,
        appBar: AppBar(
          backgroundColor: Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: const Icon(Icons.arrow_back),
            color: AppTheme.textPrimary,
            onPressed: () => Navigator.pop(context),
          ),
        ),
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                Icons.error_outline,
                size: 64,
                color: AppTheme.errorColor,
              ),
              const SizedBox(height: 16),
              Text(
                'Failed to load event',
                style: AppTheme.heading3.copyWith(
                  color: AppTheme.textPrimary,
                ),
              ),
            ],
          ),
        ),
      );
    }

    final eventData = _eventData!;
    final startDate = EventMapper.parseDateTime(eventData['start_date']);
    final endDate = EventMapper.parseDateTime(eventData['end_date']);
    final dateFormat = DateFormat('d MMMM, yyyy');
    final dayFormat = DateFormat('EEEE');
    final timeFormat = DateFormat('h:mma');
    final fullAddress = (eventData['location_state'] as String? ?? '').isNotEmpty
        ? '${eventData['location_address']} ${eventData['location_city']}, ${eventData['location_state']}, ${eventData['location_country']}'
        : '${eventData['location_address']} ${eventData['location_city']}, ${eventData['location_country']}';

    return Scaffold(
      backgroundColor: Colors.white,
      body: Stack(
        children: [
          CustomScrollView(
            controller: _scrollController,
            slivers: [
              SliverAppBar(
                expandedHeight: _calculateImageHeight(context),
                pinned: true,
                floating: false,
                backgroundColor: Colors.white,
                elevation: 0,
                leading: IconButton(
                  icon: const Icon(Icons.arrow_back),
                  color: _isScrolledPastImage ? AppTheme.textPrimary : Colors.white,
                  onPressed: () => Navigator.pop(context),
                  padding: const EdgeInsets.all(8.0),
                ),
                leadingWidth: 48,
                title: Text(
                  'Event Details',
                  style: AppTheme.heading3.copyWith(
                    color: _isScrolledPastImage ? AppTheme.textPrimary : Colors.white,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                titleSpacing: 0,
                actions: [
                  if (_isUpdating)
                    Container(
                      margin: const EdgeInsets.all(8),
                      width: 48,
                      height: 48,
                      child: const Center(
                        child: SizedBox(
                          width: 24,
                          height: 24,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                      ),
                    )
                  else
                    Container(
                      margin: const EdgeInsets.all(8),
                      width: 48,
                      height: 48,
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.9),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: IconButton(
                        icon: const Icon(Icons.more_vert),
                        color: AppTheme.textPrimary,
                        onPressed: _showManagementOptions,
                        padding: EdgeInsets.zero,
                      ),
                    ),
                ],
                flexibleSpace: FlexibleSpaceBar(
                  background: ClipRRect(
                    borderRadius: const BorderRadius.only(
                      bottomLeft: Radius.circular(32),
                      bottomRight: Radius.circular(32),
                    ),
                    child: Container(
                      color: Colors.black,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          (eventData['cover_image_url'] as String? ?? '').isNotEmpty
                              ? CachedNetworkImage(
                                  imageUrl: eventData['cover_image_url'] as String,
                                  fit: BoxFit.cover,
                                  placeholder: (context, url) => Container(
                                    color: AppTheme.accentColor,
                                    child: const Center(
                                      child: CircularProgressIndicator(color: Colors.white),
                                    ),
                                  ),
                                  errorWidget: (context, url, error) => Container(
                                    color: AppTheme.accentColor,
                                    child: const Icon(
                                      Icons.event,
                                      size: 64,
                                      color: Colors.white,
                                    ),
                                  ),
                                )
                              : Container(
                                  color: AppTheme.accentColor,
                                  child: const Icon(
                                    Icons.event,
                                    size: 64,
                                    color: Colors.white,
                                  ),
                                ),
                          Container(
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topCenter,
                                end: Alignment.bottomCenter,
                                colors: [
                                  Colors.black.withOpacity(0.3),
                                  Colors.black.withOpacity(0.6),
                                ],
                              ),
                            ),
                          ),
                          // Status badge
                          Positioned(
                            top: 120,
                            right: 16,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                              decoration: BoxDecoration(
                                color: _status == 'published' 
                                    ? AppTheme.successColor.withOpacity(0.9)
                                    : AppTheme.warningColor.withOpacity(0.9),
                                borderRadius: BorderRadius.circular(20),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    _status == 'published' ? Icons.visibility_rounded : Icons.visibility_off_rounded,
                                    size: 14,
                                    color: Colors.white,
                                  ),
                                  const SizedBox(width: 4),
                                  Text(
                                    _status == 'published' ? 'Published' : 'Draft',
                                    style: AppTheme.bodySmall.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              SliverToBoxAdapter(
                child: Container(
                  decoration: const BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.only(
                      topLeft: Radius.circular(32),
                      topRight: Radius.circular(32),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const SizedBox(height: 24),
                      // Event Title
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: Text(
                          eventData['title'] as String,
                          style: AppTheme.heading2.copyWith(
                            color: AppTheme.accentColor,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                      ),
                      const SizedBox(height: 24),
                      // Date & Time Section
                      _buildInfoSection(
                        icon: Icons.calendar_today,
                        title: dateFormat.format(startDate),
                        subtitle: '${dayFormat.format(startDate)}, ${timeFormat.format(startDate)} - ${timeFormat.format(endDate)}',
                      ),
                      const SizedBox(height: 20),
                      // Location Section
                      _buildInfoSection(
                        icon: Icons.location_on,
                        title: eventData['venue'] as String? ?? '',
                        subtitle: fullAddress,
                      ),
                      const SizedBox(height: 20),
                      // Community Section
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: InkWell(
                          onTap: () {
                            Navigator.push(
                              context,
                              MaterialPageRoute(
                                builder: (context) => EventCommunityScreen(
                                  eventId: widget.eventId,
                                  eventTitle: eventData['title'] as String,
                                  initialMemberCount: _communityMemberCount,
                                ),
                              ),
                            );
                          },
                          borderRadius: BorderRadius.circular(12),
                          child: Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: AppTheme.primaryColor.withOpacity(0.05),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: AppTheme.primaryColor.withOpacity(0.2),
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 48,
                                  height: 48,
                                  decoration: BoxDecoration(
                                    color: AppTheme.primaryColor.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Icon(
                                    Icons.groups_rounded,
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
                                        'Event Community',
                                        style: AppTheme.bodyLarge.copyWith(
                                          color: AppTheme.textPrimary,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        '$_communityMemberCount members',
                                        style: AppTheme.bodySmall.copyWith(
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Icon(
                                  Icons.arrow_forward_rounded,
                                  color: AppTheme.primaryColor,
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 32),
                      // Tickets Section
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Event Tickets',
                              style: AppTheme.heading3.copyWith(
                                color: AppTheme.accentColor,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 16),
                            if (_isLoadingTickets)
                              const Center(
                                child: Padding(
                                  padding: EdgeInsets.all(24.0),
                                  child: CircularProgressIndicator(),
                                ),
                              )
                            else if (_tickets.isEmpty)
                              Container(
                                padding: const EdgeInsets.all(24),
                                decoration: BoxDecoration(
                                  color: AppTheme.surfaceColor,
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Center(
                                  child: Column(
                                    children: [
                                      Icon(
                                        Icons.confirmation_number_outlined,
                                        size: 48,
                                        color: AppTheme.textSecondary.withOpacity(0.5),
                                      ),
                                      const SizedBox(height: 12),
                                      Text(
                                        'No tickets available',
                                        style: AppTheme.bodyMedium.copyWith(
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              )
                            else
                              ..._tickets.map((ticket) => _buildTicketCard(ticket)),
                          ],
                        ),
                      ),
                      const SizedBox(height: 32),
                      // About the Event Section
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'About the Event',
                              style: AppTheme.heading3.copyWith(
                                color: AppTheme.accentColor,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                            const SizedBox(height: 12),
                            Text(
                              eventData['description'] as String? ?? '',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textPrimary,
                                height: 1.6,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 32),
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

  Widget _buildInfoSection({
    required IconData icon,
    required String title,
    required String subtitle,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AppTheme.primaryColor.withOpacity(0.05),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              icon,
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
                  title,
                  style: AppTheme.bodyLarge.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: AppTheme.bodySmall.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  double _parsePrice(dynamic value) {
    if (value == null) return 0.0;
    if (value is num) return value.toDouble();
    if (value is String) {
      return double.tryParse(value) ?? 0.0;
    }
    return 0.0;
  }

  int? _parseInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) {
      return int.tryParse(value);
    }
    return null;
  }

  Widget _buildTicketCard(Map<String, dynamic> ticket) {
    final typeName = ticket['type_name'] as String? ?? 'Ticket';
    final price = _parsePrice(ticket['price']);
    final quantity = _parseInt(ticket['quantity']);
    final available = _parseInt(ticket['available']);
    final isGroupTicket = _parseBoolean(ticket['is_group_ticket']);
    final groupSize = _parseInt(ticket['group_size']);
    final soldCount = _getSoldCount(ticket);
    final isUnlimited = quantity == null;
    
    final priceFormat = NumberFormat.currency(
      symbol: '₦',
      decimalDigits: 0,
    );

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: AppTheme.borderColor,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Ticket Type and Price
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(
                          typeName,
                          style: AppTheme.bodyLarge.copyWith(
                            color: AppTheme.textPrimary,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (isGroupTicket) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: AppTheme.primaryColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              'Group',
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                                fontSize: 10,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                    if (isGroupTicket && groupSize != null) ...[
                      const SizedBox(height: 4),
                      Text(
                        'Group of $groupSize',
                        style: AppTheme.bodySmall.copyWith(
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              Text(
                priceFormat.format(price),
                style: AppTheme.bodyLarge.copyWith(
                  color: AppTheme.primaryColor,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // Sales Information
          Row(
            children: [
              Expanded(
                child: _buildTicketStat(
                  label: 'Sold',
                  value: soldCount.toString(),
                  icon: Icons.shopping_cart_outlined,
                  color: AppTheme.successColor,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _buildTicketStat(
                  label: isUnlimited ? 'Available' : 'Remaining',
                  value: isUnlimited ? '∞' : (available?.toString() ?? '0'),
                  icon: Icons.inventory_2_outlined,
                  color: AppTheme.primaryColor,
                ),
              ),
              if (!isUnlimited) ...[
                const SizedBox(width: 12),
                Expanded(
                  child: _buildTicketStat(
                    label: 'Total',
                    value: quantity.toString(),
                    icon: Icons.confirmation_number_outlined,
                    color: AppTheme.textSecondary,
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildTicketStat({
    required String label,
    required String value,
    required IconData icon,
    required Color color,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withOpacity(0.05),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        children: [
          Icon(
            icon,
            size: 20,
            color: color,
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: AppTheme.bodyLarge.copyWith(
              color: color,
              fontWeight: FontWeight.bold,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            label,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}

