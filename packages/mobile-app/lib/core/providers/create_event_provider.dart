import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'dart:io';
import '../services/event_service.dart';
import '../services/ticket_service.dart';

/// Ticket data model for event creation
class TicketData {
  final String? id;
  final bool isGroupTicket;
  final bool isFree;
  final String ticketName;
  final String ticketDescription;
  final String ticketStock; // 'limited' or 'unlimited'
  final int quantity;
  final double price;
  final int purchaseLimit;
  final int? groupSize; // Only for group tickets
  final bool transferFeesToGuest;
  final DateTime saleStartDate;
  final DateTime saleEndDate;

  TicketData({
    this.id,
    required this.isGroupTicket,
    required this.isFree,
    required this.ticketName,
    required this.ticketDescription,
    required this.ticketStock,
    required this.quantity,
    required this.price,
    required this.purchaseLimit,
    this.groupSize,
    required this.transferFeesToGuest,
    required this.saleStartDate,
    required this.saleEndDate,
  });

  TicketData copyWith({
    String? id,
    bool? isGroupTicket,
    bool? isFree,
    String? ticketName,
    String? ticketDescription,
    String? ticketStock,
    int? quantity,
    double? price,
    int? purchaseLimit,
    int? groupSize,
    bool? transferFeesToGuest,
    DateTime? saleStartDate,
    DateTime? saleEndDate,
  }) {
    return TicketData(
      id: id ?? this.id,
      isGroupTicket: isGroupTicket ?? this.isGroupTicket,
      isFree: isFree ?? this.isFree,
      ticketName: ticketName ?? this.ticketName,
      ticketDescription: ticketDescription ?? this.ticketDescription,
      ticketStock: ticketStock ?? this.ticketStock,
      quantity: quantity ?? this.quantity,
      price: price ?? this.price,
      purchaseLimit: purchaseLimit ?? this.purchaseLimit,
      groupSize: groupSize ?? this.groupSize,
      transferFeesToGuest: transferFeesToGuest ?? this.transferFeesToGuest,
      saleStartDate: saleStartDate ?? this.saleStartDate,
      saleEndDate: saleEndDate ?? this.saleEndDate,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'is_group_ticket': isGroupTicket,
      'is_free': isFree,
      'type_name': ticketName,
      'description': ticketDescription,
      'ticket_stock': ticketStock,
      'quantity': quantity,
      'price': price,
      'purchase_limit': purchaseLimit,
      'group_size': groupSize,
      'transfer_fees_to_guest': transferFeesToGuest,
    };
  }
}

/// Event creation state model
class CreateEventState {
  // Step 1: Event Details
  final String eventName;
  final String eventDescription;
  final String eventType; // 'physical' or 'virtual'
  final String eventLocation;
  final String eventCity; // Town/City
  final String eventState; // State/Province
  final String eventCountry; // Country
  final String? eventCategoryId;
  final String locationTips;
  final DateTime? startDate;
  final TimeOfDay? startTime;
  final DateTime? endDate;
  final TimeOfDay? endTime;
  final File? coverPhoto;
  final String? promotionPlan; // 'daily', 'weekly', 'monthly', 'biannually', or null

  // Step 2 & 3: Tickets
  final List<TicketData> tickets;

  // Status
  final bool isLoading;
  final String? error;

  CreateEventState({
    this.eventName = '',
    this.eventDescription = '',
    this.eventType = 'physical',
    this.eventLocation = '',
    this.eventCity = '',
    this.eventState = '',
    this.eventCountry = '',
    this.eventCategoryId,
    this.locationTips = '',
    this.startDate,
    this.startTime,
    this.endDate,
    this.endTime,
    this.coverPhoto,
    this.promotionPlan,
    this.tickets = const [],
    this.isLoading = false,
    this.error,
  });

  CreateEventState copyWith({
    String? eventName,
    String? eventDescription,
    String? eventType,
    String? eventLocation,
    String? eventCity,
    String? eventState,
    String? eventCountry,
    String? eventCategoryId,
    String? locationTips,
    DateTime? startDate,
    TimeOfDay? startTime,
    DateTime? endDate,
    TimeOfDay? endTime,
    File? coverPhoto,
    String? promotionPlan,
    List<TicketData>? tickets,
    bool? isLoading,
    String? error,
  }) {
    return CreateEventState(
      eventName: eventName ?? this.eventName,
      eventDescription: eventDescription ?? this.eventDescription,
      eventType: eventType ?? this.eventType,
      eventLocation: eventLocation ?? this.eventLocation,
      eventCity: eventCity ?? this.eventCity,
      eventState: eventState ?? this.eventState,
      eventCountry: eventCountry ?? this.eventCountry,
      eventCategoryId: eventCategoryId ?? this.eventCategoryId,
      locationTips: locationTips ?? this.locationTips,
      startDate: startDate ?? this.startDate,
      startTime: startTime ?? this.startTime,
      endDate: endDate ?? this.endDate,
      endTime: endTime ?? this.endTime,
      coverPhoto: coverPhoto ?? this.coverPhoto,
      promotionPlan: promotionPlan ?? this.promotionPlan,
      tickets: tickets ?? this.tickets,
      isLoading: isLoading ?? this.isLoading,
      error: error ?? this.error,
    );
  }

