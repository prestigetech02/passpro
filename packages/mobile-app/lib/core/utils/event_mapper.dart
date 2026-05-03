
import 'image_url_helper.dart';

/// Maps backend event data to UI format
class EventMapper {
  /// Map backend event to UI format for upcoming events
  static Map<String, dynamic> mapToUpcomingEvent(Map<String, dynamic> backendEvent) {
    return {
      'id': backendEvent['id']?.toString() ?? '',
      'title': backendEvent['title']?.toString() ?? '',
      'coverImageUrl': ImageUrlHelper.normalizeImageUrl(backendEvent['cover_image_url']?.toString()) ?? '',
      'startDate': parseDateTime(backendEvent['start_date']),
      'endDate': parseDateTime(backendEvent['end_date']),
      'venue': backendEvent['venue']?.toString() ?? '',
      'address': backendEvent['location_address']?.toString() ?? '',
      'city': backendEvent['location_city']?.toString() ?? '',
      'state': backendEvent['location_state']?.toString() ?? '',
      'country': backendEvent['location_country']?.toString() ?? '',
      'organizerId': backendEvent['organizer_id']?.toString() ?? '',
      'organizerName': backendEvent['organizer_name']?.toString() ?? 'Event Organizer',
      'organizerAvatarUrl': ImageUrlHelper.normalizeImageUrl(backendEvent['organizer_avatar']?.toString()) ?? '',
      'categoryName': backendEvent['category_name']?.toString() ?? backendEvent['category']?.toString() ?? '',
      'description': backendEvent['description']?.toString() ?? '',
      'latitude': parseCoordinate(backendEvent['latitude']),
      'longitude': parseCoordinate(backendEvent['longitude']),
      'attendeeCount': backendEvent['attendee_count'] ?? 0,
      'attendeeAvatars': _parseStringList(backendEvent['attendee_avatars']),
      'isBookmarked': backendEvent['is_bookmarked'] ?? false,
      'is_featured': _parseBoolean(backendEvent['is_featured']),
      'status': backendEvent['status']?.toString() ?? 'draft',
      'is_free': _parseBoolean(backendEvent['is_free'] ?? (backendEvent['min_price'] == null || backendEvent['min_price'] == 0)),
    };
  }

  /// Map backend event to UI format for popular/featured events
  static Map<String, dynamic> mapToPopularEvent(Map<String, dynamic> backendEvent) {
    final city = backendEvent['location_city'] ?? '';
    final country = backendEvent['location_country'] ?? '';
    final location = city.isNotEmpty && country.isNotEmpty 
        ? '$city, $country' 
        : (city.isNotEmpty ? city : country);

    return {
      'id': backendEvent['id'] ?? '',
      'title': backendEvent['title'] ?? '',
      'coverImageUrl': ImageUrlHelper.normalizeImageUrl(backendEvent['cover_image_url']?.toString()) ?? '',
      'location': location,
    };
  }

  /// Map backend organizer to UI format
  static Map<String, dynamic> mapToOrganizer(Map<String, dynamic> backendOrganizer) {
    return {
      'id': backendOrganizer['id'] ?? '',
      'name': backendOrganizer['name'] ?? '',
      'avatarUrl': ImageUrlHelper.normalizeImageUrl(backendOrganizer['avatar']?.toString()),
    };
  }

  /// Parse date string from backend to DateTime
  /// Safely parse latitude/longitude from backend (handles both string and number)
  static double? parseCoordinate(dynamic value) {
    if (value == null) return null;
    if (value is num) return value.toDouble();
    if (value is String) {
      if (value.isEmpty) return null;
      return double.tryParse(value);
    }
    return null;
  }

  static DateTime parseDateTime(dynamic dateValue) {
    if (dateValue == null) return DateTime.now();
    
    if (dateValue is DateTime) return dateValue;
    
    if (dateValue is String) {
      try {
        // Try parsing ISO 8601 format
        return DateTime.parse(dateValue);
      } catch (e) {
        // Try parsing MySQL datetime format
        try {
          return DateTime.parse(dateValue.replaceAll(' ', 'T'));
        } catch (e2) {
          return DateTime.now();
        }
      }
    }
    
    return DateTime.now();
  }

  /// Parse list of dynamic to List<String>
  static List<String>? _parseStringList(dynamic value) {
    if (value == null) return null;
    if (value is List<String>) return value;
    if (value is List) {
      return value
          .map((item) => item?.toString())
          .where((item) => item != null)
          .cast<String>()
          .toList();
    }
    return null;
  }

  /// Parse boolean from backend (handles int 0/1, bool, or string)
  static bool _parseBoolean(dynamic value) {
    if (value == null) return false;
    if (value is bool) return value;
    if (value is int) return value == 1;
    if (value is String) {
      return value.toLowerCase() == 'true' || value == '1';
    }
    return false;
  }
}

