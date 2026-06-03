<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use App\Services\SMSService;
use App\Services\SMSCampaignService;
use App\Models\Event;

class SMSController extends Controller
{
    protected $smsService;
    protected $smsCampaignService;

    public function __construct(SMSService $smsService, SMSCampaignService $smsCampaignService)
    {
        $this->smsService = $smsService;
        $this->smsCampaignService = $smsCampaignService;
    }

    /**
     * Validate phone number
     * @route POST /api/v1/sms/validate-phone
     */
    public function validatePhone(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'phoneNumber' => 'required|string',
            ]);

            $validation = $this->smsService->validatePhoneNumber($validated['phoneNumber']);

            return response()->json([
                'success' => true,
                'data' => [
                    'valid' => $validation['valid'],
                    'formatted' => $validation['formatted'] ?? null,
                    'error' => $validation['error'] ?? null,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to validate phone number',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send single SMS
     * @route POST /api/v1/sms/send
     */
    public function sendSingleSMS(Request $request): JsonResponse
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
                'phoneNumber' => 'required|string',
                'message' => 'required|string',
                'senderId' => 'nullable|string',
            ]);

            $result = $this->smsService->sendSMS(
                $validated['phoneNumber'],
                $validated['message'],
                ['senderId' => $validated['senderId'] ?? null]
            );

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'SMS sent successfully',
                    'data' => [
                        'messageId' => $result['messageId'],
                    ],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to send SMS',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to send SMS',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get delivery status
     * @route GET /api/v1/sms/delivery-status/:messageId
     */
    public function getSMSDeliveryStatus(string $messageId): JsonResponse
    {
        try {
            if (!$messageId) {
                return response()->json([
                    'success' => false,
                    'message' => 'Message ID is required',
                ], 400);
            }

            $status = $this->smsService->getDeliveryStatus($messageId);

            return response()->json([
                'success' => true,
                'data' => $status,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get delivery status',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create SMS campaign
     * @route POST /api/v1/sms/campaigns
     */
    public function createSmsCampaign(Request $request): JsonResponse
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
                'name' => 'required|string',
                'message' => 'required|string',
                'templateId' => 'nullable|string',
                'recipientType' => 'required|string|in:all,purchased,bookmarked,custom',
                'recipientFilters' => 'nullable|array',
                'scheduledAt' => 'nullable|date',
            ]);

            // Verify user is organizer and owns the event
            $event = Event::find($validated['eventId']);
            if (!$event || ($event->organizer_id !== $user->id && $user->role !== 'admin')) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to create campaigns for this event',
                ], 403);
            }

            $campaignId = $this->smsCampaignService->createCampaign([
                'eventId' => $validated['eventId'],
                'organizerId' => $user->id,
                'name' => $validated['name'],
                'message' => $validated['message'],
                'templateId' => $validated['templateId'] ?? null,
                'recipientType' => $validated['recipientType'],
                'recipientFilters' => $validated['recipientFilters'] ?? null,
                'scheduledAt' => isset($validated['scheduledAt']) ? new \DateTime($validated['scheduledAt']) : null,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Campaign created successfully',
                'data' => [
                    'campaignId' => $campaignId,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create campaign',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all campaigns for organizer (or all campaigns for admin)
     * @route GET /api/v1/sms/campaigns
     */
    public function getCampaigns(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $eventId = $request->query('eventId');
            $status = $request->query('status');
            $limit = (int) $request->query('limit', 50);
            $offset = (int) $request->query('offset', 0);
            $isAdmin = $user->role === 'admin';

            $query = DB::table('sms_campaigns as sc')
                ->join('events as e', 'sc.event_id', '=', 'e.id')
                ->leftJoin('users as u', 'sc.organizer_id', '=', 'u.id')
                ->select('sc.*', 'e.title as event_title', 'u.name as organizer_name', 'u.email as organizer_email');

            if (!$isAdmin) {
                $query->where('sc.organizer_id', $user->id);
            }

            if ($eventId) {
                $query->where('sc.event_id', $eventId);
            }

            if ($status) {
                $query->where('sc.status', $status);
            }

            $campaigns = $query->orderBy('sc.created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get()
                ->map(function ($campaign) {
                    $campaign->recipient_filters = $campaign->recipient_filters ? json_decode($campaign->recipient_filters, true) : null;
                    return $campaign;
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'campaigns' => $campaigns,
                    'total' => $campaigns->count(),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get campaigns',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get campaign details
     * @route GET /api/v1/sms/campaigns/:id
     */
    public function getCampaignDetails(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $isAdmin = $user->role === 'admin';
            $campaign = $this->smsCampaignService->getCampaignStatus($id);

            if (!$campaign) {
                return response()->json([
                    'success' => false,
                    'message' => 'Campaign not found',
                ], 404);
            }

            // Verify ownership (admin can view all)
            if (!$isAdmin && $campaign['organizer_id'] !== $user->id) {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to view this campaign',
                ], 403);
            }

            return response()->json([
                'success' => true,
                'data' => $campaign,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get campaign details',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Send campaign
     * @route POST /api/v1/sms/campaigns/:id/send
     */
    public function sendSmsCampaign(Request $request, string $id): JsonResponse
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
                'paymentMethod' => 'nullable|string|in:wallet,gateway',
            ]);

            $paymentMethod = $validated['paymentMethod'] ?? 'gateway';

            // Verify ownership
            $campaign = DB::table('sms_campaigns')->where('id', $id)->first();
            if (!$campaign) {
                return response()->json([
                    'success' => false,
                    'message' => 'Campaign not found',
                ], 404);
            }

            if ($campaign->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to send this campaign',
                ], 403);
            }

            $result = $this->smsCampaignService->sendCampaign($id, $user->id, $paymentMethod);

            if ($result['success']) {
                return response()->json([
                    'success' => true,
                    'message' => 'Campaign sent successfully',
                    'data' => $result['data'],
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => $result['error'] ?? 'Failed to send campaign',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to send campaign',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Cancel campaign
     * @route DELETE /api/v1/sms/campaigns/:id
     */
    public function cancelSmsCampaign(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            // Verify ownership
            $campaign = DB::table('sms_campaigns')->where('id', $id)->first();
            if (!$campaign) {
                return response()->json([
                    'success' => false,
                    'message' => 'Campaign not found',
                ], 404);
            }

            if ($campaign->organizer_id !== $user->id && $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'You do not have permission to cancel this campaign',
                ], 403);
            }

            $success = $this->smsCampaignService->cancelCampaign($id);

            if ($success) {
                return response()->json([
                    'success' => true,
                    'message' => 'Campaign cancelled successfully',
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to cancel campaign',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to cancel campaign',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Opt out of SMS
     * @route POST /api/v1/sms/opt-out
     */
    public function optOut(Request $request): JsonResponse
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
                'phoneNumber' => 'required|string',
                'reason' => 'nullable|string',
            ]);

            $success = $this->smsService->optOutUser($user->id, $validated['phoneNumber'], $validated['reason'] ?? null);

            if ($success) {
                // Update user preferences
                $user->update([
                    'sms_opt_in' => false,
                    'sms_notifications_enabled' => false,
                ]);

                return response()->json([
                    'success' => true,
                    'message' => 'Successfully opted out of SMS',
                ]);
            } else {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to opt out',
                ], 400);
            }
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to opt out',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get all SMS messages (admin only)
     * @route GET /api/v1/sms/messages
     */
    public function getAllMessages(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $campaignId = $request->query('campaignId');
            $status = $request->query('status');
            $limit = (int) $request->query('limit', 100);
            $offset = (int) $request->query('offset', 0);

            $query = DB::table('sms_messages as sm')
                ->leftJoin('sms_campaigns as sc', 'sm.campaign_id', '=', 'sc.id')
                ->leftJoin('users as u', 'sm.recipient_id', '=', 'u.id')
                ->select('sm.*', 'sc.name as campaign_name', 'u.name as recipient_name', 'u.email as recipient_email');

            if ($campaignId) {
                $query->where('sm.campaign_id', $campaignId);
            }

            if ($status) {
                $query->where('sm.status', $status);
            }

            $messages = $query->orderBy('sm.created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'messages' => $messages,
                    'total' => $messages->count(),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to get messages',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
