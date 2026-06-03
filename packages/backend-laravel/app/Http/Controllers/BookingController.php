<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Ticket;
use App\Models\TicketPurchase;
use App\Models\Transaction;
use App\Models\User;
use App\Services\PaymentService;
use App\Services\QRCodeService;
use App\Services\PointsService;
use App\Services\PointsRedemptionService;
use App\Services\EmailService;
use App\Services\PDFService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class BookingController extends Controller
{
    protected $paymentService;

    public function __construct(PaymentService $paymentService)
    {
        $this->paymentService = $paymentService;
    }

    /**
     * Book tickets for an event
     * 
     * @route POST /api/v1/bookings
     */
    public function bookTickets(Request $request): JsonResponse
    {
        try {
            Log::info('=== Booking Request ===', [
                'body' => $request->all(),
                'user' => $request->user()?->id,
            ]);

            $validator = Validator::make($request->all(), [
                'event_id' => 'required|string',
                'ticket_selections' => 'required|array|min:1',
                'ticket_selections.*.ticket_id' => 'required|string',
                'ticket_selections.*.quantity' => 'required|integer|min:1',
                'payment_provider' => 'sometimes|string|in:paystack,flutterwave',
                'points_to_use' => 'sometimes|integer|min:0',
                'guest_checkout' => 'sometimes|boolean',
                'contact_info' => 'required_if:guest_checkout,true|array',
                'contact_info.email' => 'required_if:guest_checkout,true|email',
                'contact_info.first_name' => 'required_if:guest_checkout,true|string',
                'contact_info.last_name' => 'required_if:guest_checkout,true|string',
                'contact_info.phone_number' => 'required_if:guest_checkout,true|string',
            ]);

            if ($validator->fails()) {
                Log::info('Validation errors', $validator->errors()->toArray());
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $user = $request->user();
            $eventId = $request->input('event_id');
            $ticketSelections = $request->input('ticket_selections');
            $paymentProvider = $request->input('payment_provider', 'paystack');
            $pointsToUse = $request->input('points_to_use', 0);
            $guestCheckout = $request->input('guest_checkout', false);
            $contactInfo = $request->input('contact_info');

            // Guest checkout validation
            if (!$user && !$guestCheckout) {
                return response()->json([
                    'success' => false,
                    'message' => 'Authentication required or guest checkout must be enabled',
                ], 401);
            }

            if ($guestCheckout && !$contactInfo) {
                return response()->json([
                    'success' => false,
                    'message' => 'Contact information is required for guest checkout',
                ], 400);
            }

            if ($guestCheckout && (!$contactInfo['email'] || !$contactInfo['first_name'] || !$contactInfo['last_name'] || !$contactInfo['phone_number'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'First name, last name, email, and phone number are required for guest checkout',
                ], 400);
            }

            // Validate payment provider configuration
            if ($paymentProvider === 'flutterwave' && !config('services.flutterwave.secret_key')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Flutterwave payment is not yet available. Please use Paystack for now.',
                    'error' => 'FLUTTERWAVE_NOT_CONFIGURED',
                ], 400);
            }

            // Validate event exists
            $event = Event::find($eventId);
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            // Validate event is published
            if ($event->status !== 'published') {
                return response()->json([
                    'success' => false,
                    'message' => 'Event is not available for booking',
                ], 400);
            }

            // Validate and check availability for each ticket
            $validatedSelections = [];
            $grandTotal = 0;

            foreach ($ticketSelections as $selection) {
                $ticketId = $selection['ticket_id'];
                $quantity = (int) $selection['quantity'];

                if (!$ticketId || !$quantity || $quantity <= 0) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Invalid ticket selection: ticket_id and quantity (greater than 0) are required',
                    ], 400);
                }

                // Get ticket
                $ticket = Ticket::find($ticketId);
                if (!$ticket) {
                    return response()->json([
                        'success' => false,
                        'message' => "Ticket with ID {$ticketId} not found",
                    ], 404);
                }

                // Verify ticket belongs to event
                if ($ticket->event_id !== $eventId) {
                    return response()->json([
                        'success' => false,
                        'message' => "Ticket {$ticketId} does not belong to event {$eventId}",
                    ], 400);
                }

                // Check availability
                $isAvailable = $ticket->isAvailable($quantity);
                if (!$isAvailable) {
                    Log::info('Ticket availability check failed', [
                        'ticketId' => $ticketId,
                        'ticketName' => $ticket->type_name,
                        'requestedQuantity' => $quantity,
                        'available' => $ticket->available,
                    ]);
                    return response()->json([
                        'success' => false,
                        'message' => "Ticket \"{$ticket->type_name}\" is not available (requested: {$quantity})",
                    ], 400);
                }

                // Calculate total for this ticket type
                // Fee: 6% + 100 Naira per ticket
                $ticketSubtotal = $ticket->price * $quantity;
                $feePerTicket = round($ticket->price * 0.06) + 100; // 6% + 100 Naira
                $totalFees = $feePerTicket * $quantity;
                $totalAmount = $ticketSubtotal + $totalFees;
                $grandTotal += $totalAmount;

                $validatedSelections[] = [
                    'ticket' => $ticket,
                    'quantity' => $quantity,
                    'totalAmount' => $totalAmount,
                    'subtotal' => $ticketSubtotal,
                    'fees' => $totalFees,
                ];
            }

            // Apply points discount if user wants to use points (only for authenticated users)
            $pointsDiscount = 0;
            $pointsUsed = 0;
            $finalAmount = $grandTotal;

            if ($pointsToUse && $pointsToUse > 0) {
                if (!$user) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Points can only be used by authenticated users',
                    ], 400);
                }
                try {
                    $redemptionResult = app(PointsRedemptionService::class)->applyPointsDiscount([
                        'userId' => $user->id,
                        'totalAmount' => $grandTotal,
                        'pointsToUse' => $pointsToUse,
                    ]);
                    $pointsDiscount = $redemptionResult['discountAmount'];
                    $pointsUsed = $redemptionResult['pointsUsed'];
                    $finalAmount = $redemptionResult['finalAmount'];
                } catch (\Exception $pointsError) {
                    return response()->json([
                        'success' => false,
                        'message' => $pointsError->getMessage() ?: 'Failed to apply points discount',
                        'error' => 'POINTS_REDEMPTION_FAILED',
                    ], 400);
                }
            }

            // Get user email and name for payment
            $userEmail = $user ? $user->email : $contactInfo['email'];
            $userName = $user ? $user->name : "{$contactInfo['first_name']} {$contactInfo['last_name']}";

            if (!$userEmail) {
                return response()->json([
                    'success' => false,
                    'message' => 'User email is required for booking',
                ], 400);
            }

            // Create transaction reference
            $transactionReference = 'TXN-' . time() . '-' . strtoupper(Str::substr(Str::uuid()->toString(), 0, 8));

            // Initialize payment
            $isWebRequest = $request->header('User-Agent') && str_contains($request->header('User-Agent'), 'Mozilla') || $request->header('Origin');
            $callbackUrl = $isWebRequest
                ? (config('app.frontend_url', 'http://localhost:3001') . '/payment/success')
                : 'passpro://payment/callback';

            $paymentData = [
                'amount' => $finalAmount,
                'email' => $userEmail,
                'currency' => 'NGN',
                'metadata' => [
                    'eventId' => $eventId,
                    'eventTitle' => $event->title,
                    'ticketSelections' => $ticketSelections,
                    'userId' => $user?->id,
                    'userName' => $userName,
                    'guestCheckout' => $guestCheckout,
                    'contactInfo' => $guestCheckout ? $contactInfo : null,
                ],
                'callbackUrl' => $callbackUrl,
            ];

            $paymentResult = $this->paymentService->initializePayment($paymentProvider, $paymentData);

            if (!($paymentResult['success'] ?? false)) {
                return response()->json([
                    'success' => false,
                    'message' => $paymentResult['message'] ?? 'Failed to initialize payment',
                    'error' => $paymentResult['error'] ?? null,
                ], 400);
            }

            // Create transaction record
            $transaction = Transaction::create([
                'id' => Str::uuid()->toString(),
                'user_id' => $user?->id,
                'provider' => $paymentProvider,
                'amount' => $finalAmount,
                'currency' => 'NGN',
                'status' => 'pending',
                'reference' => $paymentResult['reference'] ?? $transactionReference,
                'metadata' => [
                    'originalAmount' => $grandTotal,
                    'pointsDiscount' => $pointsDiscount,
                    'pointsUsed' => $pointsUsed,
                    'finalAmount' => $finalAmount,
                    'eventId' => $eventId,
                    'eventTitle' => $event->title,
                    'ticketSelections' => $ticketSelections,
                    'guestCheckout' => $guestCheckout,
                    'contactInfo' => $guestCheckout ? $contactInfo : null,
                ],
            ]);

            // Calculate total fees for breakdown
            $totalFees = array_sum(array_column($validatedSelections, 'fees'));
            $totalSubtotal = array_sum(array_column($validatedSelections, 'subtotal'));

            // Create ticket purchases (with pending status - will be updated after payment)
            $purchases = [];
            foreach ($validatedSelections as $selection) {
                $purchases[] = TicketPurchase::create([
                    'id' => Str::uuid()->toString(),
                    'user_id' => $user?->id,
                    'event_id' => $eventId,
                    'ticket_id' => $selection['ticket']->id,
                    'quantity' => $selection['quantity'],
                    'total_amount' => $selection['totalAmount'],
                    'status' => 'pending',
                    'transaction_id' => $transaction->id,
                ]);
            }

            // Update transaction with purchase IDs
            $purchaseIds = collect($purchases)->pluck('id')->toArray();
            $transaction->update([
                'purchase_id' => implode(',', $purchaseIds),
                'metadata' => array_merge($transaction->metadata ?? [], [
                    'purchaseIds' => $purchaseIds,
                ]),
            ]);

            // Return booking details with payment info
            return response()->json([
                'success' => true,
                'message' => 'Booking created successfully. Please complete payment.',
                'data' => [
                    'booking_id' => $transaction->id,
                    'transaction_reference' => $transaction->reference,
                    'event' => [
                        'id' => $event->id,
                        'title' => $event->title,
                    ],
                    'tickets' => collect($purchases)->map(function ($purchase, $index) use ($validatedSelections) {
                        $selection = $validatedSelections[$index];
                        return [
                            'purchase_id' => $purchase->id,
                            'ticket_type' => $selection['ticket']->type_name,
                            'quantity' => $purchase->quantity,
                            'unit_price' => $selection['ticket']->price,
                            'unit_fee' => round($selection['ticket']->price * 0.06) + 100,
                            'subtotal' => $selection['subtotal'],
                            'fees' => $selection['fees'],
                            'total_amount' => $purchase->total_amount,
                        ];
                    })->toArray(),
                    'subtotal' => $totalSubtotal,
                    'fees' => $totalFees,
                    'total_amount' => $finalAmount,
                    'original_amount' => $grandTotal,
                    'points_discount' => $pointsDiscount,
                    'points_used' => $pointsUsed,
                    'currency' => 'NGN',
                    'payment' => [
                        'provider' => $paymentProvider,
                        'authorization_url' => $paymentResult['authorizationUrl'] ?? null,
                        'payment_url' => $paymentResult['authorizationUrl'] ?? null,
                        'access_code' => $paymentResult['accessCode'] ?? null,
                        'reference' => $paymentResult['reference'] ?? null,
                        'paystack_public_key' => config('services.paystack.public_key', ''),
                    ],
                    'status' => 'pending',
                ],
            ], 201);
        } catch (\Exception $e) {
            Log::error('Book tickets error: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json([
                'success' => false,
                'message' => 'Failed to book tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Confirm booking after payment (webhook/callback handler)
     * 
     * @route POST /api/v1/bookings/confirm
     */
    public function confirmBooking(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'transaction_reference' => 'required|string',
                'payment_status' => 'sometimes|string',
                'payment_provider' => 'sometimes|string|in:paystack,flutterwave',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $transactionReference = $request->input('transaction_reference');
            $paymentStatus = $request->input('payment_status');
            $paymentProvider = $request->input('payment_provider', 'paystack');

            // Find transaction
            $transaction = Transaction::where('reference', $transactionReference)->first();
            if (!$transaction) {
                return response()->json([
                    'success' => false,
                    'message' => 'Transaction not found',
                ], 404);
            }

            // Find associated purchases
            $purchases = TicketPurchase::where('transaction_id', $transaction->id)->get();
            if ($purchases->isEmpty()) {
                return response()->json([
                    'success' => false,
                    'message' => 'No purchases found for this transaction',
                ], 404);
            }

            // If transaction is still pending, verify payment directly from provider
            $isPaymentSuccessful = $paymentStatus === 'success' || $transaction->status === 'success';

            if (!$isPaymentSuccessful && $transaction->status === 'pending') {
                // Verify payment directly from payment provider
                try {
                    $verification = $this->paymentService->verifyPayment($paymentProvider, $transactionReference);

                    if (($verification['success'] ?? false) && ($verification['status'] ?? null) === 'success') {
                        $isPaymentSuccessful = true;
                        // Update transaction status immediately
                        $transaction->update([
                            'status' => 'success',
                            'transaction_id' => $verification['transactionId'] ?? $transaction->transaction_id,
                            'metadata' => array_merge($transaction->metadata ?? [], $verification['metadata'] ?? [], [
                                'verifiedAt' => now()->toISOString(),
                                'verifiedBy' => 'confirmBooking',
                            ]),
                        ]);
                        Log::info('Payment verified and transaction updated', ['reference' => $transactionReference]);
                    }
                } catch (\Exception $verifyError) {
                    Log::error('Error verifying payment in confirmBooking: ' . $verifyError->getMessage());
                    // Continue with existing status check
                }
            }

            // If payment is successful
            if ($isPaymentSuccessful) {
                // Update transaction status
                $transaction->update(['status' => 'success']);

                // Update purchases to paid and generate QR codes
                $updatedPurchases = [];
                foreach ($purchases as $purchase) {
                    // Decrease available tickets
                    $ticket = Ticket::find($purchase->ticket_id);
                    if ($ticket) {
                        $ticket->decreaseAvailable($purchase->quantity);
                    }

                    // Generate QR code
                    $qrResult = app(QRCodeService::class)->generateTicketQRCode([
                        'ticketId' => $purchase->ticket_id,
                        'purchaseId' => $purchase->id,
                        'eventId' => $purchase->event_id,
                        'userId' => $purchase->user_id,
                    ]);
                    $qrCodeDataUrl = $qrResult['qrCodeDataUrl'];
                    $expiry = $qrResult['expiry'];

                    // Update purchase with QR code and paid status
                    $purchase->update([
                        'status' => 'paid',
                        'qr_code' => $qrCodeDataUrl,
                        'qr_code_expiry' => $expiry,
                    ]);

                    $updatedPurchases[] = $purchase->fresh();
                }

                // Get event details for notification
                $event = Event::find($purchases[0]->event_id);
                $purchaseUser = $purchases[0]->user_id ? User::find($purchases[0]->user_id) : null;

                if ($event && $purchaseUser) {
                    $totalTickets = $purchases->sum('quantity');

                    // Award points for ticket purchase (10 points per ticket)
                    $pointsPerTicket = 10;
                    $pointsEarned = $totalTickets * $pointsPerTicket;

                    try {
                        app(PointsService::class)->awardPoints([
                            'userId' => $purchases[0]->user_id,
                            'points' => $pointsEarned,
                            'sourceType' => 'ticket_purchase',
                            'sourceId' => $transaction->id,
                            'description' => "Earned {$pointsEarned} PassPoints for purchasing {$totalTickets} ticket" . ($totalTickets > 1 ? 's' : ''),
                            'expiresInMonths' => 24,
                        ]);
                    } catch (\Exception $pointsError) {
                        Log::error('Error awarding points: ' . $pointsError->getMessage());
                        // Don't fail the booking if points award fails
                    }

                    // Add user to event community (chat room)
                    try {
                        $chatRoom = \App\Models\ChatRoom::findOrCreateForEvent(
                            $event->id,
                            $event->title,
                            $event->organizer_id
                        );
                        $isMember = \App\Models\ChatRoomMember::where('chat_room_id', $chatRoom->id)
                            ->where('user_id', $user->id)
                            ->exists();
                        if (!$isMember) {
                            \App\Models\ChatRoomMember::create([
                                'id' => \Illuminate\Support\Str::uuid()->toString(),
                                'chat_room_id' => $chatRoom->id,
                                'user_id' => $user->id,
                                'joined_at' => now(),
                            ]);
                        }
                    } catch (\Exception $e) {
                        Log::error('Error adding user to community: ' . $e->getMessage());
                        // Don't fail the booking if community join fails
                    }

                    // Send notifications
                    try {
                        $notificationService = app(\App\Services\NotificationService::class);
                        $notificationService->sendUserNotification(
                            $user->id,
                            'booking_confirmed',
                            'Booking Confirmed',
                            "Your booking for {$event->title} has been confirmed!",
                            [
                                'eventId' => $event->id,
                                'transactionId' => $transaction->id,
                            ]
                        );
                    } catch (\Exception $e) {
                        Log::error('Error sending notification: ' . $e->getMessage());
                        // Don't fail the booking if notification fails
                    }
                }

                return response()->json([
                    'success' => true,
                    'message' => 'Booking confirmed successfully',
                    'data' => [
                        'transaction_id' => $transaction->id,
                        'purchases' => $updatedPurchases,
                    ],
                ]);
            } else {
                // Payment failed - update status
                $transaction->update(['status' => 'failed']);

                // Update purchases to cancelled
                foreach ($purchases as $purchase) {
                    $purchase->update(['status' => 'cancelled']);
                }

                return response()->json([
                    'success' => false,
                    'message' => 'Payment failed. Booking cancelled.',
                    'data' => [
                        'transaction_id' => $transaction->id,
                    ],
                ], 400);
            }
        } catch (\Exception $e) {
            Log::error('Confirm booking error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to confirm booking',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's bookings
     * 
     * @route GET /api/v1/bookings
     */
    public function getMyBookings(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $purchases = TicketPurchase::where('user_id', $user->id)
                ->with(['event', 'ticket'])
                ->get()
                ->map(function ($purchase) {
                    $purchaseArray = $purchase->toArray();
                    $eventData = $purchase->event ? [
                        'id' => $purchase->event->id,
                        'title' => $purchase->event->title,
                        'start_date' => $purchase->event->start_date,
                        'end_date' => $purchase->event->end_date,
                        'venue' => $purchase->event->venue,
                        'location_city' => $purchase->event->location_city,
                        'location_country' => $purchase->event->location_country,
                        'cover_image_url' => $purchase->event->cover_image_url,
                    ] : null;
                    $ticketData = $purchase->ticket ? [
                        'id' => $purchase->ticket->id,
                        'type_name' => $purchase->ticket->type_name,
                        'price' => $purchase->ticket->price,
                    ] : null;
                    
                    return array_merge($purchaseArray, [
                        'event' => $eventData,
                        'ticket' => $ticketData,
                    ]);
                });

            return response()->json([
                'success' => true,
                'data' => $purchases,
                'count' => $purchases->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get my bookings error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get bookings',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get booking by ID
     * 
     * @route GET /api/v1/bookings/{id}
     */
    public function getBooking(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Find purchase
            $purchase = TicketPurchase::with(['event', 'ticket', 'transaction'])->find($id);
            if (!$purchase) {
                return response()->json([
                    'success' => false,
                    'message' => 'Booking not found',
                ], 404);
            }

            // Verify ownership
            if ($purchase->user_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You can only view your own bookings',
                ], 403);
            }

            $purchaseArray = $purchase->toArray();
            $eventData = $purchase->event ? [
                'id' => $purchase->event->id,
                'title' => $purchase->event->title,
                'start_date' => $purchase->event->start_date,
                'end_date' => $purchase->event->end_date,
                'venue' => $purchase->event->venue,
                'location_address' => $purchase->event->location_address,
                'location_city' => $purchase->event->location_city,
                'location_country' => $purchase->event->location_country,
                'cover_image_url' => $purchase->event->cover_image_url,
            ] : null;
            $ticketData = $purchase->ticket ? [
                'id' => $purchase->ticket->id,
                'type_name' => $purchase->ticket->type_name,
                'price' => $purchase->ticket->price,
                'description' => $purchase->ticket->description,
            ] : null;
            
            return response()->json([
                'success' => true,
                'data' => array_merge($purchaseArray, [
                    'transaction' => $purchase->transaction,
                    'event' => $eventData,
                    'ticket' => $ticketData,
                ]),
            ]);
        } catch (\Exception $e) {
            Log::error('Get booking error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get booking',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Share ticket via email (generates PDF with recipient details and sends email)
     * 
     * @route POST /api/v1/bookings/{id}/share
     */
    public function shareTicket(Request $request, string $id): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'recipientName' => 'required|string',
                'recipientEmail' => 'required|email',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $recipientName = $request->input('recipientName');
            $recipientEmail = $request->input('recipientEmail');

            // Find purchase
            $purchase = TicketPurchase::with(['event', 'ticket', 'user'])->find($id);
            if (!$purchase) {
                return response()->json([
                    'success' => false,
                    'message' => 'Booking not found',
                ], 404);
            }

            if (!$purchase->event || !$purchase->ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event or ticket not found',
                ], 404);
            }

            if (!$purchase->user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            // Get or generate QR code
            $qrCodeDataUrl = $purchase->qr_code;
            if (!$qrCodeDataUrl) {
                $qrResult = app(QRCodeService::class)->generateTicketQRCode([
                    'ticketId' => $purchase->ticket_id,
                    'purchaseId' => $purchase->id,
                    'eventId' => $purchase->event_id,
                    'userId' => $purchase->user_id,
                ]);
                $qrCodeDataUrl = $qrResult['qrCodeDataUrl'];
                
                // Update purchase with QR code
                $purchase->update([
                    'qr_code' => $qrCodeDataUrl,
                    'qr_code_expiry' => $qrResult['expiry'],
                ]);
            }

            // Generate ticket number (deterministic based on purchase ID)
            $ticketNumber = $this->generateTicketId($purchase->id);
            $logoUrl = config('app.logo_url', '');

            // Generate PDF
            $pdfService = app(PDFService::class);
            $pdfBuffer = $pdfService->generateTicketPDF([
                'event' => $purchase->event,
                'ticket' => $purchase->ticket,
                'purchase' => $purchase,
                'ticketHolderName' => $recipientName,
                'ticketHolderEmail' => $recipientEmail,
                'qrCodeDataUrl' => $qrCodeDataUrl,
                'ticketNumber' => $ticketNumber,
                'logoUrl' => $logoUrl,
            ]);

            // Send email with PDF
            $emailService = app(EmailService::class);
            $emailResult = $emailService->sendTicketPDF(
                $recipientEmail,
                $recipientName,
                $purchase->event->title,
                $pdfBuffer
            );

            if (!$emailResult['success']) {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to send email',
                    'error' => $emailResult['error'] ?? null,
                ], 500);
            }

            return response()->json([
                'success' => true,
                'message' => 'Ticket shared successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Share ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to share ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Download ticket as PDF
     * 
     * @route GET /api/v1/bookings/{id}/download
     */
    public function downloadTicketPDF(Request $request, string $id)
    {
        try {
            // Find purchase
            $purchase = TicketPurchase::with(['event', 'ticket', 'user'])->find($id);
            if (!$purchase) {
                return response()->json([
                    'success' => false,
                    'message' => 'Booking not found',
                ], 404);
            }

            if (!$purchase->event || !$purchase->ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event or ticket not found',
                ], 404);
            }

            // Get recipient details if shared (from query params)
            $recipientName = $request->query('recipientName');
            $recipientEmail = $request->query('recipientEmail');
            $isShared = !!($recipientName && $recipientEmail);
            
            // Use recipient details if shared, otherwise use original purchaser
            $ticketHolderName = $isShared ? $recipientName : $purchase->user->name;
            $ticketHolderEmail = $isShared ? $recipientEmail : $purchase->user->email;

            // Get or generate QR code
            $qrCodeDataUrl = $purchase->qr_code;
            if (!$qrCodeDataUrl) {
                $qrResult = app(QRCodeService::class)->generateTicketQRCode([
                    'ticketId' => $purchase->ticket_id,
                    'purchaseId' => $purchase->id,
                    'eventId' => $purchase->event_id,
                    'userId' => $purchase->user_id,
                ]);
                $qrCodeDataUrl = $qrResult['qrCodeDataUrl'];
                
                // Update purchase with QR code
                $purchase->update([
                    'qr_code' => $qrCodeDataUrl,
                    'qr_code_expiry' => $qrResult['expiry'],
                ]);
            }

            // Generate ticket number
            $ticketNumber = $this->generateTicketId($purchase->id);
            $logoUrl = config('app.logo_url', '');

            // Generate PDF
            $pdfService = app(PDFService::class);
            $pdfBuffer = $pdfService->generateTicketPDF([
                'event' => $purchase->event,
                'ticket' => $purchase->ticket,
                'purchase' => $purchase,
                'ticketHolderName' => $ticketHolderName,
                'ticketHolderEmail' => $ticketHolderEmail,
                'qrCodeDataUrl' => $qrCodeDataUrl,
                'ticketNumber' => $ticketNumber,
                'logoUrl' => $logoUrl,
            ]);

            // Return PDF response
            $fileName = $isShared 
                ? "ticket_{$purchase->id}_shared.pdf"
                : "ticket_{$purchase->id}.pdf";

            return response($pdfBuffer, 200)
                ->header('Content-Type', 'application/pdf')
                ->header('Content-Disposition', "attachment; filename=\"{$fileName}\"")
                ->header('Content-Length', strlen($pdfBuffer));
        } catch (\Exception $e) {
            Log::error('Download ticket PDF error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to generate PDF',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Generate simple 10-digit ticket ID (deterministic based on purchase ID)
     */
    private function generateTicketId(string $purchaseId): string
    {
        // Create a hash from purchase ID to get consistent 10-digit number
        $hash = 0;
        for ($i = 0; $i < strlen($purchaseId); $i++) {
            $char = ord($purchaseId[$i]);
            $hash = (($hash << 5) - $hash) + $char;
            $hash = $hash & $hash; // Convert to 32-bit integer
        }
        // Convert to positive number and ensure it's exactly 10 digits
        $num = abs($hash) % 9000000000 + 1000000000; // Range: 1000000000 to 9999999999
        return (string) $num;
    }
}
