<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use App\Models\SubscriptionPlan;

class SubscriptionPlanController extends Controller
{
    /**
     * Get all subscription plans (public endpoint - no auth required)
     */
    public function getSubscriptionPlans(Request $request): JsonResponse
    {
        try {
            $activeOnly = $request->query('active_only') === 'true';
            $planType = $request->query('plan_type');
            
            $query = SubscriptionPlan::query();
            
            if ($activeOnly) {
                $query->where('is_active', true);
            }
            
            if ($planType && in_array($planType, ['free', 'premium'])) {
                $query->where('plan_type', $planType);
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
                'message' => 'Failed to get subscription plans',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get subscription plan by ID
     */
    public function getSubscriptionPlanById(string $id): JsonResponse
    {
        try {
            $plan = SubscriptionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Subscription plan not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $plan,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get subscription plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get default subscription plan
     */
    public function getDefaultSubscriptionPlan(): JsonResponse
    {
        try {
            $plan = SubscriptionPlan::where('is_default', true)->first();
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Default subscription plan not found',
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => $plan,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get default subscription plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create subscription plan (admin only)
     */
    public function createSubscriptionPlan(Request $request): JsonResponse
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
                'plan_type' => 'required|string|in:free,premium',
                'billing_period' => 'nullable|string|in:monthly,biannually,annually,lifetime',
                'amount' => 'required|numeric|min:0',
                'description' => 'nullable|string',
                'features' => 'nullable|array',
                'restrictions' => 'nullable|array',
                'is_active' => 'nullable|boolean',
                'is_default' => 'nullable|boolean',
                'display_order' => 'nullable|integer',
            ]);

            // Validate billing_period for premium plans
            if ($validated['plan_type'] === 'premium' && !$validated['billing_period']) {
                return response()->json([
                    'success' => false,
                    'message' => 'billing_period is required for premium plans',
                ], 400);
            }

            // Check if plan with same name exists
            $existingPlan = SubscriptionPlan::where('name', $validated['name'])->first();
            if ($existingPlan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Subscription plan with this name already exists',
                ], 409);
            }

            // If setting as default, unset other default plans
            if ($validated['is_default'] ?? false) {
                SubscriptionPlan::where('is_default', true)->update(['is_default' => false]);
            }

            $plan = SubscriptionPlan::create([
                'name' => $validated['name'],
                'plan_type' => $validated['plan_type'],
                'billing_period' => $validated['plan_type'] === 'free' ? null : ($validated['billing_period'] ?? null),
                'amount' => $validated['amount'],
                'description' => $validated['description'] ?? null,
                'features' => $validated['features'] ?? null,
                'restrictions' => $validated['restrictions'] ?? null,
                'is_active' => $validated['is_active'] ?? true,
                'is_default' => $validated['is_default'] ?? false,
                'display_order' => $validated['display_order'] ?? 0,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Subscription plan created successfully',
                'data' => $plan,
            ], 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create subscription plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update subscription plan (admin only)
     */
    public function updateSubscriptionPlan(Request $request, string $id): JsonResponse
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
                'plan_type' => 'nullable|string|in:free,premium',
                'billing_period' => 'nullable|string|in:monthly,biannually,annually,lifetime',
                'amount' => 'nullable|numeric|min:0',
                'description' => 'nullable|string',
                'features' => 'nullable|array',
                'restrictions' => 'nullable|array',
                'is_active' => 'nullable|boolean',
                'is_default' => 'nullable|boolean',
                'display_order' => 'nullable|integer',
            ]);

            $plan = SubscriptionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Subscription plan not found',
                ], 404);
            }

            // Check if name is being changed and if new name already exists
            if (isset($validated['name']) && $validated['name'] !== $plan->name) {
                $planWithName = SubscriptionPlan::where('name', $validated['name'])->first();
                if ($planWithName) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Subscription plan with this name already exists',
                    ], 409);
                }
            }

            // If setting as default, unset other default plans
            if (isset($validated['is_default']) && $validated['is_default']) {
                SubscriptionPlan::where('is_default', true)
                    ->where('id', '!=', $id)
                    ->update(['is_default' => false]);
            }

            $plan->update($validated);

            return response()->json([
                'success' => true,
                'message' => 'Subscription plan updated successfully',
                'data' => $plan->fresh(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update subscription plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete subscription plan (admin only)
     */
    public function deleteSubscriptionPlan(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $plan = SubscriptionPlan::find($id);
            if (!$plan) {
                return response()->json([
                    'success' => false,
                    'message' => 'Subscription plan not found',
                ], 404);
            }

            // Don't allow deletion of default plan
            if ($plan->is_default) {
                return response()->json([
                    'success' => false,
                    'message' => 'Cannot delete the default subscription plan',
                ], 400);
            }

            $plan->delete();

            return response()->json([
                'success' => true,
                'message' => 'Subscription plan deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete subscription plan',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
