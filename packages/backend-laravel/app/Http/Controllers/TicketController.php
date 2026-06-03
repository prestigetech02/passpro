<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class TicketController extends Controller
{
    /**
     * Get all tickets (Admin only)
     * 
     * @route GET /api/v1/tickets
     */
    public function getAllTickets(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $tickets = Ticket::with(['event', 'ticketPurchases'])->get();

            return response()->json([
                'success' => true,
                'data' => $tickets,
                'count' => $tickets->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get all tickets error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get ticket by ID
     * 
     * @route GET /api/v1/tickets/{id}
     */
    public function getTicket(string $id): JsonResponse
    {
        try {
            $ticket = Ticket::with(['event', 'ticketPurchases'])->find($id);

            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $ticket,
            ]);
        } catch (\Exception $e) {
            Log::error('Get ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all tickets for an event
     * 
     * @route GET /api/v1/tickets/event/{eventId}
     */
    public function getEventTickets(string $eventId): JsonResponse
    {
        try {
            $tickets = Ticket::findByEvent($eventId);

            return response()->json([
                'success' => true,
                'data' => $tickets,
                'count' => $tickets->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get event tickets error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create a new ticket
     * 
     * @route POST /api/v1/tickets
     */
    public function createTicket(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'event_id' => 'required|string|exists:events,id',
                'type_name' => 'required|string|max:100',
                'price' => 'required|numeric|min:0',
                'quantity' => 'nullable|integer|min:0',
                'is_group_ticket' => 'required|boolean',
                'group_size' => 'nullable|integer|min:1|required_if:is_group_ticket,true',
                'description' => 'nullable|string',
                'sale_start_date' => 'required|date',
                'sale_end_date' => 'required|date|after:sale_start_date',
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

            // Verify event exists and belongs to organizer
            $event = Event::find($request->input('event_id'));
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
                    'message' => 'You can only create tickets for your own events',
                ], 403);
            }

            // Validate group ticket
            $isGroupTicket = $request->boolean('is_group_ticket');
            if ($isGroupTicket && !$request->has('group_size')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Group size is required for group tickets',
                ], 400);
            }

            $quantity = $request->input('quantity');
            $available = ($quantity && $quantity > 0) ? $quantity : null;

            $ticket = Ticket::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'event_id' => $request->input('event_id'),
                'type_name' => $request->input('type_name'),
                'price' => $request->input('price'),
                'quantity' => $quantity,
                'available' => $available,
                'is_group_ticket' => $isGroupTicket,
                'group_size' => $request->input('group_size'),
                'description' => $request->input('description'),
                'sale_start_date' => $request->input('sale_start_date'),
                'sale_end_date' => $request->input('sale_end_date'),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Ticket created successfully',
                'data' => $ticket,
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to create ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update ticket
     * 
     * @route PUT /api/v1/tickets/{id}
     */
    public function updateTicket(Request $request, string $id): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'type_name' => 'nullable|string|max:100',
                'price' => 'nullable|numeric|min:0',
                'quantity' => 'nullable|integer|min:0',
                'is_group_ticket' => 'nullable|boolean',
                'group_size' => 'nullable|integer|min:1',
                'description' => 'nullable|string',
                'sale_start_date' => 'nullable|date',
                'sale_end_date' => 'nullable|date|after:sale_start_date',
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

            $ticket = Ticket::with('event')->find($id);
            
            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket not found',
                ], 404);
            }

            // Check if user is organizer of the event or admin
            if ($ticket->event->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You can only update tickets for your own events',
                ], 403);
            }

            $updateData = [];
            if ($request->has('type_name')) $updateData['type_name'] = $request->input('type_name');
            if ($request->has('price')) $updateData['price'] = $request->input('price');
            if ($request->has('quantity')) {
                $quantity = $request->input('quantity');
                $updateData['quantity'] = ($quantity && $quantity > 0) ? $quantity : null;
                $updateData['available'] = $updateData['quantity'];
            }
            if ($request->has('is_group_ticket')) $updateData['is_group_ticket'] = $request->boolean('is_group_ticket');
            if ($request->has('group_size')) $updateData['group_size'] = $request->input('group_size');
            if ($request->has('description')) $updateData['description'] = $request->input('description');
            if ($request->has('sale_start_date')) $updateData['sale_start_date'] = $request->input('sale_start_date');
            if ($request->has('sale_end_date')) $updateData['sale_end_date'] = $request->input('sale_end_date');

            $ticket->update($updateData);

            return response()->json([
                'success' => true,
                'message' => 'Ticket updated successfully',
                'data' => $ticket->fresh(),
            ]);
        } catch (\Exception $e) {
            Log::error('Update ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete ticket
     * 
     * @route DELETE /api/v1/tickets/{id}
     */
    public function deleteTicket(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || !in_array($user->role, ['organizer', 'admin'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $ticket = Ticket::with('event')->find($id);
            
            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket not found',
                ], 404);
            }

            // Check if user is organizer of the event or admin
            if ($ticket->event->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You can only delete tickets for your own events',
                ], 403);
            }

            $ticket->delete();

            return response()->json([
                'success' => true,
                'message' => 'Ticket deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
