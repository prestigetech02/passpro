<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Bookmark;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class EventController extends Controller
{
    /**
     * Get event by ID
     * 
     * @route GET /api/v1/events/{id}
     */
    public function getEvent(Request $request, string $id): JsonResponse
    {
        try {
            $userId = $request->user()?->id;

            // Get event with full details
            $event = Event::findByIdWithDetails($id, $userId);

            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // TODO: Calculate display price with platform fees
            // TODO: Track event view in analytics

            return response()->json([
                'success' => true,
                'data' => $event,
            ]);
        } catch (\Exception $e) {
            Log::error('Get event error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get event',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all events (with filters)
     * 
     * @route GET /api/v1/events
     */
    public function getEvents(Request $request): JsonResponse
    {
        try {
            $categoryId = $request->query('category_id');
            $city = $request->query('city');
            $featured = $request->query('featured') === 'true';
            $upcoming = $request->query('upcoming') === 'true';
            $limit = $request->query('limit');
            $offset = $request->query('offset');
            $organizerId = $request->query('organizer_id');
            $userId = $request->user()?->id;

            // If organizer_id is provided, require admin authentication
            if ($organizerId && $request->user()?->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required to filter by organizer',
                ], 403);
            }

            if ($organizerId) {
                $events = Event::findByOrganizer($organizerId);
                return response()->json([
                    'success' => true,
                    'data' => $events,
                    'count' => $events->count(),
                ]);
            }

            // Build filters
            $filters = [];
            if ($categoryId) $filters['category_id'] = $categoryId;
            if ($city) $filters['city'] = $city;
            if ($featured) $filters['featured'] = true;
            if ($upcoming) $filters['upcoming'] = true;
            if ($limit) $filters['limit'] = (int) $limit;
            if ($offset) $filters['offset'] = (int) $offset;
            $filters['userId'] = $userId;

            $events = Event::findPublishedWithOrganizer($filters);

            // TODO: Enrich events with calculated display prices (min_price + platform fee)

            return response()->json([
                'success' => true,
                'data' => $events,
                'count' => $events->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get events error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get events',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get events near location
     * 
     * @route GET /api/v1/events/nearby
     */
    public function getEventsNearby(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'latitude' => 'required|numeric',
                'longitude' => 'required|numeric',
                'radius' => 'nullable|numeric|min:1|max:100',
                'limit' => 'nullable|integer|min:1|max:100',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $latitude = (float) $request->input('latitude');
            $longitude = (float) $request->input('longitude');
            $radius = (float) ($request->input('radius') ?? 10);
            $limit = (int) ($request->input('limit') ?? 20);

            $events = Event::findNearby($latitude, $longitude, $radius, $limit);

            return response()->json([
                'success' => true,
                'data' => $events,
                'count' => $events->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get nearby events error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get nearby events',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get popular events
     * 
     * @route GET /api/v1/events/popular
     */
    public function getPopularEvents(Request $request): JsonResponse
    {
        try {
            $limit = (int) ($request->query('limit') ?? 20);
            $userId = $request->user()?->id;

            $events = Event::findPopular($limit, $userId);

            return response()->json([
                'success' => true,
                'data' => $events,
                'count' => $events->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get popular events error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get popular events',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Search events by query string
     * 
     * @route GET /api/v1/events/search
     */
    public function searchEvents(Request $request): JsonResponse
    {
        try {
            $query = $request->query('q');
            $limit = (int) ($request->query('limit') ?? 20);
            $offset = (int) ($request->query('offset') ?? 0);
            $userId = $request->user()?->id;

            if (!$query) {
                return response()->json([
                    'success' => false,
                    'message' => 'Search query is required',
                ], 400);
            }

            // TODO: Implement search functionality
            // For now, return empty results
            return response()->json([
                'success' => true,
                'data' => [],
                'count' => 0,
            ]);
        } catch (\Exception $e) {
            Log::error('Search events error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to search events',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get organizer's events
     * 
     * @route GET /api/v1/events/my-events
     */
    public function getMyEvents(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $events = Event::findByOrganizer($user->id);

            return response()->json([
                'success' => true,
                'data' => $events,
                'count' => $events->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get my events error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get events',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create new event
     * 
     * @route POST /api/v1/events
     */
    public function createEvent(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'title' => 'required|string|max:255',
                'description' => 'required|string',
                'venue' => 'required|string|max:255',
                'location' => 'required|array',
                'location.latitude' => 'required|numeric',
                'location.longitude' => 'required|numeric',
                'location.address' => 'required|string',
                'location.city' => 'required|string',
                'location.state' => 'required|string',
                'location.country' => 'required|string',
                'start_date' => 'required|date',
                'end_date' => 'required|date|after:start_date',
                'category_id' => 'required|string|exists:categories,id',
                'tags' => 'nullable|array',
                'commission_paid_by' => 'nullable|in:attendee,organizer',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user || !in_array($user->role, ['organizer', 'admin'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Handle file upload for cover_image_url
            $coverImageUrl = null;
            if ($request->hasFile('cover_image')) {
                try {
                    $cloudinaryService = app(\App\Services\CloudinaryService::class);
                    $uploadResult = $cloudinaryService->uploadFile(
                        $request->file('cover_image'),
                        'events',
                        10,
                        false // Use default landscape transformation
                    );
                    $coverImageUrl = $uploadResult['secure_url'];
                } catch (\Exception $e) {
                    Log::error('Error uploading cover image: ' . $e->getMessage());
                    return response()->json([
                        'success' => false,
                        'message' => 'Failed to upload cover image: ' . $e->getMessage(),
                    ], 500);
                }
            }

            $event = Event::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'organizer_id' => $user->id,
                'title' => $request->input('title'),
                'description' => $request->input('description'),
                'venue' => $request->input('venue'),
                'location_latitude' => $request->input('location.latitude'),
                'location_longitude' => $request->input('location.longitude'),
                'location_address' => $request->input('location.address'),
                'location_city' => $request->input('location.city'),
                'location_state' => $request->input('location.state'),
                'location_country' => $request->input('location.country'),
                'start_date' => $request->input('start_date'),
                'end_date' => $request->input('end_date'),
                'cover_image_url' => $coverImageUrl,
                'category_id' => $request->input('category_id'),
                'tags' => $request->input('tags'),
                'commission_paid_by' => $request->input('commission_paid_by', 'attendee'),
                'status' => 'draft',
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Event created successfully',
                'data' => $event,
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create event error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to create event',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update event
     * 
     * @route PUT /api/v1/events/{id}
     */
    public function updateEvent(Request $request, string $id): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'title' => 'nullable|string|max:255',
                'description' => 'nullable|string',
                'venue' => 'nullable|string|max:255',
                'location' => 'nullable|array',
                'start_date' => 'nullable|date',
                'end_date' => 'nullable|date|after:start_date',
                'category_id' => 'nullable|string|exists:categories,id',
                'tags' => 'nullable|array',
                'status' => 'nullable|in:draft,published,cancelled,completed',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $event = Event::find($id);
            
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Check if user is organizer of this event or admin
            if ($event->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You can only update your own events',
                ], 403);
            }

            // Prepare update data
            $updateData = [];
            if ($request->has('title')) $updateData['title'] = $request->input('title');
            if ($request->has('description')) $updateData['description'] = $request->input('description');
            if ($request->has('venue')) $updateData['venue'] = $request->input('venue');
            if ($request->has('location')) {
                $location = $request->input('location');
                $updateData['location_latitude'] = $location['latitude'] ?? null;
                $updateData['location_longitude'] = $location['longitude'] ?? null;
                $updateData['location_address'] = $location['address'] ?? null;
                $updateData['location_city'] = $location['city'] ?? null;
                $updateData['location_state'] = $location['state'] ?? null;
                $updateData['location_country'] = $location['country'] ?? null;
            }
            if ($request->has('start_date')) $updateData['start_date'] = $request->input('start_date');
            if ($request->has('end_date')) $updateData['end_date'] = $request->input('end_date');
            if ($request->has('category_id')) $updateData['category_id'] = $request->input('category_id');
            if ($request->has('tags')) $updateData['tags'] = $request->input('tags');
            if ($request->has('status')) $updateData['status'] = $request->input('status');

            $event->update($updateData);

            return response()->json([
                'success' => true,
                'message' => 'Event updated successfully',
                'data' => $event->fresh(),
            ]);
        } catch (\Exception $e) {
            Log::error('Update event error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update event',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete event
     * 
     * @route DELETE /api/v1/events/{id}
     */
    public function deleteEvent(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $event = Event::find($id);
            
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Check if user is organizer of this event or admin
            if ($event->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You can only delete your own events',
                ], 403);
            }

            $event->delete();

            return response()->json([
                'success' => true,
                'message' => 'Event deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete event error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete event',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
