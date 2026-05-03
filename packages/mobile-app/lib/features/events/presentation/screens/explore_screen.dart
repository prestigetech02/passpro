import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/event_service.dart';
import 'package:mobile_app/core/services/category_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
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
  
  String? _selectedLocation; // null means "All Locations"
  String? _selectedCategory;
  String? _selectedDateRange;
  String? _selectedPriceRange;

  final List<String> _locations = [
    'All Locations',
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
        
        // Get display price (inclusive of platform fees) from backend, fallback to min_price
        double minPrice = 0.0;
        if (event['display_price'] != null) {
          if (event['display_price'] is num) {
            minPrice = (event['display_price'] as num).toDouble();
          } else if (event['display_price'] is String) {
            minPrice = double.tryParse(event['display_price']) ?? 0.0;
          }
        } else if (event['min_price'] != null) {
          // Fallback to min_price if display_price is not available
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
          'isFeatured': _parseBoolean(event['is_featured']),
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
      // Filter by location (country) - only if a location is selected
      if (_selectedLocation != null && _selectedLocation != 'All Locations') {
        final eventCountry = event['country'] as String? ?? '';
        if (eventCountry != _selectedLocation) {
          return false;
        }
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
    
    // Sort events: featured events first, then by start date
    filtered.sort((a, b) {
      final aFeatured = (a['isFeatured'] as bool?) ?? false;
      final bFeatured = (b['isFeatured'] as bool?) ?? false;
      
      // Featured events first
      if (aFeatured && !bFeatured) return -1;
      if (!aFeatured && bFeatured) return 1;
      
      // If both are featured or both are not, sort by start date
      final aDate = a['startDate'] as DateTime?;
      final bDate = b['startDate'] as DateTime?;
      
      if (aDate != null && bDate != null) {
        return aDate.compareTo(bDate);
      }
      if (aDate != null) return -1;
      if (bDate != null) return 1;
      return 0;
    });
    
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
      selectedOption: _selectedLocation ?? 'All Locations',
      icon: Icons.location_on,
      onOptionSelected: (location) {
        setState(() {
          _selectedLocation = (location == 'All Locations') ? null : location;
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
            // Filter Section - Redesigned
            Container(
              padding: const EdgeInsets.fromLTRB(24, 20, 24, 20),
              decoration: BoxDecoration(
                color: Colors.white,
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.white,
                    Colors.white.withOpacity(0.97),
                  ],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Location Section
                  Text(
                    'Find an event in:',
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary.withOpacity(0.7),
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      letterSpacing: 0.3,
                    ),
                  ),
                  const SizedBox(height: 10),
                  InkWell(
                    onTap: _showLocationDropdown,
                    borderRadius: BorderRadius.circular(16),
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                      decoration: BoxDecoration(
                        color: AppTheme.primaryColor.withOpacity(0.05),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppTheme.primaryColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Icon(
                              Icons.location_on_rounded,
                              color: AppTheme.primaryColor,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              _selectedLocation ?? 'All Locations',
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textPrimary,
                                fontWeight: FontWeight.w600,
                                fontSize: 15,
                              ),
                            ),
                          ),
                          Icon(
                            Icons.keyboard_arrow_down_rounded,
                            color: AppTheme.textSecondary.withOpacity(0.6),
                            size: 24,
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  // Filter Buttons
                  Row(
                    children: [
                      Expanded(
                        child: _buildFilterChip(
                          label: _getFilterDisplayText(FilterType.category),
                          icon: Icons.category_outlined,
                          isSelected: _selectedCategory != null,
                          onTap: () => _showFilterOptions(FilterType.category),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: _buildFilterChip(
                          label: _getFilterDisplayText(FilterType.date),
                          icon: Icons.calendar_today_outlined,
                          isSelected: _selectedDateRange != null,
                          onTap: () => _showFilterOptions(FilterType.date),
                        ),
                      ),
                      const SizedBox(width: 10),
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
                        crossAxisSpacing: 6,
                        mainAxisSpacing: 16,
                        childAspectRatio: 0.8, // 4:5 aspect ratio (width/height = 4/5 = 0.8)
                      ),
                      itemCount: _filteredEvents.length,
                      itemBuilder: (context, index) {
                        final event = _filteredEvents[index];
                        return _buildGridEventCard(event);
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
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        decoration: BoxDecoration(
          color: isSelected
              ? AppTheme.primaryColor
              : AppTheme.surfaceColor.withOpacity(0.6),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(
              icon,
              size: 16,
              color: isSelected
                  ? Colors.white
                  : AppTheme.textSecondary.withOpacity(0.7),
            ),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                style: AppTheme.bodyMedium.copyWith(
                  color: isSelected
                      ? Colors.white
                      : AppTheme.textSecondary.withOpacity(0.8),
                  fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                  fontSize: 13,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Helper method to parse boolean from backend (handles int 0/1, bool, or string)
  bool _parseBoolean(dynamic value) {
    if (value == null) return false;
    if (value is bool) return value;
    if (value is int) return value == 1;
    if (value is String) {
      return value.toLowerCase() == 'true' || value == '1';
    }
    return false;
  }

  // Build event card for grid view (without fixed width/height)
  Widget _buildGridEventCard(Map<String, dynamic> event) {
    return GestureDetector(
      onTap: () => _navigateToEventDetails(event),
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.1),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Event Image
              (event['coverImageUrl'] as String? ?? '').isNotEmpty
                  ? CachedNetworkImage(
                      imageUrl: (event['coverImageUrl'] as String? ?? '').trim(),
                      fit: BoxFit.cover,
                      placeholder: (context, url) => Container(
                        color: AppTheme.surfaceColor,
                        child: const Center(
                          child: CircularProgressIndicator(),
                        ),
                      ),
                      errorWidget: (context, url, error) => Container(
                        color: AppTheme.surfaceColor,
                        child: Icon(
                          Icons.event,
                          size: 48,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    )
                  : Container(
                      color: AppTheme.surfaceColor,
                      child: Icon(
                        Icons.event,
                        size: 48,
                        color: AppTheme.textSecondary,
                      ),
                    ),
              // Featured Badge
              if ((event['isFeatured'] as bool?) ?? false)
                Positioned(
                  top: 8,
                  right: 8,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: AppTheme.primaryColor,
                      borderRadius: BorderRadius.circular(12),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.2),
                          blurRadius: 4,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.star_rounded,
                          size: 12,
                          color: Colors.white,
                        ),
                        const SizedBox(width: 4),
                        Text(
                          'Featured',
                          style: AppTheme.bodySmall.copyWith(
                            color: Colors.white,
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              // Gradient Overlay
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      Colors.black.withOpacity(0.7),
                    ],
                  ),
                ),
              ),
              // Content at Bottom
              Positioned(
                bottom: 0,
                left: 0,
                right: 0,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Location (if provided)
                      if (event['location'] != null) ...[
                        Row(
                          children: [
                            Icon(
                              Icons.location_on,
                              size: 12,
                              color: Colors.white,
                            ),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                event['location'] as String,
                                style: AppTheme.bodySmall.copyWith(
                                  color: Colors.white,
                                  fontSize: 11,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                      ],
                      // Title
                      Text(
                        event['title'] as String? ?? '',
                        style: AppTheme.bodyMedium.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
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
}

