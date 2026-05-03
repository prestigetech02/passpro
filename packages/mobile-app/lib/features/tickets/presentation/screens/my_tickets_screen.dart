import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/bookings_provider.dart';
import 'package:mobile_app/features/tickets/presentation/screens/ticket_order_details_screen.dart';
import 'package:mobile_app/features/community/presentation/screens/event_community_screen.dart';
import 'package:mobile_app/shared/widgets/event_image.dart';
import 'package:mobile_app/shared/widgets/tickets_skeleton_loader.dart';

class MyTicketsScreen extends ConsumerStatefulWidget {
  const MyTicketsScreen({super.key});

  @override
  ConsumerState<MyTicketsScreen> createState() => _MyTicketsScreenState();
}

class _MyTicketsScreenState extends ConsumerState<MyTicketsScreen> {
  bool _hasLoaded = false;
  @override
  Widget build(BuildContext context) {
    final bookingsState = ref.watch(bookingsProvider);
    final filteredTickets = bookingsState.filteredTickets;
    final bookingsNotifier = ref.read(bookingsProvider.notifier);
    
    // Load bookings on first build
    if (!_hasLoaded) {
      _hasLoaded = true;
      Future.microtask(() {
        if (mounted) {
          bookingsNotifier.loadBookings();
        }
      });
    }
    
    // Show all tickets - both upcoming and attended
    // Filter to show tickets with valid statuses
    final displayTickets = filteredTickets.where((ticket) {
      final status = ticket['status']?.toString().toLowerCase() ?? '';
      // Show all tickets with valid statuses: attended, upcoming, paid, confirmed
      return status == 'attended' || 
             status == 'upcoming' || 
             status == 'paid' || 
             status == 'confirmed' ||
             status == 'pending';
    }).toList();
    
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
          'My Tickets',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
      ),
      body: Column(
        children: [
          // Content
          Expanded(
            child: bookingsState.isLoading && bookingsState.bookings.isEmpty
                ? const TicketsSkeletonLoader()
                : bookingsState.error != null && bookingsState.bookings.isEmpty
                    ? Center(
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
                              'Failed to load tickets',
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Text(
                              bookingsState.error!,
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                              textAlign: TextAlign.center,
                            ),
                            const SizedBox(height: 16),
                            ElevatedButton(
                              onPressed: () => bookingsNotifier.loadBookings(forceRefresh: true),
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.primaryColor,
                              ),
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    : displayTickets.isEmpty
                        ? Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.confirmation_number_outlined,
                                  size: 64,
                                  color: AppTheme.textSecondary.withOpacity(0.5),
                                ),
                                const SizedBox(height: 16),
                                Text(
                                  'No tickets yet',
                                  style: AppTheme.bodyLarge.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Your past event tickets will appear here',
                                  style: AppTheme.bodyMedium.copyWith(
                                    color: AppTheme.textSecondary.withOpacity(0.7),
                                  ),
                                ),
                              ],
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: () => bookingsNotifier.refreshBookings(),
                            child: Stack(
                              children: [
                                ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: displayTickets.length,
                                  itemBuilder: (context, index) {
                                    final ticket = displayTickets[index];
                                    return _buildTicketCard(context, ticket);
                                  },
                                ),
                                // Show subtle loading indicator at top when refreshing
                                if (bookingsState.isRefreshing)
                                  Positioned(
                                    top: 0,
                                    left: 0,
                                    right: 0,
                                    child: Container(
                                      height: 3,
                                      child: LinearProgressIndicator(
                                        backgroundColor: Colors.transparent,
                                        valueColor: AlwaysStoppedAnimation<Color>(
                                          AppTheme.primaryColor,
                                        ),
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
          ),
        ],
      ),
    );
  }


  Widget _buildTicketCard(BuildContext context, Map<String, dynamic> ticket) {
    // TODO: Check from API if event has community and if user has joined
    final bool hasCommunity = true; // Mock: assume all events have community
    final bool isCommunityMember = ticket['id'] == '1' || ticket['id'] == '2'; // Mock: some joined
    final status = ticket['status']?.toString().toLowerCase() ?? 'pending';
    final statusLabel = status == 'attended' ? 'Attended' : 
                       status == 'upcoming' ? 'Upcoming' : 
                       status == 'pending' ? 'Pending' : 'Cancelled';
    final statusColor = status == 'upcoming' ? AppTheme.successColor :
                       status == 'attended' ? AppTheme.errorColor :
                       status == 'pending' ? AppTheme.warningColor :
                       AppTheme.errorColor;
    
    return GestureDetector(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder: (context) => TicketOrderDetailsScreen(
              ticketOrder: ticket,
            ),
          ),
        );
      },
      child: Container(
        margin: const EdgeInsets.only(bottom: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Event Image
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(16),
                    bottomLeft: Radius.circular(16),
                  ),
                  child: EventImage(
                    imageUrl: ticket['image']?.toString(),
                    aspectRatio: 1.0,
                    borderRadius: 0,
                    width: 120,
                  ),
                ),
                // Chat Bubble Badge - if has community
                if (hasCommunity)
                  Positioned(
                    top: 8,
                    right: 8,
                    child: GestureDetector(
                      onTap: () {
                        // Navigate to community
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (context) => EventCommunityScreen(
                              eventId: ticket['eventId'] as String,
                              eventTitle: ticket['title'] as String,
                              initialMemberCount: 245, // TODO: Get from API
                            ),
                          ),
                        );
                      },
                      child: Container(
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          color: AppTheme.primaryColor,
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: Colors.white,
                            width: 2,
                          ),
                        ),
                        child: Icon(
                          isCommunityMember ? Icons.chat_rounded : Icons.chat_bubble_outline_rounded,
                          size: 16,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(width: 16),

            // Event Details
            Expanded(
              child: Padding(
                padding: const EdgeInsets.only(
                  top: 12,
                  bottom: 12,
                  right: 16,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Status Badge and Ticket Count Row
                    Row(
                      children: [
                        // Status Badge
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: statusColor.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            statusLabel,
                            style: AppTheme.bodySmall.copyWith(
                              color: statusColor,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                        const Spacer(),
                        // Ticket Count
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.confirmation_number,
                              size: 14,
                              color: AppTheme.primaryColor,
                            ),
                            const SizedBox(width: 4),
                            Text(
                              '${ticket['ticketCount']} ${ticket['ticketCount'] == 1 ? 'ticket' : 'tickets'}',
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),

                    // Event Title
                    Text(
                      ticket['title'] as String? ?? 'Event',
                      style: AppTheme.bodyLarge.copyWith(
                        color: AppTheme.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 8),

                    // Venue
                    Row(
                      children: [
                        Icon(
                          Icons.location_on,
                          size: 14,
                          color: AppTheme.textSecondary,
                        ),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            ticket['venue']?.toString() ?? 'Venue TBA',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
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