  /// Clear all data (for reset)
  CreateEventState clear() {
    return CreateEventState();
  }
}

class CreateEventNotifier extends StateNotifier<CreateEventState> {
  CreateEventNotifier() : super(CreateEventState());

  // Step 1: Event Details
  void updateEventName(String name) {
    state = state.copyWith(eventName: name);
  }

  void updateEventDescription(String description) {
    state = state.copyWith(eventDescription: description);
  }

  void updateEventType(String type) {
    state = state.copyWith(eventType: type);
  }

  void updateEventLocation(String location) {
    state = state.copyWith(eventLocation: location);
  }

  void updateEventCity(String city) {
    state = state.copyWith(eventCity: city);
  }

  void updateEventState(String stateValue) {
    state = state.copyWith(eventState: stateValue);
  }

  void updateEventCountry(String country) {
    state = state.copyWith(eventCountry: country);
  }

  void updateEventCategory(String? categoryId) {
    state = state.copyWith(eventCategoryId: categoryId);
  }

  void updateLocationTips(String tips) {
    state = state.copyWith(locationTips: tips);
  }

  void updateStartDate(DateTime? date) {
    state = state.copyWith(startDate: date);
  }

  void updateStartTime(TimeOfDay? time) {
    state = state.copyWith(startTime: time);
  }

  void updateEndDate(DateTime? date) {
    state = state.copyWith(endDate: date);
  }

  void updateEndTime(TimeOfDay? time) {
    state = state.copyWith(endTime: time);
  }

  void updateCoverPhoto(File? photo) {
    state = state.copyWith(coverPhoto: photo);
  }

  void updatePromotionPlan(String? plan) {
    state = state.copyWith(promotionPlan: plan);
  }

  // Step 2 & 3: Tickets
  void addTicket(TicketData ticket) {
    final updatedTickets = List<TicketData>.from(state.tickets)..add(ticket);
    state = state.copyWith(tickets: updatedTickets);
  }

  void updateTicket(int index, TicketData ticket) {
    final updatedTickets = List<TicketData>.from(state.tickets);
    if (index >= 0 && index < updatedTickets.length) {
      updatedTickets[index] = ticket;
      state = state.copyWith(tickets: updatedTickets);
    }
  }

  void removeTicket(int index) {
    final updatedTickets = List<TicketData>.from(state.tickets);
    if (index >= 0 && index < updatedTickets.length) {
      updatedTickets.removeAt(index);
      state = state.copyWith(tickets: updatedTickets);
    }
  }

  void reorderTickets(int oldIndex, int newIndex) {
    if (oldIndex < newIndex) {
      newIndex -= 1;
    }
    final updatedTickets = List<TicketData>.from(state.tickets);
    final ticket = updatedTickets.removeAt(oldIndex);
    updatedTickets.insert(newIndex, ticket);
    state = state.copyWith(tickets: updatedTickets);
  }

  // Reset
  void reset() {
    state = state.clear();
  }

  final EventService _eventService = EventService();
  final TicketService _ticketService = TicketService();

  /// Helper method to combine date and time into DateTime
  DateTime? _combineDateAndTime(DateTime? date, TimeOfDay? time) {
    if (date == null) return null;
    if (time == null) return date;
    
    return DateTime(
      date.year,
      date.month,
      date.day,
      time.hour,
      time.minute,
    );
  }

  /// Helper method to build location object from state fields
  Map<String, dynamic> _buildLocation() {
    return {
      'latitude': 0.0, // Default - should be enhanced with geocoding
      'longitude': 0.0, // Default - should be enhanced with geocoding
      'address': state.eventLocation,
      'city': state.eventCity,
      'state': state.eventState,
      'country': state.eventCountry,
    };
  }

