import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:intl/intl.dart';
import 'dart:async';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/features/events/presentation/widgets/popular_event_card.dart';
import 'package:mobile_app/features/events/presentation/widgets/directions_widget.dart';
import 'package:mobile_app/features/events/presentation/screens/ticket_selection_screen.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/providers/tickets_provider.dart';
import 'package:mobile_app/features/events/presentation/screens/recommended_events_screen.dart';
import 'package:mobile_app/shared/widgets/event_community_card.dart';
import 'package:mobile_app/features/community/presentation/screens/event_community_screen.dart';
import 'package:mobile_app/core/services/bookmark_service.dart';
import 'package:mobile_app/core/services/community_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';
import 'package:mobile_app/core/utils/avatar_utils.dart' show buildAvatar;

class EventDetailsScreen extends ConsumerStatefulWidget {
  final String eventId;
  final String title;
  final String coverImageUrl;
  final DateTime startDate;
  final DateTime endDate;
  final String venue;
  final String address;
  final String city;
  final String state;
  final String country;
  final double? latitude;
  final double? longitude;
  final String organizerId;
  final String organizerName;
  final String? organizerAvatarUrl;
  final String categoryName;
  final String description;
  final int attendeeCount;
  final List<String>? attendeeAvatars;
  final bool isBookmarked;

  const EventDetailsScreen({
    super.key,
    required this.eventId,
    required this.title,
    required this.coverImageUrl,
    required this.startDate,
    required this.endDate,
    required this.venue,
    required this.address,
    required this.city,
    this.state = '',
    required this.country,
    this.latitude,
    this.longitude,
    required this.organizerId,
    required this.organizerName,
    this.organizerAvatarUrl,
    this.categoryName = '',
    required this.description,
    this.attendeeCount = 0,
    this.attendeeAvatars,
    this.isBookmarked = false,
  });

  @override
  ConsumerState<EventDetailsScreen> createState() => _EventDetailsScreenState();
}

class _EventDetailsScreenState extends ConsumerState<EventDetailsScreen> {
  late bool _isBookmarked;
  late bool _isFollowing;
  final ScrollController _scrollController = ScrollController();
  bool _isScrolledPastImage = false;
  Timer? _countdownTimer;
  String _countdownText = '';
  bool _hasPreloadedTickets = false; // Flag to ensure preload only happens once
  
  // Community state
  bool _hasTicket = false;
  bool _isCommunityMember = false;
  int _communityMemberCount = 0;
  bool _isLoadingCommunity = false;
  
  final CommunityService _communityService = CommunityService();
  
  // TEMPORARY: For testing chat screen - Change true to false when done testing
  static const bool _debugMode = true; // Set to false to disable debug mode
  
  bool get _hasTicketOrDebug => _hasTicket || _debugMode;

  // Mock recommended events data
  final List<Map<String, dynamic>> _recommendedEvents = [
    {
      'id': 'rec1',
      'title': 'Summer Music Festival',
      'coverImageUrl': 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?w=400',
      'location': 'New York, USA',
    },
    {
      'id': 'rec2',
      'title': 'Tech Conference 2024',
      'coverImageUrl': 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=400',
      'location': 'San Francisco, USA',
    },
    {
      'id': 'rec3',
      'title': 'Food & Wine Expo',
      'coverImageUrl': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400',
      'location': 'Paris, France',
    },
    {
      'id': 'rec4',
      'title': 'Jazz Night Live',
      'coverImageUrl': 'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400',
      'location': 'Chicago, USA',
    },
    {
      'id': 'rec5',
      'title': 'Art Gallery Opening',
      'coverImageUrl': 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=400',
      'location': 'London, UK',
    },
  ];

