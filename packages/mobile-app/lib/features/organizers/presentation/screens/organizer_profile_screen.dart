import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/organizer_service.dart';
import 'package:mobile_app/core/services/follow_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/core/utils/avatar_utils.dart' show getInitials, getAvatarColor;
import 'package:mobile_app/features/events/presentation/screens/event_details_screen.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart' show MinimalToast, ToastPosition;

class OrganizerProfileScreen extends ConsumerStatefulWidget {
  final String organizerId;

  const OrganizerProfileScreen({
    super.key,
    required this.organizerId,
  });

  @override
  ConsumerState<OrganizerProfileScreen> createState() => _OrganizerProfileScreenState();
}

class _OrganizerProfileScreenState extends ConsumerState<OrganizerProfileScreen> {
  final OrganizerService _organizerService = OrganizerService();
  final FollowService _followService = FollowService();
  Map<String, dynamic>? _organizerData;
  bool _isLoading = true;
  bool _isFollowing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadOrganizerData();
  }

  Future<void> _loadOrganizerData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final data = await _organizerService.getOrganizerById(widget.organizerId);
      setState(() {
        _organizerData = data;
        _isFollowing = data['isFollowing'] as bool? ?? false;
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _isLoading = false;
      });
    }
  }

  void _toggleFollow() {
    if (_organizerData == null) return;
    
    final currentStatus = _isFollowing;
    final organizerName = _organizerData!['name'] as String? ?? 'this organizer';
    
    // Instantly update UI
    setState(() {
      _isFollowing = !_isFollowing;
      // Optimistically update follower count
      if (_organizerData != null) {
        final stats = _organizerData!['stats'] as Map<String, dynamic>? ?? {};
        final currentCount = stats['followerCount'] as int? ?? 0;
        stats['followerCount'] = _isFollowing ? currentCount + 1 : currentCount - 1;
      }
    });
    
    // Show toast message at top right
    MinimalToast.showSuccess(
      context,
      message: _isFollowing 
        ? 'You just followed $organizerName'
        : 'You just unfollowed $organizerName',
      duration: const Duration(seconds: 2),
      position: ToastPosition.center,
    );
    
    // Call API in background
    _followService.toggleFollow(widget.organizerId).then((result) {
      if (mounted) {
        setState(() {
          _isFollowing = result['isFollowing'] as bool? ?? _isFollowing;
          // Update follower count from API response
          if (_organizerData != null) {
            final stats = _organizerData!['stats'] as Map<String, dynamic>? ?? {};
            stats['followerCount'] = result['followerCount'] as int? ?? stats['followerCount'];
          }
        });
      }
    }).catchError((e) {
      // Revert on error
      if (mounted) {
        setState(() {
          _isFollowing = currentStatus;
          // Revert follower count
          if (_organizerData != null) {
            final stats = _organizerData!['stats'] as Map<String, dynamic>? ?? {};
            final currentCount = stats['followerCount'] as int? ?? 0;
            stats['followerCount'] = currentStatus ? currentCount + 1 : currentCount - 1;
          }
        });
        MinimalToast.showError(
          context,
          message: 'Failed to update follow status',
          duration: const Duration(seconds: 2),
        );
      }
    });
  }

  String _formatNumber(int number) {
    if (number >= 1000000) {
      return '${(number / 1000000).toStringAsFixed(1)}M';
    } else if (number >= 1000) {
      return '${(number / 1000).toStringAsFixed(1)}K';
    }
    return number.toString();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: _isLoading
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
                        'Failed to load organizer',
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
                        onPressed: _loadOrganizerData,
                        child: const Text('Retry'),
                      ),
                    ],
                  ),
                )
              : _organizerData == null
                  ? const Center(child: Text('Organizer not found'))
                  : CustomScrollView(
                      slivers: [
                        // Header with organizer info
                            SliverAppBar(
                              expandedHeight: 160,
                              pinned: true,
                              backgroundColor: AppTheme.primaryColor.withOpacity(0.15),
                              leading: IconButton(
                                icon: const Icon(Icons.arrow_back),
                                color: AppTheme.textPrimary,
                                onPressed: () => Navigator.pop(context),
                              ),
                              flexibleSpace: FlexibleSpaceBar(
                                background: Container(
                                  decoration: BoxDecoration(
                                    color: AppTheme.primaryColor.withOpacity(0.15),
                                  ),
                              child: SafeArea(
                                child: Padding(
                                  padding: const EdgeInsets.only(left: 24, right: 24, top: 40, bottom: 24),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.center,
                                    children: [
                                      // Organizer Avatar (Left)
                                      Container(
                                        width: 70,
                                        height: 70,
                                        decoration: BoxDecoration(
                                          shape: BoxShape.circle,
                                          border: Border.all(
                                            color: AppTheme.borderColor,
                                            width: 3,
                                          ),
                                          boxShadow: [
                                            BoxShadow(
                                              color: Colors.black.withOpacity(0.2),
                                              blurRadius: 8,
                                              offset: const Offset(0, 2),
                                            ),
                                          ],
                                        ),
                                        child: ClipOval(
                                          child: (_organizerData!['avatar'] != null &&
                                                  (_organizerData!['avatar'] as String).isNotEmpty &&
                                                  (_organizerData!['avatar'] as String).trim().isNotEmpty)
                                              ? CachedNetworkImage(
                                                  imageUrl: (_organizerData!['avatar'] as String).trim(),
                                                  fit: BoxFit.contain,
                                                  placeholder: (context, url) => Container(
                                                    color: Colors.white.withOpacity(0.2),
                                                    child: const Center(
                                                      child: CircularProgressIndicator(
                                                        strokeWidth: 2,
                                                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                                                      ),
                                                    ),
                                                  ),
                                                  errorWidget: (context, url, error) {
                                                    final initials = getInitials(_organizerData!['name'] as String?);
                                                    final name = _organizerData!['name'] as String? ?? '';
                                                    return Container(
                                                      color: getAvatarColor(name).withOpacity(0.8),
                                                      child: Center(
                                                        child: Text(
                                                          initials,
                                                          style: AppTheme.heading2.copyWith(
                                                            color: Colors.white,
                                                            fontWeight: FontWeight.bold,
                                                            fontSize: 24,
                                                          ),
                                                        ),
                                                      ),
                                                    );
                                                  },
                                                )
                                              : Container(
                                                  color: getAvatarColor(_organizerData!['name'] as String? ?? '').withOpacity(0.8),
                                                  child: Center(
                                                    child: Text(
                                                      getInitials(_organizerData!['name'] as String?),
                                                      style: AppTheme.heading2.copyWith(
                                                        color: Colors.white,
                                                        fontWeight: FontWeight.bold,
                                                        fontSize: 24,
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                        ),
                                      ),
                                      const SizedBox(width: 16),
                                      // Name and Stats Column (Right of avatar)
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            // Organizer Name
                                            Text(
                                              _organizerData!['name'] as String? ?? 'Event Organizer',
                                              style: AppTheme.heading3.copyWith(
                                                color: AppTheme.textPrimary,
                                                fontWeight: FontWeight.bold,
                                                fontSize: 20,
                                              ),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                            const SizedBox(height: 6),
                                            // Stats Row
                                            Row(
                                              children: [
                                                _buildStatItem(
                                                  icon: Icons.event,
                                                  value: _formatNumber(
                                                    (_organizerData!['stats'] as Map<String, dynamic>)['eventCount'] as int? ?? 0,
                                                  ),
                                                  label: 'Events',
                                                ),
                                                const SizedBox(width: 24),
                                                _buildStatItem(
                                                  icon: Icons.people,
                                                  value: _formatNumber(
                                                    (_organizerData!['stats'] as Map<String, dynamic>)['followerCount'] as int? ?? 0,
                                                  ),
                                                  label: 'Followers',
                                                ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),

                        // Content
                        SliverToBoxAdapter(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Follow Button
                              Padding(
                                padding: const EdgeInsets.all(16),
                                child: SizedBox(
                                  width: double.infinity,
                                  child: ElevatedButton(
                                    onPressed: _toggleFollow,
                                    style: ElevatedButton.styleFrom(
                                      backgroundColor: _isFollowing ? AppTheme.surfaceColor : AppTheme.primaryColor,
                                      foregroundColor: Colors.white,
                                      padding: const EdgeInsets.symmetric(vertical: 14),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(12),
                                        side: BorderSide(
                                          color: _isFollowing ? AppTheme.borderColor : Colors.transparent,
                                          width: 1,
                                        ),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Icon(
                                          _isFollowing ? Icons.check : Icons.add,
                                          size: 20,
                                        ),
                                        const SizedBox(width: 8),
                                        Text(
                                          _isFollowing ? 'Following' : 'Follow',
                                          style: AppTheme.bodyLarge.copyWith(
                                            color: Colors.white,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),

                              // Events Section
                              if ((_organizerData!['events'] as List<dynamic>?)?.isNotEmpty ?? false) ...[
                                Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 24),
                                  child: Text(
                                    'Events',
                                    style: AppTheme.heading3.copyWith(
                                      color: AppTheme.textPrimary,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 16),
                                GridView.builder(
                                  shrinkWrap: true,
                                  physics: const NeverScrollableScrollPhysics(),
                                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 0),
                                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                                    crossAxisCount: 2,
                                    crossAxisSpacing: 6,
                                    mainAxisSpacing: 16,
                                    childAspectRatio: 0.8, // 4:5 aspect ratio
                                  ),
                                    itemCount: (_organizerData!['events'] as List<dynamic>).length,
                                    itemBuilder: (context, index) {
                                      final event = (_organizerData!['events'] as List<dynamic>)[index];
                                      final mappedEvent = EventMapper.mapToPopularEvent(event);
                                    // Add isFeatured flag if needed
                                    final isFeatured = _parseBoolean(event['is_featured']);
                                    return _buildGridEventCard({
                                      ...mappedEvent,
                                      'isFeatured': isFeatured,
                                    }, event);
                                  },
                                ),
                                const SizedBox(height: 24),
                              ] else ...[
                                Padding(
                                  padding: const EdgeInsets.all(32),
                                  child: Center(
                                    child: Column(
                                      children: [
                                        Icon(
                                          Icons.event_busy,
                                          size: 64,
                                          color: AppTheme.textSecondary.withOpacity(0.5),
                                        ),
                                        const SizedBox(height: 16),
                                        Text(
                                          'No events yet',
                                          style: AppTheme.bodyLarge.copyWith(
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        Text(
                                          'This organizer hasn\'t created any events',
                                          style: AppTheme.bodyMedium.copyWith(
                                            color: AppTheme.textSecondary.withOpacity(0.7),
                                          ),
                                          textAlign: TextAlign.center,
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ],
                    ),
    );
  }

  Widget _buildStatItem({
    required IconData icon,
    required String value,
    required String label,
  }) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
            fontSize: 18,
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: AppTheme.bodySmall.copyWith(
            color: AppTheme.textSecondary,
            fontSize: 12,
          ),
        ),
      ],
    );
  }

  // Helper method to parse boolean from backend
  bool _parseBoolean(dynamic value) {
    if (value == null) return false;
    if (value is bool) return value;
    if (value is int) return value == 1;
    if (value is String) {
      return value.toLowerCase() == 'true' || value == '1';
    }
    return false;
  }

  // Build event card for grid view (matching explore screen style)
  Widget _buildGridEventCard(Map<String, dynamic> mappedEvent, Map<String, dynamic> event) {
    final String title = mappedEvent['title'] as String;
    final String coverImageUrl = mappedEvent['coverImageUrl'] as String? ?? '';
    final String location = mappedEvent['location'] as String? ?? '';
    final bool isFeatured = (mappedEvent['isFeatured'] as bool?) ?? false;

    return GestureDetector(
      onTap: () {
        final startDate = EventMapper.parseDateTime(event['start_date']);
        final endDate = EventMapper.parseDateTime(event['end_date']);
        
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => EventDetailsScreen(
              eventId: event['id'] as String,
              title: event['title'] as String,
              coverImageUrl: event['cover_image_url'] as String? ?? '',
              startDate: startDate,
              endDate: endDate,
              venue: event['venue'] as String? ?? '',
              address: event['location_address'] as String? ?? '',
              city: event['location_city'] as String? ?? '',
              state: event['location_state'] as String? ?? '',
              country: event['location_country'] as String? ?? '',
              latitude: (event['location_latitude'] != null) 
                  ? (event['location_latitude'] is num 
                      ? (event['location_latitude'] as num).toDouble()
                      : double.tryParse(event['location_latitude'].toString()))
                  : null,
              longitude: (event['location_longitude'] != null)
                  ? (event['location_longitude'] is num
                      ? (event['location_longitude'] as num).toDouble()
                      : double.tryParse(event['location_longitude'].toString()))
                  : null,
              organizerId: event['organizer_id'] as String? ?? widget.organizerId,
              organizerName: _organizerData!['name'] as String? ?? 'Event Organizer',
              organizerAvatarUrl: _organizerData!['avatar'] as String?,
              categoryName: (event['category_name'] as String?) ?? '',
              description: event['description'] as String? ?? '',
              attendeeCount: event['attendee_count'] as int? ?? 0,
              attendeeAvatars: null,
              isBookmarked: false,
            ),
          ),
        );
      },
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(12),
          color: Theme.of(context).cardColor,
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(12),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Event Image
              (coverImageUrl.isNotEmpty && coverImageUrl.trim().isNotEmpty)
                  ? CachedNetworkImage(
                      imageUrl: coverImageUrl.trim(),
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
              // Featured Badge (if featured)
              if (isFeatured)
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
                      if (location.isNotEmpty) ...[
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
                                location,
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
                        title,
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