  /// Save event as draft
  Future<void> saveAsDraft() async {
    try {
      state = state.copyWith(isLoading: true, error: null);

      // Validate required fields
      if (state.eventName.isEmpty ||
          state.eventDescription.isEmpty ||
          state.eventLocation.isEmpty ||
          state.eventCity.isEmpty ||
          state.eventState.isEmpty ||
          state.eventCountry.isEmpty ||
          state.eventCategoryId == null ||
          state.startDate == null ||
          state.endDate == null ||
          state.tickets.isEmpty) {
        throw Exception('Please fill in all required fields including location details');
      }

      // Combine dates and times
      final startDateTime = _combineDateAndTime(state.startDate, state.startTime);
      final endDateTime = _combineDateAndTime(state.endDate, state.endTime);

      if (startDateTime == null || endDateTime == null) {
        throw Exception('Start and end dates are required');
      }

      if (endDateTime.isBefore(startDateTime)) {
        throw Exception('End date must be after start date');
      }

      // Build location object
      final location = _buildLocation();

      // Create event via API
      final eventResponse = await _eventService.createEvent(
        title: state.eventName,
        description: state.eventDescription,
        venue: state.eventLocation,
        location: location,
        startDate: startDateTime,
        endDate: endDateTime,
        categoryId: state.eventCategoryId!,
        status: 'draft',
        coverPhoto: state.coverPhoto,
        commissionPaidBy: 'attendee', // Default
        tags: [], // Can be enhanced later
        promotionPlan: state.promotionPlan,
      );

      final eventId = eventResponse['id'] as String;

      // Create tickets for the event
      for (final ticket in state.tickets) {
        try {
          await _ticketService.createTicket(
            eventId: eventId,
            typeName: ticket.ticketName,
            price: ticket.price,
            quantity: ticket.ticketStock == 'unlimited' ? null : ticket.quantity,
            isGroupTicket: ticket.isGroupTicket,
            groupSize: ticket.groupSize,
            description: ticket.ticketDescription,
            saleStartDate: ticket.saleStartDate,
            saleEndDate: ticket.saleEndDate,
          );
        } catch (e) {
          // Log error but continue with other tickets
          print('Error creating ticket ${ticket.ticketName}: $e');
        }
      }

      // Reset state after successful save
      state = state.copyWith(isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
      rethrow;
    }
  }

  /// Publish event - returns eventId
  Future<String> publishEvent() async {
    try {
      state = state.copyWith(isLoading: true, error: null);

      // Validate required fields
      if (state.eventName.isEmpty ||
          state.eventDescription.isEmpty ||
          state.eventLocation.isEmpty ||
          state.eventCity.isEmpty ||
          state.eventState.isEmpty ||
          state.eventCountry.isEmpty ||
          state.eventCategoryId == null ||
          state.startDate == null ||
          state.endDate == null ||
          state.tickets.isEmpty) {
        throw Exception('Please fill in all required fields including location details');
      }

      // Combine dates and times
      final startDateTime = _combineDateAndTime(state.startDate, state.startTime);
      final endDateTime = _combineDateAndTime(state.endDate, state.endTime);

      if (startDateTime == null || endDateTime == null) {
        throw Exception('Start and end dates are required');
      }

      if (endDateTime.isBefore(startDateTime)) {
        throw Exception('End date must be after start date');
      }

      // Build location object
      final location = _buildLocation();

      // Create event via API with published status
      final eventResponse = await _eventService.createEvent(
        title: state.eventName,
        description: state.eventDescription,
        venue: state.eventLocation,
        location: location,
        startDate: startDateTime,
        endDate: endDateTime,
        categoryId: state.eventCategoryId!,
        status: 'published',
        coverPhoto: state.coverPhoto,
        commissionPaidBy: 'attendee', // Default
        tags: [], // Can be enhanced later
        promotionPlan: state.promotionPlan,
      );

      final eventId = eventResponse['id'] as String;

      // Create tickets for the event
      for (final ticket in state.tickets) {
        try {
          await _ticketService.createTicket(
            eventId: eventId,
            typeName: ticket.ticketName,
            price: ticket.price,
            quantity: ticket.ticketStock == 'unlimited' ? null : ticket.quantity,
            isGroupTicket: ticket.isGroupTicket,
            groupSize: ticket.groupSize,
            description: ticket.ticketDescription,
            saleStartDate: ticket.saleStartDate,
            saleEndDate: ticket.saleEndDate,
          );
        } catch (e) {
          // Log error but continue with other tickets
          print('Error creating ticket ${ticket.ticketName}: $e');
        }
      }

      // Reset state after successful publish
      state = state.copyWith(isLoading: false);
      
      // Return event ID
      return eventId;
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: e.toString(),
      );
      rethrow;
    }
  }
}

final createEventProvider = StateNotifierProvider<CreateEventNotifier, CreateEventState>((ref) {
  return CreateEventNotifier();
});