  @override
  void initState() {
    super.initState();
    _isBookmarked = widget.isBookmarked;
    _isFollowing = false;
    _scrollController.addListener(_onScroll);
    _updateCountdown();
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) => _updateCountdown());
    
    // Load community status
    _loadCommunityStatus();
  }
  
  Future<void> _loadCommunityStatus() async {
    setState(() {
      _isLoadingCommunity = true;
    });
    
    try {
      final status = await _communityService.checkMembership(widget.eventId);
      setState(() {
        _hasTicket = status['hasTicket'] as bool? ?? false;
        _isCommunityMember = status['isMember'] as bool? ?? false;
        _communityMemberCount = status['memberCount'] as int? ?? 0;
      });
    } catch (e) {
      print('Error loading community status: $e');
      // On error, try to get just the member count (public endpoint)
      try {
        final count = await _communityService.getMemberCount(widget.eventId);
        setState(() {
          _communityMemberCount = count;
        });
      } catch (e2) {
        print('Error loading member count: $e2');
      }
    } finally {
      setState(() {
        _isLoadingCommunity = false;
      });
    }
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScroll);
    _scrollController.dispose();
    _countdownTimer?.cancel();
    super.dispose();
  }

  void _handlePreviewCommunity() {
    // Show preview dialog or navigate to preview screen
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.groups_rounded,
              color: AppTheme.primaryColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Text(
              'Event Community',
              style: AppTheme.heading3.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Join the community to connect with other attendees!',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppTheme.primaryColor.withOpacity(0.08),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppTheme.primaryColor.withOpacity(0.15),
                ),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    color: AppTheme.primaryColor,
                    size: 20,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      'Purchase a ticket to join the community and see who\'s going around you',
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textPrimary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'Close',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.of(context).pop();
              // Ensure tickets are preloaded before navigating
              ref.read(ticketsProvider.notifier).preloadTickets(widget.eventId);
              // Navigate to ticket selection
              Navigator.push(
                context,
                MaterialPageRoute(
                  builder: (context) => TicketSelectionScreen(
                    eventId: widget.eventId,
                    eventTitle: widget.title,
                  ),
                ),
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              elevation: 0,
            ),
            child: const Text('Buy Ticket'),
          ),
        ],
      ),
    );
  }

  Future<void> _handleBookTickets() async {
    try {
      // Load tickets to check sale start date
      final ticketsState = ref.read(ticketsProvider);
      var tickets = ticketsState.getTicketsForEvent(widget.eventId);
      
      // If tickets are not loaded yet, load them first
      if (tickets.isEmpty) {
        await ref.read(ticketsProvider.notifier).loadEventTickets(widget.eventId);
        final updatedTicketsState = ref.read(ticketsProvider);
        final updatedTickets = updatedTicketsState.getTicketsForEvent(widget.eventId);
        
        if (updatedTickets.isEmpty) {
          // No tickets available
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(
                content: const Text('No tickets available for this event'),
                backgroundColor: AppTheme.errorColor,
              ),
            );
          }
          return;
        }
        
        // Check ticket sale start dates
        final earliestSaleStartDate = _getEarliestTicketSaleStartDate(updatedTickets);
        
        // If no sale start dates found, allow booking
        if (earliestSaleStartDate == null) {
          // Navigate to ticket selection
          if (mounted) {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => TicketSelectionScreen(
                  eventId: widget.eventId,
                  eventTitle: widget.title,
                ),
              ),
            );
          }
          return;
        }
        
        // Check if tickets have started selling
        final now = DateTime.now();
        if (now.isBefore(earliestSaleStartDate)) {
          // Tickets haven't started selling yet
          if (mounted) {
            _showTicketSaleNotStartedDialog(earliestSaleStartDate);
          }
          return;
        }
      } else {
        // Tickets are already loaded, check sale start dates
        final earliestSaleStartDate = _getEarliestTicketSaleStartDate(tickets);
        
        // If no sale start dates found, allow booking
        if (earliestSaleStartDate == null) {
          // Navigate to ticket selection
          if (mounted) {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => TicketSelectionScreen(
                  eventId: widget.eventId,
                  eventTitle: widget.title,
                ),
              ),
            );
          }
          return;
        }
        
        // Check if tickets have started selling
        final now = DateTime.now();
        if (now.isBefore(earliestSaleStartDate)) {
          // Tickets haven't started selling yet
          if (mounted) {
            _showTicketSaleNotStartedDialog(earliestSaleStartDate);
          }
          return;
        }
      }
      
      // Tickets are on sale, navigate to ticket selection
      if (mounted) {
        // Ensure tickets are preloaded before navigating
        ref.read(ticketsProvider.notifier).preloadTickets(widget.eventId);
        // Navigate to ticket selection
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => TicketSelectionScreen(
              eventId: widget.eventId,
              eventTitle: widget.title,
            ),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error checking tickets: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
  }
  
  DateTime? _getEarliestTicketSaleStartDate(List<Map<String, dynamic>> tickets) {
    DateTime? earliestSaleStartDate;
    
    for (final ticket in tickets) {
      final saleStartStr = ticket['sale_start_date']?.toString() ?? '';
      if (saleStartStr.isNotEmpty) {
        final saleStart = DateTime.tryParse(saleStartStr);
        if (saleStart != null) {
          if (earliestSaleStartDate == null || saleStart.isBefore(earliestSaleStartDate)) {
            earliestSaleStartDate = saleStart;
          }
        }
      }
    }
    
    return earliestSaleStartDate;
  }

  void _showTicketSaleNotStartedDialog(DateTime saleStartDate) {
    final dateFormat = DateFormat('d MMMM, yyyy');
    final timeFormat = DateFormat('h:mma');
    final formattedDate = '${dateFormat.format(saleStartDate)} at ${timeFormat.format(saleStartDate)}';
    
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.schedule_rounded,
              color: AppTheme.primaryColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Tickets Not Available Yet',
                style: AppTheme.heading3.copyWith(
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
        content: Text(
          'This event tickets has not started selling yet, check back on $formattedDate',
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
            height: 1.5,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'OK',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.primaryColor,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _handleJoinCommunity() {
    // Show join confirmation or directly join
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        title: Row(
          children: [
            Icon(
              Icons.group_add_rounded,
              color: AppTheme.primaryColor,
              size: 24,
            ),
            const SizedBox(width: 12),
            Text(
              'Join Community',
              style: AppTheme.heading3.copyWith(
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
        content: Text(
          'You\'ll be able to chat with other attendees, share experiences, and make new friends!',
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.of(context).pop(); // Close join dialog
              
              // Show loading
              showDialog(
                context: context,
                barrierDismissible: false,
                builder: (context) => const Center(
                  child: CircularProgressIndicator(),
                ),
              );
              
              try {
                final result = await _communityService.joinCommunity(widget.eventId);
                
                if (mounted) {
                  Navigator.of(context).pop(); // Close loading
                  
                  setState(() {
                    _isCommunityMember = result['isMember'] as bool? ?? true;
                    _communityMemberCount = result['memberCount'] as int? ?? _communityMemberCount + 1;
                  });
                  
                  // Show success bottom sheet with button to view chat
                  _showJoinSuccessDialog();
                }
              } catch (e) {
                if (mounted) {
                  Navigator.of(context).pop(); // Close loading
                  
                  // Show error message
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        e.toString().replaceAll('Exception: ', ''),
                      ),
                      backgroundColor: AppTheme.errorColor,
                    ),
                  );
                }
              }
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primaryColor,
              foregroundColor: Colors.white,
              elevation: 0,
            ),
            child: const Text('Join'),
          ),
        ],
      ),
    );
  }

  void _updateCountdown() {
    final now = DateTime.now();
    final difference = widget.startDate.difference(now);

    if (difference.isNegative) {
      setState(() {
        _countdownText = 'Event has started';
      });
      _countdownTimer?.cancel();
      return;
    }

    final days = difference.inDays;
    final hours = difference.inHours % 24;

    setState(() {
      _countdownText = 'Event starts in: $days days, $hours hours';
    });
  }

  void _onScroll() {
    // Image height is 300, so when scrolled past that point, change colors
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

  void _toggleBookmark() {
    final currentStatus = _isBookmarked;
    
    // Instantly toggle UI state
    setState(() {
      _isBookmarked = !_isBookmarked;
    });
    
    // Show minimal toast
    MinimalToast.showSuccess(
      context,
      message: !currentStatus 
        ? 'Added to favorites' 
        : 'Removed from favorites',
      duration: const Duration(seconds: 1),
    );
    
    // Toggle bookmark on backend (fire and forget)
    final bookmarkService = BookmarkService();
    bookmarkService.toggleBookmark(widget.eventId).then((_) {
      // Success - no action needed
    }).catchError((e) {
      // Revert on error
      if (mounted) {
        setState(() {
          _isBookmarked = currentStatus;
        });
        MinimalToast.showError(
          context,
          message: 'Failed to update',
          duration: const Duration(seconds: 2),
        );
      }
    });
  }

  void _toggleFollow() {
    setState(() {
      _isFollowing = !_isFollowing;
    });
  }

  /// Calculate image height based on aspect ratio with min/max constraints
  double _calculateImageHeight(BuildContext context) {
    // Default aspect ratio (16:9) - common for event cover images
    const double defaultAspectRatio = 16 / 9;
    const double minHeight = 250.0;
    const double maxHeight = 400.0;
    
    // Get screen width
    final double screenWidth = MediaQuery.of(context).size.width;
    
    // Calculate height based on aspect ratio
    double calculatedHeight = screenWidth / defaultAspectRatio;
    
    // Apply constraints
    if (calculatedHeight < minHeight) {
      calculatedHeight = minHeight;
    } else if (calculatedHeight > maxHeight) {
      calculatedHeight = maxHeight;
    }
    
    return calculatedHeight;
  }

  void _showFullscreenImage(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (context) => Scaffold(
          backgroundColor: Colors.black,
          body: Stack(
            children: [
              Center(
                child: Hero(
                  tag: 'event_image_${widget.eventId}',
                  child: InteractiveViewer(
                    minScale: 0.5,
                    maxScale: 4.0,
                    child: (widget.coverImageUrl.isNotEmpty && widget.coverImageUrl.trim().isNotEmpty)
                        ? CachedNetworkImage(
                            imageUrl: widget.coverImageUrl.trim(),
                            fit: BoxFit.contain,
                            placeholder: (context, url) => const Center(
                              child: CircularProgressIndicator(color: Colors.white),
                            ),
                            errorWidget: (context, url, error) => const Center(
                              child: Icon(
                                Icons.error_outline,
                                size: 64,
                                color: Colors.white,
                              ),
                            ),
                          )
                        : const Center(
                            child: Icon(
                              Icons.event,
                              size: 64,
                              color: Colors.white,
                            ),
                          ),
                  ),
                ),
              ),
              SafeArea(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        decoration: BoxDecoration(
                          color: Colors.black.withOpacity(0.5),
                          shape: BoxShape.circle,
                        ),
                        child: IconButton(
                          icon: const Icon(Icons.close, color: Colors.white),
                          onPressed: () => Navigator.of(context).pop(),
                        ),
                      ),
                      Container(
                        decoration: BoxDecoration(
                          color: Colors.black.withOpacity(0.5),
                          shape: BoxShape.circle,
                        ),
                        child: IconButton(
                          icon: const Icon(Icons.download_outlined, color: Colors.white),
                          onPressed: () {
                            // TODO: Implement download functionality
                          },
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
    );
  }

  @override
  Widget build(BuildContext context) {
    // Preload tickets for this event in background (for instant loading on navigation)
    // Use addPostFrameCallback to ensure widget is fully built and ref is available
    if (!_hasPreloadedTickets) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) {
          ref.read(ticketsProvider.notifier).preloadTickets(widget.eventId);
          _hasPreloadedTickets = true;
        }
      });
    }
    final dateFormat = DateFormat('d MMMM, yyyy');
    final dayFormat = DateFormat('EEEE');
    final timeFormat = DateFormat('h:mma');
    final fullAddress = widget.state.isNotEmpty
        ? '${widget.address} ${widget.city}, ${widget.state}, ${widget.country}'
        : '${widget.address} ${widget.city}, ${widget.country}';

    return Scaffold(
      backgroundColor: Colors.white,
      body: Stack(
        children: [
          // Scrollable content
          CustomScrollView(
            controller: _scrollController,
            slivers: [
              // App Bar with Image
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
                title: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'Event Details',
                      style: AppTheme.heading3.copyWith(
                        color: _isScrolledPastImage ? AppTheme.textPrimary : Colors.white,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
                titleSpacing: 0,
                actions: [
                  Container(
                    margin: const EdgeInsets.all(8),
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.9),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: IconButton(
                      icon: Icon(
                        _isBookmarked ? Icons.bookmark : Icons.bookmark_border,
                        color: _isBookmarked ? AppTheme.primaryColor : AppTheme.textPrimary,
                      ),
                      onPressed: _toggleBookmark,
                      padding: EdgeInsets.zero,
                    ),
                  ),
                ],
                flexibleSpace: FlexibleSpaceBar(
                  background: GestureDetector(
                    onTap: () => _showFullscreenImage(context),
                    child: ClipRRect(
                      borderRadius: const BorderRadius.only(
                        bottomLeft: Radius.circular(32),
                        bottomRight: Radius.circular(32),
                      ),
                      child: Container(
                        color: Colors.black, // Background color for letterboxing
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            Hero(
                              tag: 'event_image_${widget.eventId}',
                              child: (widget.coverImageUrl.isNotEmpty && widget.coverImageUrl.trim().isNotEmpty)
                                  ? CachedNetworkImage(
                                      imageUrl: widget.coverImageUrl.trim(),
                                      fit: BoxFit.contain,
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
                            ),
                            // Dark overlay for better text visibility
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
                            // Tap indicator icon
                          Positioned(
                            top: 120,
                            right: 24,
                            child: Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: Colors.black.withOpacity(0.5),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.fullscreen,
                                color: Colors.white,
                                size: 20,
                              ),
                            ),
                          ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              // Content with spacing for floating card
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
                      const SizedBox(height: 24), // Space after image
                      // Countdown Timer
                      if (_countdownText.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 24),
                          child: Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: AppTheme.primaryColor.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.access_time,
                                  color: AppTheme.primaryColor,
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  _countdownText,
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.primaryColor,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      if (_countdownText.isNotEmpty) const SizedBox(height: 16),
                      // Event Title
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child: Text(
                        widget.title,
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
                  title: dateFormat.format(widget.startDate),
                  subtitle: '${dayFormat.format(widget.startDate)}, ${timeFormat.format(widget.startDate)} - ${timeFormat.format(widget.endDate)}',
                ),
                const SizedBox(height: 20),
                // Location Section
                _buildInfoSection(
                  icon: Icons.location_on,
                  title: widget.venue,
                  subtitle: fullAddress,
                ),
                const SizedBox(height: 20),
                // Get Directions Widget
                DirectionsWidget(
                  venue: widget.venue,
                  address: widget.address,
                  city: widget.city,
                  state: widget.state,
                  country: widget.country,
                  latitude: widget.latitude,
                  longitude: widget.longitude,
                ),
                const SizedBox(height: 20),
                // Organizer Section
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Row(
                    children: [
                      // Organizer Icon
                      ClipRRect(
                        borderRadius: BorderRadius.circular(12),
                        child: buildAvatar(
                          imageUrl: widget.organizerAvatarUrl,
                          name: widget.organizerName,
                          size: 48,
                          fontSize: 18,
                        ),
                      ),
                      const SizedBox(width: 16),
                      // Organizer Info
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              widget.organizerName,
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textPrimary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'Organizer',
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      // Follow Button
                      OutlinedButton(
                        onPressed: _toggleFollow,
                        style: OutlinedButton.styleFrom(
                          backgroundColor: _isFollowing ? AppTheme.primaryColor.withOpacity(0.1) : Colors.transparent,
                          foregroundColor: AppTheme.primaryColor,
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                          minimumSize: const Size(0, 32),
                          side: BorderSide(color: AppTheme.primaryColor, width: 1),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(8),
                          ),
                        ),
                        child: Text(
                          _isFollowing ? 'Following' : 'Follow',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.primaryColor,
                            fontWeight: FontWeight.w600,
                            fontSize: 12,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 32),
                // Event Community Card
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: EventCommunityCard(
                    eventId: widget.eventId,
                    memberCount: _communityMemberCount,
                    hasTicket: _hasTicketOrDebug,
                    isMember: _isCommunityMember,
                    onJoinTap: _hasTicketOrDebug && !_isCommunityMember ? _handleJoinCommunity : null,
                    onPreviewTap: !_hasTicketOrDebug ? _handlePreviewCommunity : null,
                    onOpenChatTap: _isCommunityMember ? () {
                      Navigator.push(
                        context,
                        MaterialPageRoute(
                          builder: (context) => EventCommunityScreen(
                            eventId: widget.eventId,
                            eventTitle: widget.title,
                            initialMemberCount: _communityMemberCount,
                          ),
                        ),
                      );
                    } : null,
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
                        widget.description,
                        style: AppTheme.bodyMedium.copyWith(
                          color: AppTheme.textPrimary,
                          height: 1.6,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 32),
                // Recommended Events Section
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'Recommended Events',
                        style: AppTheme.heading3.copyWith(
                          color: AppTheme.textPrimary,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      TextButton(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder: (context) => const RecommendedEventsScreen(),
                            ),
                          );
                        },
                        child: Text(
                          'See all',
                          style: AppTheme.bodyMedium.copyWith(
                            color: AppTheme.primaryColor,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                // Recommended Events Carousel
                SizedBox(
                  height: 200,
                  child: ListView.builder(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    itemCount: _recommendedEvents.length,
                    itemBuilder: (context, index) {
                      final event = _recommendedEvents[index];
                      return PopularEventCard(
                        id: event['id'],
                        title: event['title'],
                        coverImageUrl: event['coverImageUrl'],
                        location: event['location'],
                        onTap: () {
                          // TODO: Navigate to event details
                          // For now, we can navigate to the same screen with different data
                        },
                      );
                    },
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
      bottomNavigationBar: Container(
        padding: const EdgeInsets.all(24),
        decoration: const BoxDecoration(
          color: Colors.white,
        ),
        child: ElevatedButton(
          onPressed: () => _handleBookTickets(),
          style: ElevatedButton.styleFrom(
            backgroundColor: AppTheme.primaryColor,
            foregroundColor: Colors.white,
            padding: const EdgeInsets.symmetric(vertical: 16),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            elevation: 0,
          ),
          child: Text(
            'Book Ticket',
            style: AppTheme.bodyLarge.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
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
          // Icon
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
          // Text Content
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

  void _showJoinSuccessDialog() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isDismissible: true,
      builder: (context) => Container(
        padding: const EdgeInsets.all(24),
        decoration: BoxDecoration(
          color: const Color(0xFFFDFDFE),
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
            // Success Icon
            Container(
              width: 64,
              height: 64,
              decoration: BoxDecoration(
                color: AppTheme.successColor.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: Icon(
                Icons.check_circle_rounded,
                color: AppTheme.successColor,
                size: 40,
              ),
            ),
            const SizedBox(height: 20),
            // Title
            Text(
              'You\'ve joined the community!',
              style: AppTheme.heading3.copyWith(
                color: AppTheme.textPrimary,
                fontWeight: FontWeight.bold,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            // Description
            Text(
              'Connect with other attendees and see who\'s going around you',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 32),
            // Primary Button - View Chat
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.of(context).pop(); // Close bottom sheet
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder: (context) => EventCommunityScreen(
                        eventId: widget.eventId,
                        eventTitle: widget.title,
                        initialMemberCount: _communityMemberCount,
                      ),
                    ),
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.primaryColor,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.chat_rounded,
                      size: 20,
                      color: Colors.white,
                    ),
                    const SizedBox(width: 8),
                    Flexible(
                      child: Text(
                        'Join the community to see who\'s going around me',
                        style: AppTheme.bodyMedium.copyWith(
                          color: Colors.white,
                          fontWeight: FontWeight.w600,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            // Secondary Button - Close
            SizedBox(
              width: double.infinity,
              child: TextButton(
                onPressed: () => Navigator.of(context).pop(),
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: Text(
                  'Maybe Later',
                  style: AppTheme.bodyMedium.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
              ),
            ),
            SizedBox(height: MediaQuery.of(context).viewInsets.bottom),
          ],
        ),
      ),
    );
  }
}

