<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Event;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\PersonalAccessToken;

class VerifierController extends Controller
{
    /**
     * Verifier app login - Only for organizers
     * 
     * @route POST /api/v1/verifier/login
     */
    public function verifierLogin(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
                'password' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $email = $request->input('email');
            $password = $request->input('password');

            // Find user by email
            $user = User::findByEmail($email);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid email or password',
                ], 401);
            }

            // Check if user is an organizer
            if ($user->role !== 'organizer') {
                return response()->json([
                    'success' => false,
                    'message' => 'Only organizers can access the verifier app',
                ], 403);
            }

            // Check if user is active
            if (!$user->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Your account has been disabled. Please contact support.',
                ], 403);
            }

            // Verify password
            if (!Hash::check($password, $user->password)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid email or password',
                ], 401);
            }

            // Generate token using Sanctum
            $token = $user->createToken('verifier-app', ['verifier'])->plainTextToken;

            // Remove password from response
            $user->makeHidden(['password']);

            return response()->json([
                'success' => true,
                'message' => 'Login successful',
                'data' => [
                    'user' => $user,
                    'accessToken' => $token,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Verifier login error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Login failed',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get verifier dashboard stats
     * 
     * @route GET /api/v1/verifier/dashboard
     */
    public function getVerifierDashboard(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify user is an organizer
            if ($user->role !== 'organizer') {
                return response()->json([
                    'success' => false,
                    'message' => 'Only organizers can access this endpoint',
                ], 403);
            }

            // Get today's stats
            $todayStart = now()->startOfDay();
            $todayEnd = now()->endOfDay();

            // Get total events
            $totalEvents = Event::where('organizer_id', $user->id)->count();

            // Get today's scans (from ticket_verifications table if it exists)
            // Note: This assumes ticket_verifications table exists
            $todayScans = 0;
            $totalScans = 0;
            try {
                $todayScans = DB::table('ticket_verifications')
                    ->whereIn('event_id', function ($query) use ($user) {
                        $query->select('id')
                            ->from('events')
                            ->where('organizer_id', $user->id);
                    })
                    ->whereBetween('verified_at', [$todayStart, $todayEnd])
                    ->count();

                $totalScans = DB::table('ticket_verifications')
                    ->whereIn('event_id', function ($query) use ($user) {
                        $query->select('id')
                            ->from('events')
                            ->where('organizer_id', $user->id);
                    })
                    ->count();
            } catch (\Exception $e) {
                // Table might not exist yet, ignore
                Log::debug('ticket_verifications table not found: ' . $e->getMessage());
            }

            // Get upcoming events (next 7 days)
            $sevenDaysFromNow = now()->addDays(7);
            $upcomingEvents = Event::where('organizer_id', $user->id)
                ->where('start_date', '>=', $todayStart)
                ->where('start_date', '<=', $sevenDaysFromNow)
                ->where('status', 'published')
                ->orderBy('start_date', 'asc')
                ->limit(10)
                ->get(['id', 'title as name', 'start_date', 'end_date', 'location', 'status']);

            // Get recent verifications (last 10)
            $recentVerifications = [];
            try {
                $recentVerifications = DB::table('ticket_verifications as tv')
                    ->select([
                        'tv.id',
                        'tv.ticket_purchase_id',
                        'tv.verified_at',
                        'tv.status',
                        'e.title as event_name',
                        'u.name as attendee_name'
                    ])
                    ->join('events as e', 'tv.event_id', '=', 'e.id')
                    ->leftJoin('ticket_purchases as tp', 'tv.ticket_purchase_id', '=', 'tp.id')
                    ->leftJoin('users as u', 'tp.user_id', '=', 'u.id')
                    ->where('e.organizer_id', $user->id)
                    ->orderBy('tv.verified_at', 'desc')
                    ->limit(10)
                    ->get()
                    ->map(function ($row) {
                        return [
                            'id' => $row->id,
                            'ticketPurchaseId' => $row->ticket_purchase_id,
                            'verifiedAt' => $row->verified_at,
                            'status' => $row->status,
                            'eventName' => $row->event_name,
                            'attendeeName' => $row->attendee_name,
                        ];
                    });
            } catch (\Exception $e) {
                // Table might not exist yet, ignore
                Log::debug('ticket_verifications table not found: ' . $e->getMessage());
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'stats' => [
                        'totalEvents' => $totalEvents,
                        'todayScans' => $todayScans,
                        'totalScans' => $totalScans,
                    ],
                    'upcomingEvents' => $upcomingEvents,
                    'recentVerifications' => $recentVerifications,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get verifier dashboard error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get dashboard data',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
