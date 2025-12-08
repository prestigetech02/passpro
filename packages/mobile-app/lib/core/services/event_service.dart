import 'dart:io';
import 'package:dio/dio.dart';
import '../network/api_client.dart';
import '../utils/event_mapper.dart';

class EventService {
  final ApiClient _apiClient = ApiClient();

  /// Get all events with optional filters
  Future<List<Map<String, dynamic>>> getEvents({
    String? categoryId,
    String? city,
    bool? featured,
    bool? upcoming,
    int? limit,
    int? offset,
  }) async {
    try {
      final queryParams = <String, dynamic>{};
      if (categoryId != null && categoryId.isNotEmpty) queryParams['category_id'] = categoryId;
      if (city != null) queryParams['city'] = city;
      if (featured != null) queryParams['featured'] = featured.toString();
      if (upcoming != null) queryParams['upcoming'] = upcoming.toString();
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;
      
      print('🔍 Fetching events with params: $queryParams');

      final response = await _apiClient.get('/events', queryParameters: queryParams);
      final data = response['data'] as List<dynamic>;
      final events = data.map((item) => item as Map<String, dynamic>).toList();
      print('✅ Fetched ${events.length} events');
      return events;
    } catch (e) {
      print('❌ Error fetching events: $e');
      throw Exception('Failed to get events: $e');
    }
  }

  /// Get featured events
  Future<List<Map<String, dynamic>>> getFeaturedEvents({int limit = 20}) async {
    return getEvents(featured: true, limit: limit);
  }

  /// Get upcoming events
  Future<List<Map<String, dynamic>>> getUpcomingEvents({int limit = 10}) async {
    return getEvents(upcoming: true, limit: limit);
  }

  /// Get popular events (by ticket sales)
  Future<List<Map<String, dynamic>>> getPopularEvents({int limit = 20}) async {
    try {
      final response = await _apiClient.get('/events/popular', queryParameters: {'limit': limit});
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get popular events: $e');
    }
  }

  /// Get event by ID with full details
  Future<Map<String, dynamic>> getEventById(String eventId) async {
    try {
      final response = await _apiClient.get('/events/$eventId');
      final eventData = response['data'] as Map<String, dynamic>;
      
      // Map backend response to frontend format
      return {
        'id': eventData['id'] ?? '',
        'title': eventData['title'] ?? '',
        'description': eventData['description'] ?? '',
        'cover_image_url': eventData['cover_image_url'] ?? '',
        'start_date': eventData['start_date'],
        'end_date': eventData['end_date'],
        'venue': eventData['venue'] ?? '',
        'location_address': eventData['location_address'] ?? '',
        'location_city': eventData['location_city'] ?? '',
        'location_state': eventData['location_state'] ?? '',
        'location_country': eventData['location_country'] ?? '',
        'location_latitude': EventMapper.parseCoordinate(eventData['location_latitude']),
        'location_longitude': EventMapper.parseCoordinate(eventData['location_longitude']),
        'organizer_id': eventData['organizer_id'] ?? '',
        'organizer_name': eventData['organizer_name'] ?? 'Event Organizer',
        'organizer_avatar': eventData['organizer_avatar'] ?? '',
        'organizer_email': eventData['organizer_email'] ?? '',
        'category_id': eventData['category_id'] ?? '',
        'category_name': eventData['category_name'] ?? '',
        'tags': eventData['tags'] ?? [],
        'attendee_count': eventData['attendee_count'] ?? 0,
        'attendee_avatars': eventData['attendee_avatars'] ?? [],
        'is_bookmarked': eventData['is_bookmarked'] ?? false,
        'is_featured': eventData['is_featured'] ?? false,
        'status': eventData['status'] ?? 'draft',
      };
    } catch (e) {
      throw Exception('Failed to get event: $e');
    }
  }

  /// Get events by category
  Future<List<Map<String, dynamic>>> getEventsByCategory(String categoryId, {int limit = 20}) async {
    return getEvents(categoryId: categoryId, limit: limit);
  }

  /// Get events nearby
  Future<List<Map<String, dynamic>>> getEventsNearby({
    required double latitude,
    required double longitude,
    double radius = 10.0,
  }) async {
    try {
      final queryParams = {
        'latitude': latitude.toString(),
        'longitude': longitude.toString(),
        'radius': radius.toString(),
      };
      final response = await _apiClient.get('/events/nearby', queryParameters: queryParams);
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to get nearby events: $e');
    }
  }

  /// Search events by query string
  Future<List<Map<String, dynamic>>> searchEvents({
    required String query,
    int? limit,
    int? offset,
  }) async {
    try {
      final queryParams = <String, dynamic>{
        'q': query,
      };
      if (limit != null) queryParams['limit'] = limit;
      if (offset != null) queryParams['offset'] = offset;

      final response = await _apiClient.get('/events/search', queryParameters: queryParams);
      final data = response['data'] as List<dynamic>;
      return data.map((item) => item as Map<String, dynamic>).toList();
    } catch (e) {
      throw Exception('Failed to search events: $e');
    }
  }

