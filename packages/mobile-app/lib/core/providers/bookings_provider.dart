import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../services/booking_service.dart';

class BookingsState {
  final List<Map<String, dynamic>> bookings;
  final bool isLoading;
  final String? error;
  final DateTime? lastFetched;
  final bool isRefreshing;

  BookingsState({
    this.bookings = const [],
    this.isLoading = false,
    this.error,
    this.lastFetched,
    this.isRefreshing = false,
  });

  BookingsState copyWith({
    List<Map<String, dynamic>>? bookings,
    bool? isLoading,
    String? error,
    DateTime? lastFetched,
    bool? isRefreshing,
    bool clearError = false,
  }) {
    return BookingsState(
      bookings: bookings ?? this.bookings,
      isLoading: isLoading ?? this.isLoading,
      error: clearError ? null : (error ?? this.error),
      lastFetched: lastFetched ?? this.lastFetched,
      isRefreshing: isRefreshing ?? this.isRefreshing,
    );
  }

  bool get isCacheStale {
    if (lastFetched == null) return true;
    final now = DateTime.now();
    final difference = now.difference(lastFetched!);
    return difference.inMinutes > 5; // Cache expires after 5 minutes
  }

  /// Get filtered tickets (for my tickets screen)
  List<Map<String, dynamic>> get filteredTickets {
    return bookings.map((booking) {
      final event = booking['event'] as Map<String, dynamic>?;
      final ticket = booking['ticket'] as Map<String, dynamic>?;
      final status = booking['status'] as String? ?? 'pending';
      
      // Determine if event is past
      final endDateStr = event?['end_date']?.toString();
      DateTime? endDate;
      if (endDateStr != null) {
        try {
          endDate = DateTime.tryParse(endDateStr) ?? 
                   DateTime.tryParse(endDateStr.replaceAll(' ', 'T'));
        } catch (e) {
          endDate = null;
        }
      }
      
      final isPast = endDate != null && endDate.isBefore(DateTime.now());
      final displayStatus = isPast && status == 'paid' ? 'attended' : 
                           status == 'paid' ? 'upcoming' : 
                           status;

      // Build location string properly
      final city = event?['location_city']?.toString().trim() ?? '';
      final country = event?['location_country']?.toString().trim() ?? '';
      String location;
      if (city.isNotEmpty && country.isNotEmpty) {
        location = '$city, $country';
      } else if (city.isNotEmpty) {
        location = city;
      } else if (country.isNotEmpty) {
        location = country;
      } else {
        location = 'Location TBA';
      }
      
      // Get price/amount from booking or transaction
      final transaction = booking['transaction'] as Map<String, dynamic>?;
      final totalAmount = transaction?['total_amount'] ?? 
                         booking['total_amount'] ?? 
                         booking['amount'] ?? 
                         null;
      final price = ticket?['price'] ?? booking['price'] ?? null;
      
      return {
        'id': booking['id'] ?? '',
        'eventId': booking['event_id'] ?? '',
        'title': event?['title'] ?? 'Event',
        'image': event?['cover_image_url'] ?? '',
        'venue': event?['venue'] ?? '',
        'location': location,
        'status': displayStatus,
        'endDate': endDate,
        'ticketCount': booking['quantity'] ?? 1,
        'ticketType': ticket?['type_name'] ?? 'Ticket',
        'purchaseDate': booking['created_at'],
        'qrCode': booking['qr_code'],
        if (totalAmount != null) 'total_amount': totalAmount,
        if (price != null) 'price': price,
      };
    }).toList();
  }
}

class BookingsNotifier extends StateNotifier<BookingsState> {
  final BookingService _bookingService;

  BookingsNotifier(this._bookingService) : super(BookingsState());

  Future<void> loadBookings({bool forceRefresh = false}) async {
    if (state.isLoading && !forceRefresh) return;
    
    // Use cache if available and not stale (unless forcing refresh)
    if (!forceRefresh && !state.isCacheStale && state.bookings.isNotEmpty) {
      // Cache is valid, but refresh in background
      _refreshInBackground();
      return;
    }

    state = state.copyWith(isLoading: true, clearError: true);

    try {
      final bookings = await _bookingService.getMyBookings();

      state = state.copyWith(
        bookings: bookings,
        isLoading: false,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
    }
  }

  /// Refresh bookings in background without blocking UI
  Future<void> _refreshInBackground() async {
    try {
      final bookings = await _bookingService.getMyBookings();
      state = state.copyWith(
        bookings: bookings,
        lastFetched: DateTime.now(),
        clearError: true,
      );
    } catch (e) {
      // Silently fail background refresh
      print('Background refresh failed for bookings: $e');
    }
  }

  Future<void> refreshBookings() async {
    state = state.copyWith(isRefreshing: true);
    await loadBookings(forceRefresh: true);
    state = state.copyWith(isRefreshing: false);
  }
}

final bookingsProvider = StateNotifierProvider<BookingsNotifier, BookingsState>((ref) {
  return BookingsNotifier(BookingService());
});

