import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/services/category_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/widgets/popular_event_card.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/shared/widgets/filter_selection_bottom_sheet.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

enum FilterType {
  date,
  price,
  category,
}

class ExploreScreen extends ConsumerStatefulWidget {
  const ExploreScreen({super.key});

  @override
  ConsumerState<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends ConsumerState<ExploreScreen> with AutomaticKeepAliveClientMixin {
  final EventService _eventService = EventService();
  final CategoryService _categoryService = CategoryService();
  
  String _selectedLocation = 'Nigeria';
  String? _selectedCategory;
  String? _selectedDateRange;
  String? _selectedPriceRange;

  final List<String> _locations = [
    'Nigeria',
    'Ghana',
    'South Africa',
    'Kenya',
  ];

  List<String> _categoryNames = ['All'];
  Map<String, String> _categoryNameToId = {}; // Maps category name to ID

  final List<String> _dateRanges = [
    'All Dates',
    'Today',
    'This Week',
    'This Month',
    'Next Month',
  ];

  final List<String> _priceRanges = [
    'All Prices',
    'Free',
    '₦0 - ₦5,000',
    '₦5,000 - ₦20,000',
    '₦20,000+',
  ];

  List<Map<String, dynamic>> _allEvents = [];
  bool _isLoading = false;
  bool _isInitialLoading = true;
  String? _error;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _loadInitialData();
  }

  Future<void> _loadInitialData() async {
    await Future.wait([
      _loadCategories(),
      _loadEvents(),
    ]);
  }

  Future<void> _loadCategories() async {
    try {
      final categories = await _categoryService.getCategories();
      setState(() {
        _categoryNameToId = {};
        _categoryNames = ['All'];
        
        for (var category in categories) {
          final name = category['name'] as String? ?? '';
          final id = category['id'] as String? ?? '';
          if (name.isNotEmpty && id.isNotEmpty) {
            _categoryNames.add(name);
            _categoryNameToId[name] = id;
          }
        }
      });
    } catch (e) {
      // If categories fail to load, use default categories
      setState(() {
        _categoryNames = ['All', 'Music', 'Sports', 'Food', 'Tech', 'Art', 'Business', 'Education'];
      });
    }
  }

