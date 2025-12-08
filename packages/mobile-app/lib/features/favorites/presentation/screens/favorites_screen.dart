import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/bookmark_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/shared/widgets/event_image.dart';
import 'package:intl/intl.dart';

class FavoritesScreen extends StatefulWidget {
  const FavoritesScreen({super.key});

  @override
  State<FavoritesScreen> createState() => _FavoritesScreenState();
}

class _FavoritesScreenState extends State<FavoritesScreen> {
  final BookmarkService _bookmarkService = BookmarkService();
  List<Map<String, dynamic>> _favoriteEvents = [];
  bool _isLoading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadBookmarkedEvents();
  }

  Future<void> _loadBookmarkedEvents() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final events = await _bookmarkService.getBookmarkedEvents();
      setState(() {
        _favoriteEvents = events.map((event) => EventMapper.mapToUpcomingEvent(event)).toList();
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  void _handleBookmarkToggle(String eventId) {
    // Instantly remove from UI
    setState(() {
      _favoriteEvents.removeWhere((event) => event['id'] == eventId);
    });

    // Show minimal toast
    MinimalToast.showSuccess(
      context,
      message: 'Removed from favorites',
      duration: const Duration(seconds: 1),
    );

    // Remove bookmark on backend (fire and forget)
    _bookmarkService.removeBookmark(eventId).catchError((e) {
      // Reload on error
      _loadBookmarkedEvents();
      
      if (mounted) {
        MinimalToast.showError(
          context,
          message: 'Failed to remove',
          duration: const Duration(seconds: 2),
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        automaticallyImplyLeading: false,
        leadingWidth: 0,
        title: Padding(
          padding: const EdgeInsets.only(left: 24),
          child: Text(
            'Favorites',
            style: AppTheme.heading3.copyWith(
              color: AppTheme.textPrimary,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
        centerTitle: false,
        titleSpacing: 0,
      ),
      body: RefreshIndicator(
        onRefresh: _loadBookmarkedEvents,
        child: _isLoading
            ? const Center(
                child: CircularProgressIndicator(),
              )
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
                          'Error loading favorites',
                          style: AppTheme.bodyLarge.copyWith(
                            color: AppTheme.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _error!,
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textSecondary.withOpacity(0.7),
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton(
                          onPressed: _loadBookmarkedEvents,
                          child: const Text('Retry'),
                        ),
                      ],
                    ),
                  )
                : _favoriteEvents.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Icon(
                              Icons.favorite_border,
                              size: 64,
                              color: AppTheme.textSecondary.withOpacity(0.5),
                            ),
                            const SizedBox(height: 16),
                            Text(
                              'No favorites yet',
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Events you favorite will appear here',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.textSecondary.withOpacity(0.7),
                              ),
                            ),
                          ],
                        ),
                      )
                    : ListView.builder(
                        padding: const EdgeInsets.all(16),
                        itemCount: _favoriteEvents.length,
                        itemBuilder: (context, index) {
                          final event = _favoriteEvents[index];
                          final startDate = event['startDate'] as DateTime;
                          final endDate = event['endDate'] as DateTime? ?? startDate.add(const Duration(hours: 4));
                          
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: _FavoriteEventCard(
                              id: event['id'] as String,
                              title: event['title'] as String,
                              coverImageUrl: event['coverImageUrl'] as String,
                              startDate: startDate,
                              venue: event['venue'] as String,
                              city: event['city'] as String,
                              onTap: () {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => EventDetailsScreen(
                                      eventId: event['id'] as String,
                                      title: event['title'] as String,
                                      coverImageUrl: event['coverImageUrl'] as String,
                                      startDate: startDate,
                                      endDate: endDate,
                                      venue: event['venue'] as String,
                                      address: (event['address'] as String?) ?? '',
                                      city: event['city'] as String,
                                      state: (event['state'] as String?) ?? '',
                                      country: (event['country'] as String?) ?? '',
                                      latitude: (event['latitude'] != null)
                                          ? (event['latitude'] is num
                                              ? (event['latitude'] as num).toDouble()
                                              : double.tryParse(event['latitude'].toString()))
                                          : null,
                                      longitude: (event['longitude'] != null)
                                          ? (event['longitude'] is num
                                              ? (event['longitude'] as num).toDouble()
                                              : double.tryParse(event['longitude'].toString()))
                                          : null,
                                      organizerId: (event['organizerId'] as String?) ?? '',
                                      organizerName: (event['organizerName'] as String?) ?? 'Event Organizer',
                                      organizerAvatarUrl: event['organizerAvatarUrl'] as String?,
                                      categoryName: (event['categoryName'] as String?) ?? '',
                                      description: (event['description'] as String?) ?? 'Join us for an amazing event experience!',
                                      attendeeCount: (event['attendeeCount'] as int?) ?? 0,
                                      attendeeAvatars: event['attendeeAvatars'] as List<String>?,
                                      isBookmarked: true,
                                    ),
                                  ),
                                ).then((_) {
                                  // Refresh favorites when returning from event details
                                  _loadBookmarkedEvents();
                                });
                              },
                              onBookmarkTap: () {
                                _handleBookmarkToggle(event['id'] as String);
                              },
                            ),
                          );
                        },
                      ),
      ),
      // Bottom nav bar is handled by MainNavigationScreen
    );
  }
}

