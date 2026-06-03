<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use App\Models\PromotionPlan;
use App\Models\Event;
use App\Services\WalletService;
use App\Services\PaymentService;

class PromotionPlanController extends Controller
{
    protected $walletService;
    protected $paymentService;

    public function __construct(WalletService $walletService, PaymentService $paymentService)
    {
        $this->walletService = $walletService;
        $this->paymentService = $paymentService;
    }

    /**
     * Get all promotion plans (public endpoint - no auth required)
     */
    public function getPromotionPlans(Request $request): JsonResponse
    {
        try {
            $activeOnly = $request->query('active_only') === 'true';
            
            $query = PromotionPlan::query();
            if ($activeOnly) {
                $query->where('is_active', true);
            }
            
            $plans = $query->orderBy('display_order', 'asc')
                ->orderBy('name', 'asc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => $plans,
                'count' => $plans->count(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get promotion plans',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get promotion plan by ID
     */
    public function getPromotionPlanById(string $id): JsonResponse
    {
        try {
            $plan = PromotionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $plan,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get promotion plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create promotion plan (admin only)
     */
    public function createPromotionPlan(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validated = $request->validate([
                'name' => 'required|string|max:100',
                'duration_days' => 'required|integer|min:1',
                'amount' => 'required|numeric|min:0',
                'description' => 'nullable|string',
                'is_active' => 'nullable|boolean',
                'display_order' => 'nullable|integer',
            ]);

            // Check if plan with same name exists
            $existingPlan = PromotionPlan::where('name', $validated['name'])->first();
            if ($existingPlan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan with this name already exists',
                ], 409);
            }

            $plan = PromotionPlan::create($validated);

            return response()->json([
                'success' => true,
                'message' => 'Promotion plan created successfully',
                'data' => $plan,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create promotion plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update promotion plan (admin only)
     */
    public function updatePromotionPlan(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validated = $request->validate([
                'name' => 'nullable|string|max:100',
                'duration_days' => 'nullable|integer|min:1',
                'amount' => 'nullable|numeric|min:0',
                'description' => 'nullable|string',
                'is_active' => 'nullable|boolean',
                'display_order' => 'nullable|integer',
            ]);

            $plan = PromotionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan not found',
                ], 404);
            }

            // Check if name is being changed and if new name already exists
            if (isset($validated['name']) && $validated['name'] !== $plan->name) {
                $planWithName = PromotionPlan::where('name', $validated['name'])->first();
                if ($planWithName) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Promotion plan with this name already exists',
                    ], 409);
                }
            }

            $plan->update($validated);

            return response()->json([
                'success' => true,
                'message' => 'Promotion plan updated successfully',
                'data' => $plan->fresh(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update promotion plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete promotion plan (admin only)
     */
    public function deletePromotionPlan(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $plan = PromotionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan not found',
                ], 404);
            }

            $plan->delete();

            return response()->json([
                'success' => true,
                'message' => 'Promotion plan deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete promotion plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Activate promotion plan for an event (organizer only)
     */
    public function activatePromotionPlan(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $validated = $request->validate([
                'eventId' => 'required|string',
                'promotionPlanId' => 'required|string',
                'paymentMethod' => 'nullable|string|in:wallet,gateway',
            ]);

            $eventId = $validated['eventId'];
            $promotionPlanId = $validated['promotionPlanId'];
            $paymentMethod = $validated['paymentMethod'] ?? 'gateway';

            // Get promotion plan
            $plan = PromotionPlan::find($promotionPlanId);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan not found',
                ], 404);
            }

            if (!$plan->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Promotion plan is not active',
                ], 400);
            }

            // Get event and verify ownership
            $event = Event::find($eventId);
            if (!$event) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event not found',
                ], 404);
            }

            if ($event->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to promote this event',
                ], 403);
            }

            // Check if event already has an active promotion
            $existingPromotions = DB::table('event_promotions')
                ->where('event_id', $eventId)
                ->where('expires_at', '>', now())
                ->where('status', 'active')
                ->exists();

            if ($existingPromotions) {
                return response()->json([
                    'success' => false,
                    'message' => 'Event already has an active promotion. Please wait for it to expire.',
                ], 400);
            }

            // Handle wallet payment if selected
            if ($paymentMethod === 'wallet') {
                $walletBalance = $this->walletService->getWalletBalance($user->id);
                if ($walletBalance < $plan->amount) {
                    return response()->json([
                        'success' => false,
                        'message' => "Insufficient wallet balance. Your balance is ₦" . number_format($walletBalance, 2) . ", but you need ₦" . number_format($plan->amount, 2),
                    ], 400);
                }

                // Deduct from wallet
                $deductResult = $this->walletService->deductFunds(
                    $user->id,
                    $plan->amount,
                    'featured_event',
                    "Event Promotion: {$plan->name} - {$event->title}",
                    $eventId,
                    [
                        'eventId' => $eventId,
                        'promotionPlanId' => $promotionPlanId,
                        'planName' => $plan->name,
                        'durationDays' => $plan->duration_days,
                    ]
                );

                if (!$deductResult['success']) {
                    return response()->json([
                        'success' => false,
                        'message' => $deductResult['error'] ?? 'Failed to deduct from wallet',
                    ], 400);
                }

                // Activate promotion
                $promotionId = $this->activateEventPromotion($eventId, $promotionPlanId, $user->id);

                return response()->json([
                    'success' => true,
                    'message' => 'Event promotion activated successfully',
                    'data' => [
                        'promotionId' => $promotionId,
                        'eventId' => $eventId,
                        'planName' => $plan->name,
                        'expiresAt' => now()->addDays($plan->duration_days)->toIso8601String(),
                        'amount' => $plan->amount,
                        'paymentMethod' => 'wallet',
                    ],
                ]);
            } else {
                // Gateway payment - initialize payment
                $paymentData = $this->paymentService->initializePayment('paystack', [
                    'amount' => $plan->amount,
                    'email' => $user->email,
                    'currency' => 'NGN',
                    'reference' => 'PROMO-' . $eventId . '-' . time(),
                    'metadata' => [
                        'userId' => $user->id,
                        'eventId' => $eventId,
                        'promotionPlanId' => $promotionPlanId,
                        'type' => 'event_promotion',
                        'planName' => $plan->name,
                    ],
                    'callbackUrl' => config('app.mobile_app_url', 'http://localhost:3002') . '/payment/callback',
                ]);

                return response()->json([
                    'success' => true,
                    'message' => 'Payment initialized',
                    'data' => [
                        'authorizationUrl' => $paymentData['authorizationUrl'] ?? null,
                        'reference' => $paymentData['reference'] ?? null,
                        'eventId' => $eventId,
                        'promotionPlanId' => $promotionPlanId,
                        'amount' => $plan->amount,
                        'paymentMethod' => 'gateway',
                    ],
                ]);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to activate promotion plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Helper function to activate event promotion
     */
    protected function activateEventPromotion(string $eventId, string $promotionPlanId, string $organizerId): string
    {
        $promotionId = \Illuminate\Support\Str::uuid()->toString();

        // Get promotion plan details
        $plan = PromotionPlan::find($promotionPlanId);
        if (!$plan) {
            throw new \Exception('Promotion plan not found');
        }

        // Calculate expiration date
        $expiresAt = now()->addDays($plan->duration_days);

        // Try to create promotion record (table may not exist yet)
        try {
            DB::table('event_promotions')->insert([
                'id' => $promotionId,
                'event_id' => $eventId,
                'promotion_plan_id' => $promotionPlanId,
                'organizer_id' => $organizerId,
                'status' => 'active',
                'expires_at' => $expiresAt,
                'created_at' => now(),
            ]);
        } catch (\Exception $e) {
            // Table doesn't exist yet, just log and continue
            \Log::info('event_promotions table does not exist, skipping promotion record creation');
        }

        // Set event as featured
        Event::where('id', $eventId)->update(['is_featured' => true]);

        return $promotionId;
    }
}