  Future<void> _loadEvents() async {
    setState(() {
      _isLoading = true;
      _error = null;
      if (_isInitialLoading) {
        _isInitialLoading = true;
      }
    });

    try {
      // Get category ID if category is selected
      String? categoryId;
      if (_selectedCategory != null && _selectedCategory != 'All') {
        categoryId = _categoryNameToId[_selectedCategory];
      }

      // Get events from API
      final events = await _eventService.getEvents(
        categoryId: categoryId,
        upcoming: true, // Only show upcoming events
        limit: 100, // Get a good number of events to filter from
      );

      // Map events to UI format and filter
      final mappedEvents = events.map((event) {
        final popularEvent = EventMapper.mapToPopularEvent(event);
        final startDate = EventMapper.parseDateTime(event['start_date']);
        final city = event['location_city'] as String? ?? '';
        final country = event['location_country'] as String? ?? '';
        final categoryName = event['category_name'] as String? ?? '';
        
        // Get minimum price from tickets (if available)
        double minPrice = 0.0;
        if (event['min_price'] != null) {
          if (event['min_price'] is num) {
            minPrice = (event['min_price'] as num).toDouble();
          } else if (event['min_price'] is String) {
            minPrice = double.tryParse(event['min_price']) ?? 0.0;
          }
        }

        return {
          ...popularEvent,
          'startDate': startDate,
          'country': country,
          'city': city,
          'category': categoryName,
          'minPrice': minPrice,
          'venue': event['venue'] as String? ?? '',
          'organizerId': event['organizer_id'] as String? ?? '',
          'organizerName': event['organizer_name'] as String? ?? 'Event Organizer',
          'organizerAvatarUrl': event['organizer_avatar'] as String?,
          'description': event['description'] as String? ?? '',
          'attendeeCount': event['attendee_count'] as int? ?? 0,
          'isBookmarked': event['is_bookmarked'] as bool? ?? false,
        };
      }).toList();

      setState(() {
        _allEvents = mappedEvents;
        _isLoading = false;
        _isInitialLoading = false;
        _cachedFilteredEvents = null; // Clear cache to recompute filters
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
        _isInitialLoading = false;
      });
      
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to load events. Please try again.',
        );
      }
    }
  }

  // Cache filtered events to avoid recomputing on every build
  List<Map<String, dynamic>>? _cachedFilteredEvents;
  String? _lastFilterKey;

  String _getFilterKey() {
    return '${_selectedLocation}_${_selectedCategory}_${_selectedDateRange}_${_selectedPriceRange}';
  }

  List<Map<String, dynamic>> get _filteredEvents {
    final filterKey = _getFilterKey();
    
    // Return cached result if filters haven't changed
    if (_cachedFilteredEvents != null && _lastFilterKey == filterKey) {
      return _cachedFilteredEvents!;
    }
    
    // Compute filtered events
    final filtered = _allEvents.where((event) {
      // Filter by location (country)
      final eventCountry = event['country'] as String? ?? '';
      if (eventCountry != _selectedLocation) {
        return false;
      }

      // Filter by category
      if (_selectedCategory != null && _selectedCategory != 'All') {
        final eventCategory = event['category'] as String? ?? '';
        if (eventCategory != _selectedCategory) {
          return false;
        }
      }

      // Filter by date range
      if (_selectedDateRange != null && _selectedDateRange != 'All Dates') {
        final eventDate = event['startDate'] as DateTime?;
        if (eventDate == null) return false;
        
        final now = DateTime.now();
        switch (_selectedDateRange) {
          case 'Today':
            if (!_isSameDay(eventDate, now)) return false;
            break;
          case 'This Week':
            if (eventDate.isBefore(now) || eventDate.isAfter(now.add(const Duration(days: 7)))) {
              return false;
            }
            break;
          case 'This Month':
            if (eventDate.month != now.month || eventDate.year != now.year) {
              return false;
            }
            break;
          case 'Next Month':
            final nextMonth = DateTime(now.year, now.month + 1);
            if (eventDate.month != nextMonth.month || eventDate.year != nextMonth.year) {
              return false;
            }
            break;
        }
      }

      // Filter by price range
      if (_selectedPriceRange != null && _selectedPriceRange != 'All Prices') {
        final minPrice = (event['minPrice'] as num?)?.toDouble() ?? 0.0;
        switch (_selectedPriceRange) {
          case 'Free':
            if (minPrice > 0) return false;
            break;
          case '₦0 - ₦5,000':
            if (minPrice < 0 || minPrice > 5000) return false;
            break;
          case '₦5,000 - ₦20,000':
            if (minPrice < 5000 || minPrice > 20000) return false;
            break;
          case '₦20,000+':
            if (minPrice < 20000) return false;
            break;
        }
      }

      return true;
    }).toList();
    
    // Cache the result
    _cachedFilteredEvents = filtered;
    _lastFilterKey = filterKey;
    return filtered;
  }

  bool _isSameDay(DateTime date1, DateTime date2) {
    return date1.year == date2.year &&
        date1.month == date2.month &&
        date1.day == date2.day;
  }

  void _showLocationDropdown() {
    FilterSelectionBottomSheet.show(
      context: context,
      title: 'Select Location',
      options: _locations,
      selectedOption: _selectedLocation,
      icon: Icons.location_on,
      onOptionSelected: (location) {
        setState(() {
          _selectedLocation = location;
          _cachedFilteredEvents = null; // Clear cache when filter changes
        });
        // Reload events when location changes
        _loadEvents();
      },
    );
  }

  void _showFilterOptions(FilterType filterType) {
    List<String> options = [];
    String? currentSelection;
    IconData icon;
    String defaultOption;

    switch (filterType) {
      case FilterType.category:
        options = _categoryNames;
        currentSelection = _selectedCategory;
        defaultOption = 'All';
        icon = Icons.category_outlined;
        break;
      case FilterType.date:
        options = _dateRanges;
        currentSelection = _selectedDateRange;
        defaultOption = 'All Dates';
        icon = Icons.calendar_today_outlined;
        break;
      case FilterType.price:
        options = _priceRanges;
        currentSelection = _selectedPriceRange;
        defaultOption = 'All Prices';
        icon = Icons.attach_money_outlined;
        break;
    }

    FilterSelectionBottomSheet.show(
      context: context,
      title: _getFilterTitle(filterType),
      options: options,
      selectedOption: currentSelection,
      defaultOption: defaultOption,
      icon: icon,
      onOptionSelected: (option) {
        bool shouldReloadEvents = false;
        setState(() {
          _cachedFilteredEvents = null; // Clear cache when filter changes
          switch (filterType) {
            case FilterType.category:
              final oldCategory = _selectedCategory;
              _selectedCategory = option == 'All' ? null : option;
              shouldReloadEvents = oldCategory != _selectedCategory;
              break;
            case FilterType.date:
              _selectedDateRange = option == 'All Dates' ? null : option;
              break;
            case FilterType.price:
              _selectedPriceRange = option == 'All Prices' ? null : option;
              break;
          }
        });
        
        // Reload events if category changed (needs API call with category filter)
        if (shouldReloadEvents && filterType == FilterType.category) {
          _loadEvents();
        }
      },
    );
  }

  String _getFilterTitle(FilterType filterType) {
    switch (filterType) {
      case FilterType.category:
        return 'Select Category';
      case FilterType.date:
        return 'Select Date Range';
      case FilterType.price:
        return 'Select Price Range';
    }
  }

  String _getFilterDisplayText(FilterType filterType) {
    switch (filterType) {
      case FilterType.category:
        return _selectedCategory ?? 'Categories';
      case FilterType.date:
        return _selectedDateRange ?? 'Date';
      case FilterType.price:
        return _selectedPriceRange ?? 'Price';
    }
  }

  Future<void> _navigateToEventDetails(Map<String, dynamic> event) async {
    try {
      // Fetch full event details
      final eventData = await _eventService.getEventById(event['id'] as String);
      
      if (!mounted) return;
      
      // Parse dates
      final startDate = EventMapper.parseDateTime(eventData['start_date']);
      final endDate = EventMapper.parseDateTime(eventData['end_date']);
      
      // Navigate to event details
      Navigator.push(
        context,
        MaterialPageRoute(
          builder: (context) => EventDetailsScreen(
            eventId: eventData['id'] as String,
            title: eventData['title'] as String,
            coverImageUrl: eventData['cover_image_url'] as String? ?? '',
            startDate: startDate,
            endDate: endDate,
            venue: eventData['venue'] as String? ?? '',
            address: eventData['location_address'] as String? ?? '',
            city: eventData['location_city'] as String? ?? '',
            state: eventData['location_state'] as String? ?? '',
            country: eventData['location_country'] as String? ?? '',
            latitude: EventMapper.parseCoordinate(eventData['location_latitude']),
            longitude: EventMapper.parseCoordinate(eventData['location_longitude']),
            organizerId: eventData['organizer_id'] as String? ?? '',
            organizerName: eventData['organizer_name'] as String? ?? 'Event Organizer',
            organizerAvatarUrl: eventData['organizer_avatar'] as String?,
            categoryName: eventData['category_name'] as String? ?? '',
            description: eventData['description'] as String? ?? '',
            attendeeCount: eventData['attendee_count'] as int? ?? 0,
            attendeeAvatars: (eventData['attendee_avatars'] as List<dynamic>?)
                ?.map((e) => e.toString())
                .toList(),
            isBookmarked: eventData['is_bookmarked'] as bool? ?? false,
          ),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      
      MinimalToast.showError(
        context,
        message: 'Failed to load event details',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: SafeArea(
        child: Column(
          children: [
            // Location Dropdown Header
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkSurfaceColor
                    : Colors.white,
                border: Border(
                  bottom: BorderSide(
                    color: Theme.of(context).brightness == Brightness.dark
                        ? AppTheme.darkBorderColor
                        : AppTheme.borderColor,
                    width: 1,
                  ),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Find an event in:',
                    style: AppTheme.bodySmall.copyWith(
                      color: Theme.of(context).brightness == Brightness.dark
                          ? AppTheme.darkTextSecondary
                          : AppTheme.textSecondary,
                      fontSize: 13,
                    ),
                  ),
                  const SizedBox(height: 8),
                  GestureDetector(
                    onTap: _showLocationDropdown,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                      decoration: BoxDecoration(
                        border: Border.all(
                          color: Theme.of(context).brightness == Brightness.dark
                              ? AppTheme.darkBorderColor
                              : AppTheme.borderColor,
                        ),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            Icons.location_on,
                            color: AppTheme.primaryColor,
                            size: 20,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _selectedLocation,
                              style: AppTheme.bodyLarge.copyWith(
                                color: Theme.of(context).brightness == Brightness.dark
                                    ? AppTheme.darkTextPrimary
                                    : AppTheme.textPrimary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                          Icon(
                            Icons.keyboard_arrow_down,
                            color: Theme.of(context).brightness == Brightness.dark
                                ? AppTheme.darkTextSecondary
                                : AppTheme.textSecondary,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            // Filter Tabs
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              decoration: BoxDecoration(
                color: Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkSurfaceColor
                    : Colors.white,
                border: Border(
                  bottom: BorderSide(
                    color: Theme.of(context).brightness == Brightness.dark
                        ? AppTheme.darkBorderColor
                        : AppTheme.borderColor,
                    width: 1,
                  ),
                ),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: _buildFilterChip(
                      label: _getFilterDisplayText(FilterType.category),
                      icon: Icons.category_outlined,
                      isSelected: _selectedCategory != null,
                      onTap: () => _showFilterOptions(FilterType.category),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildFilterChip(
                      label: _getFilterDisplayText(FilterType.date),
                      icon: Icons.calendar_today_outlined,
                      isSelected: _selectedDateRange != null,
                      onTap: () => _showFilterOptions(FilterType.date),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _buildFilterChip(
                      label: _getFilterDisplayText(FilterType.price),
                      icon: Icons.attach_money_outlined,
                      isSelected: _selectedPriceRange != null,
                      onTap: () => _showFilterOptions(FilterType.price),
                    ),
                  ),
                ],
              ),
            ),
            // Events Grid
            Expanded(
              child: _isInitialLoading
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null
                      ? Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.error_outline,
                                size: 64,
                                color: AppTheme.errorColor.withOpacity(0.5),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                'Failed to load events',
                                style: AppTheme.bodyLarge.copyWith(
                                  color: Theme.of(context).brightness == Brightness.dark
                                      ? AppTheme.darkTextSecondary
                                      : AppTheme.textSecondary,
                                ),
                              ),
                              const SizedBox(height: 8),
                              ElevatedButton(
                                onPressed: _loadEvents,
                                child: const Text('Retry'),
                              ),
                            ],
                          ),
                        )
                      : _filteredEvents.isEmpty
                  ? Center(
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(
                            Icons.event_busy,
                            size: 64,
                            color: Theme.of(context).brightness == Brightness.dark
                                ? AppTheme.darkTextSecondary
                                : AppTheme.textSecondary,
                          ),
                          const SizedBox(height: 16),
                          Text(
                            'No events found',
                            style: AppTheme.bodyLarge.copyWith(
                              color: Theme.of(context).brightness == Brightness.dark
                                  ? AppTheme.darkTextSecondary
                                  : AppTheme.textSecondary,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Text(
                                    _isLoading
                                        ? 'Loading events...'
                                        : 'Try adjusting your filters',
                            style: AppTheme.bodySmall.copyWith(
                              color: Theme.of(context).brightness == Brightness.dark
                                  ? AppTheme.darkTextSecondary
                                  : AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    )
                          : RefreshIndicator(
                              onRefresh: _loadEvents,
                              child: GridView.builder(
                      padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
                      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: 2,
                        crossAxisSpacing: 8,
                        mainAxisSpacing: 16,
                        childAspectRatio: 0.75,
                      ),
                      itemCount: _filteredEvents.length,
                      itemBuilder: (context, index) {
                        final event = _filteredEvents[index];
                        return PopularEventCard(
                                    id: event['id'] as String,
                                    title: event['title'] as String,
                                    coverImageUrl: event['coverImageUrl'] as String? ?? '',
                                    location: event['location'] as String? ?? '',
                          onTap: () {
                                      _navigateToEventDetails(event);
                          },
                        );
                      },
                              ),
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip({
    required String label,
    required IconData icon,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected
              ? AppTheme.primaryColor.withOpacity(0.1)
              : Theme.of(context).brightness == Brightness.dark
                  ? AppTheme.darkBackgroundColor
                  : AppTheme.surfaceColor,
          border: Border.all(
            color: isSelected
                ? AppTheme.primaryColor
                : Theme.of(context).brightness == Brightness.dark
                    ? AppTheme.darkBorderColor
                    : AppTheme.borderColor,
          ),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 16,
              color: isSelected
                  ? AppTheme.primaryColor
                  : Theme.of(context).brightness == Brightness.dark
                      ? AppTheme.darkTextSecondary
                      : AppTheme.textSecondary,
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                style: AppTheme.bodySmall.copyWith(
                  color: isSelected
                      ? AppTheme.primaryColor
                      : Theme.of(context).brightness == Brightness.dark
                          ? AppTheme.darkTextSecondary
                          : AppTheme.textSecondary,
                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