// Custom Favorite Event Card with 1:1 image aspect ratio
class _FavoriteEventCard extends StatelessWidget {
  final String id;
  final String title;
  final String coverImageUrl;
  final DateTime startDate;
  final String venue;
  final String city;
  final VoidCallback? onTap;
  final VoidCallback? onBookmarkTap;

  const _FavoriteEventCard({
    required this.id,
    required this.title,
    required this.coverImageUrl,
    required this.startDate,
    required this.venue,
    required this.city,
    this.onTap,
    this.onBookmarkTap,
  });

  @override
  Widget build(BuildContext context) {
    final date = DateFormat('MMM d, yyyy').format(startDate);
    final time = DateFormat('h:mm a').format(startDate);

    return GestureDetector(
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Event Image (1:1 aspect ratio)
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(16),
                    bottomLeft: Radius.circular(16),
                  ),
                  child: SizedBox(
                    width: 120,
                    height: 120,
                    child: EventImage(
                      imageUrl: coverImageUrl,
                      aspectRatio: 1.0,
                      borderRadius: 0,
                      width: 120,
                      height: 120,
                    ),
                  ),
                ),
                // Bookmark Icon (Top Right)
                Positioned(
                  top: 8,
                  right: 8,
                  child: GestureDetector(
                    onTap: onBookmarkTap,
                    behavior: HitTestBehavior.opaque,
                    child: Container(
                      width: 32,
                      height: 32,
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.95),
                        shape: BoxShape.circle,
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.1),
                            blurRadius: 4,
                            offset: const Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Icon(
                        Icons.bookmark,
                        color: AppTheme.primaryColor,
                        size: 18,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            // Event Details
            Expanded(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    // Event Name
                    Text(
                      title,
                      style: AppTheme.bodyLarge.copyWith(
                        fontWeight: FontWeight.bold,
                        fontSize: 16,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 12),
                    // Time and Date
                    Row(
                      children: [
                        Icon(
                          Icons.access_time,
                          size: 16,
                          color: AppTheme.textSecondary,
                        ),
                        const SizedBox(width: 8),
                        Text(
                          time,
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textSecondary,
                            fontSize: 10,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          '|',
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.textSecondary,
                            fontSize: 10,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Icon(
                          Icons.calendar_today,
                          size: 16,
                          color: AppTheme.textSecondary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            date,
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                              fontSize: 10,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    // Location
                    Row(
                      children: [
                        Icon(
                          Icons.location_on_outlined,
                          size: 16,
                          color: AppTheme.textSecondary,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            '$venue · $city',
                            style: AppTheme.bodyMedium.copyWith(
                              color: AppTheme.textSecondary,
                              fontSize: 10,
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
    );
  }
}

