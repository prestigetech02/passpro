<?php

namespace App\Http\Controllers;

use App\Models\TicketPurchase;
use App\Models\Event;
use App\Models\Ticket;
use App\Services\PointsService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class TicketVerificationController extends Controller
{
    protected $pointsService;

    public function __construct(PointsService $pointsService)
    {
        $this->pointsService = $pointsService;
    }

    /**
     * Verify ticket QR code (for event check-in)
     * 
     * @route POST /api/v1/tickets/verify
     */
    public function verifyTicket(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Check if user is organizer or admin
            if (!in_array($user->role, ['organizer', 'admin'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Only organizers and admins can verify tickets',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'qrCodeData' => 'required',
                'eventId' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $qrCodeData = $request->input('qrCodeData');
            $eventId = $request->input('eventId');

            // Parse QR code data - it's a JSON object with signature
            $qrData = null;
            if (is_string($qrCodeData)) {
                try {
                    $qrData = json_decode($qrCodeData, true);
                } catch (\Exception $e) {
                    // Fallback: try parsing as pipe-separated format
                    $qrParts = explode('|', $qrCodeData);
                    if (count($qrParts) < 3) {
                        return response()->json([
                            'success' => false,
                            'message' => 'Invalid QR code format',
                        ], 400);
                    }
                    $qrData = [
                        'purchaseId' => $qrParts[0],
                        'eventId' => $qrParts[1],
                        'userId' => $qrParts[2],
                    ];
                }
            } else {
                $qrData = $qrCodeData;
            }

            $purchaseId = $qrData['purchaseId'] ?? $qrData['purchase_id'] ?? null;
            $qrEventId = $qrData['eventId'] ?? $qrData['event_id'] ?? null;
            $userId = $qrData['userId'] ?? $qrData['user_id'] ?? null;

            if (!$purchaseId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid QR code data: purchase ID missing',
                ], 400);
            }

            // Verify event ID matches
            if ($qrEventId && $qrEventId !== $eventId) {
                return response()->json([
                    'success' => false,
                    'message' => 'QR code does not match this event',
                ], 400);
            }

            // Get ticket purchase
            $purchase = TicketPurchase::find($purchaseId);
            if (!$purchase) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket not found',
                ], 404);
            }

            // Verify purchase belongs to event
            if ($purchase->event_id !== $eventId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket does not belong to this event',
                ], 400);
            }

            // Verify ticket is paid
            if ($purchase->status !== 'paid') {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket is not paid',
                ], 400);
            }

            // Check if ticket is already used
            if ($purchase->used_at) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ticket has already been used',
                    'data' => [
                        'usedAt' => $purchase->used_at,
                    ],
                ], 400);
            }

            // Get event to check if it has ended
            $event = Event::find($eventId);
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Get ticket information
            $ticket = Ticket::find($purchase->ticket_id);
            $ticketType = $ticket->type_name ?? 'Standard';

            // Mark ticket as used
            $purchase->update(['used_at' => now()]);

            // Award attendance points (20 points for check-in)
            $pointsAwarded = 0;
            try {
                $result = $this->pointsService->awardPoints([
                    'userId' => $purchase->user_id,
                    'points' => 20,
                    'sourceType' => 'event_attendance',
                    'sourceId' => $purchase->id,
                    'description' => "Earned 20 PassPoints for attending {$event->title}",
                ]);
                $pointsAwarded = 20;
            } catch (\Exception $pointsError) {
                Log::error('Error awarding attendance points: ' . $pointsError->getMessage());
                // Don't fail verification if points award fails
            }

            return response()->json([
                'success' => true,
                'message' => 'Ticket verified successfully',
                'data' => [
                    'purchaseId' => $purchase->id,
                    'ticketType' => $ticketType,
                    'verifiedAt' => now()->toISOString(),
                    'pointsAwarded' => $pointsAwarded,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Verify ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to verify ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
