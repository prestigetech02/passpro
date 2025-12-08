import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/features/events/presentation/widgets/popular_event_card.dart';
import 'package:mobile_app/shared/widgets/bottom_nav_bar.dart';

class RecommendedEventsScreen extends StatefulWidget {
  const RecommendedEventsScreen({super.key});

  @override
  State<RecommendedEventsScreen> createState() => _RecommendedEventsScreenState();
}

class _RecommendedEventsScreenState extends State<RecommendedEventsScreen> {
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  List<Map<String, dynamic>> _allEvents = [];
  List<Map<String, dynamic>> _displayedEvents = [];
  String _searchQuery = '';
  bool _isLoading = false;
  bool _hasMore = true;
  int _currentPage = 1;
  final int _itemsPerPage = 10;

  @override
  void initState() {
    super.initState();
    _loadInitialEvents();
    _scrollController.addListener(_onScroll);
    _searchController.addListener(_onSearchChanged);
  }

  @override
  void dispose() {
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _loadInitialEvents() {
    _allEvents = _getRecommendedEvents();
    _loadMoreEvents();
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
      _currentPage = 1;
      _displayedEvents = [];
      _hasMore = true;
    });
    _loadMoreEvents();
  }

  void _onScroll() {
    if (_scrollController.position.pixels >=
        _scrollController.position.maxScrollExtent * 0.8) {
      _loadMoreEvents();
    }
  }

  Future<void> _loadMoreEvents() async {
    if (_isLoading || !_hasMore) return;

    setState(() {
      _isLoading = true;
    });

    // Simulate API delay
    await Future.delayed(const Duration(milliseconds: 500));

    // Filter events based on search query
    List<Map<String, dynamic>> filteredEvents = _allEvents;
    if (_searchQuery.isNotEmpty) {
      filteredEvents = _allEvents
          .where((event) =>
              event['title'].toString().toLowerCase().contains(_searchQuery))
          .toList();
    }

    // Calculate pagination
    final startIndex = (_currentPage - 1) * _itemsPerPage;
    final endIndex = startIndex + _itemsPerPage;
    final newEvents = filteredEvents.length > startIndex
        ? filteredEvents.sublist(
            startIndex,
            endIndex > filteredEvents.length ? filteredEvents.length : endIndex)
        : <Map<String, dynamic>>[];

    setState(() {
      _displayedEvents.addAll(newEvents);
      _currentPage++;
      _hasMore = newEvents.length == _itemsPerPage;
      _isLoading = false;
    });
  }

  List<Map<String, dynamic>> _getRecommendedEvents() {
    final imageUrls = [
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
      'https://images.unsplash.com/photo-1511578314322-379afb476865?w=400',
      'https://images.unsplash.com/photo-1478147427282-58a87a120781?w=400',
      'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=400',
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=400',
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?w=400',
      'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=400',
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400',
      'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=400',
      'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400',
      'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=400',
      'https://images.unsplash.com/photo-1506126613408-eca07ce68773?w=400',
      'https://images.unsplash.com/photo-1556910103-2c027eb9e8c1?w=400',
      'https://images.unsplash.com/photo-1571008887538-b36bb32f4571?w=400',
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
      'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=400',
      'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400',
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400',
      'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=400',
    ];
    return List.generate(50, (index) {
      return {
        'id': 'recommended_$index',
        'title': 'Recommended Event ${index + 1}',
        'coverImageUrl': imageUrls[index % imageUrls.length],
      };
    });
  }

  @override
  Widget build(BuildContext context) {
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
        leadingWidth: 48,
        title: Text(
          'Recommended Events',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
        titleSpacing: 0,
      ),
      body: Column(
        children: [
          // Search Bar
          Padding(
            padding: const EdgeInsets.all(16),
            child: TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'Search recommended events...',
                hintStyle: AppTheme.bodyMedium.copyWith(
                  color: AppTheme.textSecondary.withOpacity(0.5),
                ),
                prefixIcon: Icon(
                  Icons.search,
                  color: AppTheme.textSecondary.withOpacity(0.5),
                ),
                filled: true,
                fillColor: AppTheme.surfaceColor,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: BorderSide.none,
                ),
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
              ),
            ),
          ),
          // Events Grid
          Expanded(
            child: _displayedEvents.isEmpty && !_isLoading
                ? Center(
                    child: Text(
                      'No events found',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  )
                : GridView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.all(16),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      crossAxisSpacing: 16,
                      mainAxisSpacing: 16,
                      childAspectRatio: 0.75,
                    ),
                    itemCount: _displayedEvents.length + (_isLoading ? 1 : 0),
                    itemBuilder: (context, index) {
                      if (index == _displayedEvents.length) {
                        return const Center(
                          child: CircularProgressIndicator(),
                        );
                      }
                      final event = _displayedEvents[index];
                      return PopularEventCard(
                        id: event['id'] as String,
                        title: event['title'] as String,
                        coverImageUrl: event['coverImageUrl'] as String,
                        onTap: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (context) => EventDetailsScreen(
                                eventId: event['id'] as String,
                                title: event['title'] as String,
                                coverImageUrl: event['coverImageUrl'] as String,
                                startDate: DateTime.now().add(const Duration(days: 7)),
                                endDate: DateTime.now().add(const Duration(days: 7, hours: 4)),
                                venue: 'Venue',
                                address: '123 Main Street',
                                city: 'Lagos',
                                state: '',
                                country: 'Nigeria',
                                organizerId: '',
                                organizerName: 'Event Organizer',
                                description: 'Event description goes here...',
                              ),
                            ),
                          );
                        },
                      );
                    },
                  ),
          ),
        ],
      ),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: NavItem.home,
        onTap: (item) {
          if (item == NavItem.home) {
            Navigator.of(context).popUntil((route) => route.isFirst);
          } else {
            // Handle other navigation items
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text('${item.name} tapped')),
            );
          }
        },
      ),
    );
  }
}