  /// Get recommended events (prioritizes featured events)
  Future<List<Map<String, dynamic>>> getRecommendedEvents({int limit = 20}) async {
    try {
      // Get featured events first, then popular events
      final featured = await getFeaturedEvents(limit: limit);
      final popular = await getPopularEvents(limit: limit);
      
      // Combine: featured first, then popular (avoiding duplicates)
      final Set<String> seenIds = {};
      final List<Map<String, dynamic>> recommended = [];
      
      // Add featured events first
      for (final event in featured) {
        final id = event['id'] as String;
        if (!seenIds.contains(id)) {
          recommended.add(event);
          seenIds.add(id);
        }
      }
      
      // Add popular events that aren't already included
      for (final event in popular) {
        final id = event['id'] as String;
        if (!seenIds.contains(id) && recommended.length < limit) {
          recommended.add(event);
          seenIds.add(id);
        }
      }
      
      return recommended;
    } catch (e) {
      throw Exception('Failed to get recommended events: $e');
    }
  }

  /// Create new event
  Future<Map<String, dynamic>> createEvent({
    required String title,
    required String description,
    required String venue,
    required Map<String, dynamic> location,
    required DateTime startDate,
    required DateTime endDate,
    required String categoryId,
    List<String>? tags,
    String? commissionPaidBy,
    String status = 'draft',
    File? coverPhoto,
    String? promotionPlan,
  }) async {
    try {
      // Build FormData for multipart/form-data request
      final formData = FormData();

      // Add text fields
      formData.fields.addAll([
        MapEntry('title', title),
        MapEntry('description', description),
        MapEntry('venue', venue),
        MapEntry('start_date', startDate.toIso8601String()),
        MapEntry('end_date', endDate.toIso8601String()),
        MapEntry('category_id', categoryId),
        MapEntry('status', status),
        MapEntry('location[latitude]', location['latitude']?.toString() ?? '0.0'),
        MapEntry('location[longitude]', location['longitude']?.toString() ?? '0.0'),
        MapEntry('location[address]', location['address'] ?? ''),
        MapEntry('location[city]', location['city'] ?? ''),
        MapEntry('location[state]', location['state'] ?? ''),
        MapEntry('location[country]', location['country'] ?? ''),
      ]);

      // Add promotion_plan if provided
      if (promotionPlan != null && promotionPlan.isNotEmpty) {
        formData.fields.add(MapEntry('promotion_plan', promotionPlan));
      }

      // Add commission_paid_by if provided
      if (commissionPaidBy != null) {
        formData.fields.add(MapEntry('commission_paid_by', commissionPaidBy));
      }

      // Add tags if provided
      if (tags != null && tags.isNotEmpty) {
        for (var tag in tags) {
          formData.fields.add(MapEntry('tags[]', tag));
        }
      }

      // Add cover photo file if provided
      if (coverPhoto != null) {
        final fileName = coverPhoto.path.split('/').last;
        formData.files.add(
          MapEntry(
            'cover_image',
            await MultipartFile.fromFile(
              coverPhoto.path,
              filename: fileName,
            ),
          ),
        );
      }

      final response = await _apiClient.postMultipart('/events', formData: formData);
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to create event: ${e.toString()}');
    }
  }

  /// Update event status (publish/unpublish)
  Future<Map<String, dynamic>> updateEventStatus(String eventId, String status) async {
    try {
      final response = await _apiClient.put('/events/$eventId', data: {'status': status});
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to update event status: $e');
    }
  }

  /// Update event (general update)
  Future<Map<String, dynamic>> updateEvent({
    required String eventId,
    String? title,
    String? description,
    String? venue,
    Map<String, dynamic>? location,
    DateTime? startDate,
    DateTime? endDate,
    String? categoryId,
    List<String>? tags,
    String? commissionPaidBy,
    String? status,
    File? coverPhoto,
  }) async {
    try {
      final formData = FormData();

      // Add text fields
      if (title != null) formData.fields.add(MapEntry('title', title));
      if (description != null) formData.fields.add(MapEntry('description', description));
      if (venue != null) formData.fields.add(MapEntry('venue', venue));
      if (startDate != null) formData.fields.add(MapEntry('start_date', startDate.toIso8601String()));
      if (endDate != null) formData.fields.add(MapEntry('end_date', endDate.toIso8601String()));
      if (categoryId != null) formData.fields.add(MapEntry('category_id', categoryId));
      if (status != null) formData.fields.add(MapEntry('status', status));
      if (commissionPaidBy != null) formData.fields.add(MapEntry('commission_paid_by', commissionPaidBy));

      // Add location if provided
      if (location != null) {
        formData.fields.addAll([
          MapEntry('location[latitude]', location['latitude']?.toString() ?? '0.0'),
          MapEntry('location[longitude]', location['longitude']?.toString() ?? '0.0'),
          MapEntry('location[address]', location['address'] ?? ''),
          MapEntry('location[city]', location['city'] ?? ''),
          MapEntry('location[state]', location['state'] ?? ''),
          MapEntry('location[country]', location['country'] ?? ''),
        ]);
      }

      // Add tags if provided
      if (tags != null && tags.isNotEmpty) {
        for (var tag in tags) {
          formData.fields.add(MapEntry('tags[]', tag));
        }
      }

      // Add cover photo file if provided
      if (coverPhoto != null) {
        final fileName = coverPhoto.path.split('/').last;
        formData.files.add(
          MapEntry(
            'cover_image',
            await MultipartFile.fromFile(
              coverPhoto.path,
              filename: fileName,
            ),
          ),
        );
      }

      final response = await _apiClient.putMultipart('/events/$eventId', formData: formData);
      return response['data'] as Map<String, dynamic>;
    } catch (e) {
      throw Exception('Failed to update event: ${e.toString()}');
    }
  }

  /// Delete event
  Future<void> deleteEvent(String eventId) async {
    try {
      await _apiClient.delete('/events/$eventId');
    } catch (e) {
      throw Exception('Failed to delete event: $e');
    }
  }
}

