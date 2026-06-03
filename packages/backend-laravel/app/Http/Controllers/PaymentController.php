<?php

namespace App\Http\Controllers;

use App\Models\Transaction;
use App\Models\TicketPurchase;
use App\Models\User;
use App\Services\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;

class PaymentController extends Controller
{
    protected $paymentService;

    public function __construct(PaymentService $paymentService)
    {
        $this->paymentService = $paymentService;
    }

    /**
     * Initialize payment
     * 
     * @route POST /api/v1/payments/initialize
     */
    public function initializePayment(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'amount' => 'required|numeric|min:0.01',
                'email' => 'required|email',
                'eventId' => 'required|string',
                'ticketSelections' => 'sometimes|array',
                'currency' => 'sometimes|string',
                'provider' => 'sometimes|string|in:paystack,flutterwave',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $amount = (float) $request->input('amount');
            $email = $request->input('email');
            $eventId = $request->input('eventId');
            $ticketSelections = $request->input('ticketSelections', []);
            $currency = $request->input('currency', 'NGN');
            $provider = $request->input('provider', 'paystack');
            $firstName = $request->input('firstName');
            $lastName = $request->input('lastName');
            $phone = $request->input('phone');
            $user = $request->user();

            // Prepare payment initialization data
            $paymentData = [
                'amount' => $amount,
                'email' => $email,
                'currency' => $currency,
                'metadata' => [
                    'firstName' => $firstName,
                    'lastName' => $lastName,
                    'phone' => $phone,
                    'eventId' => $eventId,
                    'ticketSelections' => $ticketSelections,
                    'userId' => $user?->id,
                ],
                'callbackUrl' => config('app.mobile_app_url', 'http://localhost:3002') . '/payment/callback',
            ];

            // Get or create user ID
            $userId = $user?->id;
            if (!$userId) {
                $foundUser = User::where('email', $email)->first();
                if ($foundUser) {
                    $userId = $foundUser->id;
                }
            }

            // Initialize payment
            $result = $this->paymentService->initializePayment($provider, $paymentData);

            if (!$result['success']) {
                return response()->json([
                    'success' => false,
                    'message' => $result['message'] ?? 'Failed to initialize payment',
                    'data' => [
                        'reference' => $result['reference'] ?? null,
                    ],
                ], 400);
            }

            // Save transaction to database
            if ($userId) {
                try {
                    Transaction::create([
                        'id' => \Illuminate\Support\Str::uuid()->toString(),
                        'user_id' => $userId,
                        'provider' => $provider,
                        'amount' => $amount,
                        'currency' => $currency,
                        'status' => 'pending',
                        'reference' => $result['reference'] ?? null,
                        'metadata' => [
                            'firstName' => $firstName,
                            'lastName' => $lastName,
                            'phone' => $phone,
                            'email' => $email,
                            'eventId' => $eventId,
                            'ticketSelections' => $ticketSelections,
                            'accessCode' => $result['accessCode'] ?? null,
                        ],
                    ]);
                } catch (\Exception $e) {
                    Log::error('Error saving transaction: ' . $e->getMessage());
                    // Continue even if transaction save fails - payment is still initialized
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Payment initialized successfully',
                'data' => [
                    'authorization_url' => $result['authorizationUrl'] ?? null,
                    'reference' => $result['reference'] ?? null,
                    'access_code' => $result['accessCode'] ?? null,
                    'provider' => $result['provider'] ?? $provider,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Initialize payment error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to initialize payment',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get transaction status by reference
     * 
     * @route GET /api/v1/payments/transaction/{reference}
     */
    public function getTransactionStatus(Request $request, string $reference): JsonResponse
    {
        try {
            if (!$reference) {
                return response()->json([
                    'success' => false,
                    'message' => 'Transaction reference is required',
                ], 400);
            }

            $transaction = Transaction::where('reference', $reference)->first();

            if (!$transaction) {
                return response()->json([
                    'success' => false,
                    'message' => 'Transaction not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'reference' => $transaction->reference,
                    'status' => $transaction->status,
                    'amount' => $transaction->amount,
                    'currency' => $transaction->currency,
                    'provider' => $transaction->provider,
                    'created_at' => $transaction->created_at,
                    'updated_at' => $transaction->updated_at,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get transaction status error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get transaction status',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Verify payment
     * 
     * @route GET /api/v1/payments/verify/{reference}
     */
    public function verifyPayment(Request $request, string $reference): JsonResponse
    {
        try {
            if (!$reference) {
                return response()->json([
                    'success' => false,
                    'message' => 'Payment reference is required',
                ], 400);
            }

            $provider = $request->query('provider', 'paystack');

            // Verify payment
            $result = $this->paymentService->verifyPayment($provider, $reference);

            if (!$result['success']) {
                return response()->json([
                    'success' => false,
                    'message' => $result['message'] ?? 'Payment verification failed',
                    'data' => [
                        'status' => $result['status'] ?? null,
                        'reference' => $result['reference'] ?? null,
                    ],
                ], 400);
            }

            return response()->json([
                'success' => true,
                'message' => 'Payment verified successfully',
                'data' => [
                    'status' => $result['status'] ?? null,
                    'amount' => $result['amount'] ?? null,
                    'currency' => $result['currency'] ?? null,
                    'reference' => $result['reference'] ?? null,
                    'transactionId' => $result['transactionId'] ?? null,
                    'customer' => $result['customer'] ?? null,
                    'metadata' => $result['metadata'] ?? null,
                    'provider' => $result['provider'] ?? null,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Verify payment error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to verify payment',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Paystack webhook handler
     * 
     * @route POST /api/v1/payments/webhook/paystack
     */
    public function paystackWebhookHandler(Request $request): JsonResponse
    {
        try {
            $event = $request->all();
            
            Log::info('Webhook received', [
                'event' => $event['event'] ?? null,
                'reference' => $event['data']['reference'] ?? null,
                'timestamp' => now()->toISOString(),
            ]);

            // TODO: Implement signature verification for security

            if (($event['event'] ?? null) === 'charge.success') {
                $transaction = $event['data'] ?? [];
                $reference = $transaction['reference'] ?? null;

                if (!$reference) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Reference not found in webhook data',
                    ], 400);
                }

                Log::info('Charge success event', ['reference' => $reference]);

                // Verify the transaction
                $verification = $this->paymentService->verifyPayment('paystack', $reference);
                
                Log::info('Verification result', [
                    'success' => $verification['success'] ?? false,
                    'status' => $verification['status'] ?? null,
                    'reference' => $verification['reference'] ?? null,
                ]);

                if (($verification['success'] ?? false) && ($verification['status'] ?? null) === 'success') {
                    // Find existing transaction by reference
                    $dbTransaction = Transaction::where('reference', $reference)->first();
                    
                    if ($dbTransaction) {
                        // Update transaction status
                        $dbTransaction->update([
                            'status' => 'success',
                            'transaction_id' => $verification['transactionId'] ?? $transaction['id'] ?? null,
                            'metadata' => array_merge(
                                $dbTransaction->metadata ?? [],
                                $verification['metadata'] ?? [],
                                [
                                    'verifiedAt' => now()->toISOString(),
                                    'webhookReceived' => true,
                                ]
                            ),
                        ]);

                        Log::info('Transaction status updated to success', ['reference' => $reference]);

                        // Find existing purchases for this transaction
                        $existingPurchases = TicketPurchase::where('transaction_id', $dbTransaction->id)->get();
                        
                        Log::info('Found existing purchases', ['count' => $existingPurchases->count()]);

                        // TODO: Process purchases, generate QR codes, update ticket availability
                        // This will be handled in the BookingController or a dedicated service
                    }
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Webhook processed',
            ]);
        } catch (\Exception $e) {
            Log::error('Paystack webhook error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to process webhook',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Flutterwave webhook handler
     * 
     * @route POST /api/v1/payments/webhook/flutterwave
     */
    public function flutterwaveWebhookHandler(Request $request): JsonResponse
    {
        try {
            $event = $request->all();
            
            Log::info('Flutterwave webhook received', [
                'event' => $event['event'] ?? null,
                'tx_ref' => $event['data']['tx_ref'] ?? null,
                'status' => $event['data']['status'] ?? null,
                'timestamp' => now()->toISOString(),
            ]);

            // TODO: Implement signature verification for security
            // Verify SECRET_HASH header

            if (($event['event'] ?? null) === 'charge.completed') {
                $transaction = $event['data'] ?? [];
                $txRef = $transaction['tx_ref'] ?? null;
                $transactionId = $transaction['id'] ?? null;

                if (!$txRef && !$transactionId) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Transaction reference not found in webhook data',
                    ], 400);
                }

                Log::info('Flutterwave charge completed event', [
                    'tx_ref' => $txRef,
                    'transaction_id' => $transactionId,
                ]);

                // Verify the transaction using transaction ID
                $reference = $transactionId ?? $txRef;
                $verification = $this->paymentService->verifyPayment('flutterwave', $reference);
                
                Log::info('Flutterwave verification result', [
                    'success' => $verification['success'] ?? false,
                    'status' => $verification['status'] ?? null,
                    'reference' => $verification['reference'] ?? null,
                ]);

                if (($verification['success'] ?? false) && ($verification['status'] ?? null) === 'success') {
                    // Find existing transaction by reference
                    $dbTransaction = Transaction::where('reference', $verification['reference'])->first();
                    
                    if ($dbTransaction) {
                        // Update transaction status
                        $dbTransaction->update([
                            'status' => 'success',
                            'transaction_id' => $verification['transactionId'] ?? $transactionId ?? null,
                            'metadata' => array_merge(
                                $dbTransaction->metadata ?? [],
                                $verification['metadata'] ?? [],
                                [
                                    'verifiedAt' => now()->toISOString(),
                                    'webhookReceived' => true,
                                ]
                            ),
                        ]);

                        Log::info('Transaction status updated to success', ['reference' => $verification['reference']]);

                        // Find existing purchases for this transaction
                        $existingPurchases = TicketPurchase::where('transaction_id', $dbTransaction->id)->get();
                        
                        Log::info('Found existing purchases', ['count' => $existingPurchases->count()]);

                        // TODO: Process purchases, generate QR codes, update ticket availability
                        // This will be handled in the BookingController or a dedicated service
                    }
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Webhook processed',
            ]);
        } catch (\Exception $e) {
            Log::error('Flutterwave webhook error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to process webhook',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
