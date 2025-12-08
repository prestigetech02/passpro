import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:intl/intl.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/organizers_provider.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_event_details_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/create_event/create_event_wizard_screen.dart';
import 'package:mobile_app/shared/widgets/calendar_picker_bottom_sheet.dart';

class MyEventsScreen extends ConsumerStatefulWidget {
  const MyEventsScreen({super.key});

  @override
  ConsumerState<MyEventsScreen> createState() => _MyEventsScreenState();
}

class _MyEventsScreenState extends ConsumerState<MyEventsScreen> {
  final ScrollController _scrollController = ScrollController();
  final TextEditingController _searchController = TextEditingController();

  // Filter state
  String _searchQuery = '';
  DateTime? _selectedDate;
  bool? _isFree; // null = all, true = free only, false = paid only
  bool? _isFeatured; // null = all, true = featured only, false = not featured
  int _activeFilterCount = 0;

  @override
  void initState() {
    super.initState();
    _searchController.addListener(_onSearchChanged);
    _updateFilterCount();
    Future.microtask(() => ref.read(organizersProvider.notifier).loadMyEvents());
  }

  @override
  void dispose() {
    _searchController.removeListener(_onSearchChanged);
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
    });
  }

  void _updateFilterCount() {
    int count = 0;
    if (_selectedDate != null) count++;
    if (_isFree != null) count++;
    if (_isFeatured != null) count++;
    setState(() {
      _activeFilterCount = count;
    });
  }

  List<Map<String, dynamic>> _getFilteredEvents(List<Map<String, dynamic>> events) {
    return events.where((event) {
      // Search filter
      if (_searchQuery.isNotEmpty) {
        final title = (event['title'] as String? ?? '').toLowerCase();
        final venue = (event['venue'] as String? ?? '').toLowerCase();
        final city = (event['city'] as String? ?? '').toLowerCase();
        final state = (event['state'] as String? ?? '').toLowerCase();
        
        if (!title.contains(_searchQuery) &&
            !venue.contains(_searchQuery) &&
            !city.contains(_searchQuery) &&
            !state.contains(_searchQuery)) {
          return false;
        }
      }

      // Date filter
      if (_selectedDate != null) {
        final eventDate = event['startDate'] as DateTime;
        final selectedDate = _selectedDate!;
        if (eventDate.year != selectedDate.year ||
            eventDate.month != selectedDate.month ||
            eventDate.day != selectedDate.day) {
          return false;
        }
      }

      // Free/Paid filter
      if (_isFree != null) {
        final eventIsFree = _parseBoolean(event['is_free']);
        if (eventIsFree != _isFree) {
          return false;
        }
      }

      // Featured filter
      if (_isFeatured != null) {
        final eventIsFeatured = _parseBoolean(event['is_featured']);
        if (eventIsFeatured != _isFeatured) {
          return false;
        }
      }

      return true;
    }).toList();
  }


  /// Navigate to organizer event details screen
  void _navigateToEventDetails(BuildContext context, String eventId) {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => OrganizerEventDetailsScreen(
          eventId: eventId,
        ),
      ),
    ).then((deleted) {
      // Refresh events if event was deleted
      if (deleted == true) {
        ref.read(organizersProvider.notifier).loadMyEvents();
      }
    });
  }

  void _showFilterBottomSheet() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (context) => _OrganizerEventFilterBottomSheet(
        selectedDate: _selectedDate,
        isFree: _isFree,
        isFeatured: _isFeatured,
        onDateSelected: (date) {
          setState(() {
            _selectedDate = date;
            _updateFilterCount();
          });
        },
        onFreeChanged: (isFree) {
          setState(() {
            _isFree = isFree;
            _updateFilterCount();
          });
        },
        onFeaturedChanged: (featured) {
          setState(() {
            _isFeatured = featured;
            _updateFilterCount();
          });
        },
        onReset: () {
          setState(() {
            _selectedDate = null;
            _isFree = null;
            _isFeatured = null;
            _updateFilterCount();
          });
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final organizersState = ref.watch(organizersProvider);
    final allEvents = organizersState.myEvents
        .map((e) => EventMapper.mapToUpcomingEvent(e))
        .toList();
    final filteredEvents = _getFilteredEvents(allEvents);

    return Scaffold(
      backgroundColor: const Color(0xFFF9F9FC),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        title: Text(
          'My Events',
          style: AppTheme.heading2.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_circle_outline),
            color: AppTheme.primaryColor,
            onPressed: () {
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => const CreateEventWizardScreen(),
                ),
              ).then((_) {
                // Refresh events after returning
                ref.read(organizersProvider.notifier).loadMyEvents();
              });
            },
          ),
        ],
      ),
      body: organizersState.isLoading && allEvents.isEmpty
          ? const Center(child: CircularProgressIndicator())
          : organizersState.error != null
              ? _buildErrorWidget(organizersState.error!)
              : allEvents.isEmpty
                  ? _buildEmptyState()
                  : Column(
                      children: [
                        // Search and Filter Bar
                        Container(
                          padding: const EdgeInsets.all(16),
                          color: Colors.white,
                          child: Column(
                            children: [
                              // Search Bar with Filter Icon
                              Row(
                                children: [
                                  Expanded(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                                      decoration: BoxDecoration(
                                        color: AppTheme.surfaceColor,
                                        borderRadius: BorderRadius.circular(30),
                                      ),
                                      child: Row(
                                        children: [
                                          Icon(
                                            Icons.search,
                                            color: AppTheme.textPrimary.withOpacity(0.5),
                                            size: 20,
                                          ),
                                          const SizedBox(width: 12),
                                          Expanded(
                                            child: TextField(
                                              controller: _searchController,
                                              style: AppTheme.bodyMedium.copyWith(
                                                color: AppTheme.textPrimary,
                                              ),
                                              decoration: InputDecoration(
                                                hintText: 'Search events...',
                                                border: InputBorder.none,
                                                enabledBorder: InputBorder.none,
                                                focusedBorder: InputBorder.none,
                                                disabledBorder: InputBorder.none,
                                                hintStyle: AppTheme.bodyMedium.copyWith(
                                                  color: AppTheme.textPrimary.withOpacity(0.5),
                                                ),
                                                contentPadding: EdgeInsets.zero,
                                                isDense: true,
                                              ),
                                              textInputAction: TextInputAction.search,
                                              keyboardType: TextInputType.text,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  // Filter Icon Button
                                  Material(
                                    color: Colors.transparent,
                                    child: InkWell(
                                      onTap: _showFilterBottomSheet,
                                      borderRadius: BorderRadius.circular(24),
                                      child: Container(
                                        width: 48,
                                        height: 48,
                                        decoration: BoxDecoration(
                                          color: AppTheme.primaryColor,
                                          shape: BoxShape.circle,
                                        ),
                                        child: Stack(
                                          children: [
                                            Center(
                                              child: Icon(
                                                Icons.tune,
                                                color: Colors.white,
                                                size: 24,
                                              ),
                                            ),
                                            if (_activeFilterCount > 0)
                                              Positioned(
                                                right: 4,
                                                top: 4,
                                                child: Container(
                                                  padding: const EdgeInsets.all(4),
                                                  decoration: BoxDecoration(
                                                    color: AppTheme.errorColor,
                                                    shape: BoxShape.circle,
                                                  ),
                                                  constraints: const BoxConstraints(
                                                    minWidth: 16,
                                                    minHeight: 16,
                                                  ),
                                                  child: Text(
                                                    '$_activeFilterCount',
                                                    style: const TextStyle(
                                                      color: Colors.white,
                                                      fontSize: 10,
                                                      fontWeight: FontWeight.bold,
                                                    ),
                                                    textAlign: TextAlign.center,
                                                  ),
                                                ),
                                              ),
                                          ],
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              if (_activeFilterCount > 0) ...[
                                const SizedBox(height: 12),
                                // Active Filters Indicator
                                Row(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                        vertical: 6,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppTheme.primaryColor.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(20),
                                        border: Border.all(
                                          color: AppTheme.primaryColor.withOpacity(0.3),
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Icon(
                                            Icons.filter_list,
                                            size: 16,
                                            color: AppTheme.primaryColor,
                                          ),
                                          const SizedBox(width: 6),
                                          Text(
                                            '$_activeFilterCount filter${_activeFilterCount > 1 ? 's' : ''} active',
                                            style: AppTheme.bodySmall.copyWith(
                                              color: AppTheme.primaryColor,
                                              fontWeight: FontWeight.w600,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const Spacer(),
                                    TextButton(
                                      onPressed: () {
                                        setState(() {
                                          _selectedDate = null;
                                          _isFree = null;
                                          _isFeatured = null;
                                          _updateFilterCount();
                                        });
                                      },
                                      child: Text(
                                        'Clear all',
                                        style: AppTheme.bodySmall.copyWith(
                                          color: AppTheme.errorColor,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ],
                          ),
                        ),
                        // Events Grid
                        Expanded(
                          child: filteredEvents.isEmpty
                              ? _buildNoResultsState()
                              : RefreshIndicator(
                                  onRefresh: () async {
                                    await ref.read(organizersProvider.notifier).loadMyEvents();
                                  },
                                  child: GridView.builder(
                                    controller: _scrollController,
                                    padding: const EdgeInsets.all(16),
                                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                                      crossAxisCount: 2,
                                      crossAxisSpacing: 16,
                                      mainAxisSpacing: 16,
                                      childAspectRatio: 0.65,
                                    ),
                                    itemCount: filteredEvents.length,
                                    itemBuilder: (context, index) {
                                      final event = filteredEvents[index];
                                      return _buildEventCard(event);
                                    },
                                  ),
                                ),
                        ),
                      ],
                    ),
    );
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

  Widget _buildEventCard(Map<String, dynamic> event) {
    final startDate = event['startDate'] as DateTime;
    final dateFormat = DateFormat('MMM dd');
    final isFeatured = _parseBoolean(event['is_featured']);
    final status = event['status'] as String? ?? 'draft';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withOpacity(0.05),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () => _navigateToEventDetails(context, event['id'] as String),
          borderRadius: BorderRadius.circular(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              // Event Image
              Expanded(
                flex: 3,
                child: Stack(
                  children: [
                    ClipRRect(
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(16),
                        topRight: Radius.circular(16),
                      ),
                      child: (event['coverImageUrl'] as String?) != null &&
                              (event['coverImageUrl'] as String).isNotEmpty &&
                              (event['coverImageUrl'] as String).trim().isNotEmpty
                          ? CachedNetworkImage(
                              imageUrl: event['coverImageUrl'] as String,
                              width: double.infinity,
                              fit: BoxFit.cover,
                              placeholder: (context, url) => Container(
                                color: AppTheme.accentColor,
                                child: const Center(
                                  child: CircularProgressIndicator(),
                                ),
                              ),
                              errorWidget: (context, url, error) => Container(
                                color: AppTheme.accentColor,
                                child: const Icon(Icons.event, size: 32, color: Colors.white),
                              ),
                            )
                          : Container(
                              color: AppTheme.accentColor,
                              child: const Center(
                                child: Icon(Icons.event, size: 32, color: Colors.white),
                              ),
                            ),
                    ),
                    // Status badge
                    Positioned(
                      top: 8,
                      left: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                        decoration: BoxDecoration(
                          color: status == 'published'
                              ? AppTheme.successColor.withOpacity(0.9)
                              : AppTheme.warningColor.withOpacity(0.9),
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Text(
                          status == 'published' ? 'Live' : 'Draft',
                          style: AppTheme.bodySmall.copyWith(
                            color: Colors.white,
                            fontWeight: FontWeight.w600,
                            fontSize: 10,
                          ),
                        ),
                      ),
                    ),
                    // Featured badge
                    if (isFeatured)
                      Positioned(
                        top: 8,
                        right: 8,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: AppTheme.primaryColor.withOpacity(0.9),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.star,
                                size: 12,
                                color: Colors.white,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                'Featured',
                                style: AppTheme.bodySmall.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w600,
                                  fontSize: 10,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              // Event Details
              Flexible(
                flex: 2,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Event Title
                      Text(
                        event['title'] as String,
                        style: AppTheme.bodyMedium.copyWith(
                          fontWeight: FontWeight.bold,
                          fontSize: 14,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 6),
                      // Date
                      Row(
                        children: [
                          Icon(
                            Icons.calendar_today,
                            size: 12,
                            color: AppTheme.textSecondary,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              dateFormat.format(startDate),
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                                fontSize: 11,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      // Location
                      Row(
                        children: [
                          Icon(
                            Icons.location_on,
                            size: 12,
                            color: AppTheme.textSecondary,
                          ),
                          const SizedBox(width: 4),
                          Flexible(
                            child: Text(
                              event['city'] as String? ?? '',
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                                fontSize: 11,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNoResultsState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.search_off,
              size: 64,
              color: AppTheme.textSecondary.withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No events found',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Try adjusting your search or filters',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            TextButton(
              onPressed: () {
                setState(() {
                  _searchController.clear();
                  _selectedDate = null;
                  _isFree = null;
                  _isFeatured = null;
                  _updateFilterCount();
                });
              },
              child: const Text('Clear all filters'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.event_busy,
              size: 64,
              color: AppTheme.textSecondary.withOpacity(0.5),
            ),
            const SizedBox(height: 16),
            Text(
              'No events yet',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Create your first event to get started',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary.withOpacity(0.7),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            ElevatedButton.icon(
              onPressed: () {
                Navigator.push(
                  context,
                  MaterialPageRoute(
                    builder: (context) => const CreateEventWizardScreen(),
                  ),
                ).then((_) {
                  ref.read(organizersProvider.notifier).loadMyEvents();
                });
              },
              icon: const Icon(Icons.add),
              label: const Text('Create Event'),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primaryColor,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorWidget(String error) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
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
              'Failed to load events',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
              ),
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
                ref.read(organizersProvider.notifier).loadMyEvents();
              },
              child: const Text('Retry'),
            ),
          ],
        ),
      ),
    );
  }
}

// Filter Bottom Sheet Widget
class _OrganizerEventFilterBottomSheet extends StatefulWidget {
  final DateTime? selectedDate;
  final bool? isFree;
  final bool? isFeatured;
  final Function(DateTime?) onDateSelected;
  final Function(bool?) onFreeChanged;
  final Function(bool?) onFeaturedChanged;
  final VoidCallback onReset;

  const _OrganizerEventFilterBottomSheet({
    required this.selectedDate,
    required this.isFree,
    required this.isFeatured,
    required this.onDateSelected,
    required this.onFreeChanged,
    required this.onFeaturedChanged,
    required this.onReset,
  });

  @override
  State<_OrganizerEventFilterBottomSheet> createState() => _OrganizerEventFilterBottomSheetState();
}

class _OrganizerEventFilterBottomSheetState extends State<_OrganizerEventFilterBottomSheet> {
  late DateTime? _selectedDate;
  late bool? _isFree;
  late bool? _isFeatured;

  @override
  void initState() {
    super.initState();
    _selectedDate = widget.selectedDate;
    _isFree = widget.isFree;
    _isFeatured = widget.isFeatured;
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
          initialSelectedDate: _selectedDate,
          onDateSelected: (date) {
            setState(() {
              _selectedDate = date;
            });
            widget.onDateSelected(date);
          },
        ),
      ),
    );
  }

  void _applyFilters() {
    widget.onDateSelected(_selectedDate);
    widget.onFreeChanged(_isFree);
    widget.onFeaturedChanged(_isFeatured);
    Navigator.pop(context);
  }

  void _resetFilters() {
    setState(() {
      _selectedDate = null;
      _isFree = null;
      _isFeatured = null;
    });
    widget.onReset();
    Navigator.pop(context);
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
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Filter Events',
                  style: AppTheme.heading2.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                TextButton(
                  onPressed: _resetFilters,
                  child: Text(
                    'Reset',
                    style: AppTheme.bodyMedium.copyWith(
                      color: AppTheme.errorColor,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
          ),
          // Content
          Flexible(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Date Filter
                  _buildSectionTitle('Date'),
                  const SizedBox(height: 16),
                  GestureDetector(
                    onTap: _showCalendarPicker,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                      decoration: BoxDecoration(
                        color: _selectedDate != null
                            ? AppTheme.primaryColor.withOpacity(0.1)
                            : Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: _selectedDate != null
                              ? AppTheme.primaryColor
                              : AppTheme.borderColor,
                          width: 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            Icons.calendar_today,
                            color: _selectedDate != null
                                ? AppTheme.primaryColor
                                : AppTheme.textSecondary,
                            size: 20,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              _selectedDate != null
                                  ? DateFormat('MMM d, yyyy').format(_selectedDate!)
                                  : 'Select date',
                              style: AppTheme.bodyMedium.copyWith(
                                color: _selectedDate != null
                                    ? AppTheme.textPrimary
                                    : AppTheme.textSecondary,
                                fontWeight: _selectedDate != null
                                    ? FontWeight.w600
                                    : FontWeight.normal,
                              ),
                            ),
                          ),
                          if (_selectedDate != null)
                            IconButton(
                              icon: const Icon(Icons.clear, size: 18),
                              color: AppTheme.textSecondary,
                              onPressed: () {
                                setState(() {
                                  _selectedDate = null;
                                });
                              },
                            ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),
                  // Featured Filter
                  _buildSectionTitle('Featured'),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _buildFilterChip(
                          label: 'All',
                          isSelected: _isFeatured == null,
                          onTap: () {
                            setState(() {
                              _isFeatured = null;
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildFilterChip(
                          label: 'Featured',
                          isSelected: _isFeatured == true,
                          onTap: () {
                            setState(() {
                              _isFeatured = true;
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildFilterChip(
                          label: 'Not Featured',
                          isSelected: _isFeatured == false,
                          onTap: () {
                            setState(() {
                              _isFeatured = false;
                            });
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 32),
                  // Free/Paid Filter
                  _buildSectionTitle('Event Type'),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: _buildFilterChip(
                          label: 'All',
                          isSelected: _isFree == null,
                          onTap: () {
                            setState(() {
                              _isFree = null;
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildFilterChip(
                          label: 'Free',
                          isSelected: _isFree == true,
                          onTap: () {
                            setState(() {
                              _isFree = true;
                            });
                          },
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _buildFilterChip(
                          label: 'Paid',
                          isSelected: _isFree == false,
                          onTap: () {
                            setState(() {
                              _isFree = false;
                            });
                          },
                        ),
                      ),
                    ],
                  ),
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
            child: SizedBox(
              width: double.infinity,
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
                  'Apply Filters',
                  style: AppTheme.bodyMedium.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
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
        fontWeight: FontWeight.w600,
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? AppTheme.primaryColor : Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: isSelected ? AppTheme.primaryColor : AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Text(
          label,
          style: AppTheme.bodySmall.copyWith(
            color: isSelected ? Colors.white : AppTheme.textPrimary,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}
