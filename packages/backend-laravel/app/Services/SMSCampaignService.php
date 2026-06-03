<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Services\SMSService;
use App\Services\WalletService;

/**
 * SMS Campaign Service
 * 
 * SMS campaign management
 * 
 * @package App\Services
 */
class SMSCampaignService
{
    protected $smsService;
    protected $walletService;
    protected $smsCostPerMessage;

    public function __construct(SMSService $smsService, WalletService $walletService)
    {
        $this->smsService = $smsService;
        $this->walletService = $walletService;
        $this->smsCostPerMessage = (float) config('services.sms.cost_per_message', env('SMS_COST_PER_MESSAGE', 4));
    }

    /**
     * Get recipients based on campaign filters
     */
    public function getRecipients(array $campaignData): array
    {
        $eventId = $campaignData['eventId'];
        $recipientType = $campaignData['recipientType'];
        $recipientFilters = $campaignData['recipientFilters'] ?? [];
        $recipients = [];

        try {
            if ($recipientType === 'all') {
                // Get all users who have any interaction with the event
                $users = DB::table('users as u')
                    ->leftJoin('ticket_purchases as tp', function ($join) use ($eventId) {
                        $join->on('u.id', '=', 'tp.user_id')
                            ->where('tp.event_id', '=', $eventId);
                    })
                    ->leftJoin('event_bookmarks as b', function ($join) use ($eventId) {
                        $join->on('u.id', '=', 'b.user_id')
                            ->where('b.event_id', '=', $eventId);
                    })
                    ->where(function ($query) {
                        $query->whereNotNull('tp.id')
                            ->orWhereNotNull('b.id');
                    })
                    ->whereNotNull('u.phone')
                    ->where('u.sms_opt_in', true)
                    ->where('u.sms_notifications_enabled', true)
                    ->select('u.id', 'u.phone', 'u.name')
                    ->distinct()
                    ->get();

                foreach ($users as $user) {
                    if ($user->phone) {
                        $formatted = $this->smsService->formatPhoneNumber($user->phone);
                        $isOptedOut = $this->smsService->checkOptOut($formatted);
                        if (!$isOptedOut) {
                            $recipients[] = [
                                'userId' => $user->id,
                                'phoneNumber' => $formatted,
                                'name' => $user->name,
                            ];
                        }
                    }
                }
            } elseif ($recipientType === 'purchased') {
                // Get users who purchased tickets
                $users = DB::table('users as u')
                    ->join('ticket_purchases as tp', 'u.id', '=', 'tp.user_id')
                    ->where('tp.event_id', $eventId)
                    ->where('tp.status', 'paid')
                    ->whereNotNull('u.phone')
                    ->where('u.sms_opt_in', true)
                    ->where('u.sms_notifications_enabled', true)
                    ->select('u.id', 'u.phone', 'u.name')
                    ->distinct()
                    ->get();

                foreach ($users as $user) {
                    if ($user->phone) {
                        $formatted = $this->smsService->formatPhoneNumber($user->phone);
                        $isOptedOut = $this->smsService->checkOptOut($formatted);
                        if (!$isOptedOut) {
                            $recipients[] = [
                                'userId' => $user->id,
                                'phoneNumber' => $formatted,
                                'name' => $user->name,
                            ];
                        }
                    }
                }
            } elseif ($recipientType === 'bookmarked') {
                // Get users who bookmarked the event
                $users = DB::table('users as u')
                    ->join('event_bookmarks as b', 'u.id', '=', 'b.user_id')
                    ->where('b.event_id', $eventId)
                    ->whereNotNull('u.phone')
                    ->where('u.sms_opt_in', true)
                    ->where('u.sms_notifications_enabled', true)
                    ->select('u.id', 'u.phone', 'u.name')
                    ->distinct()
                    ->get();

                foreach ($users as $user) {
                    if ($user->phone) {
                        $formatted = $this->smsService->formatPhoneNumber($user->phone);
                        $isOptedOut = $this->smsService->checkOptOut($formatted);
                        if (!$isOptedOut) {
                            $recipients[] = [
                                'userId' => $user->id,
                                'phoneNumber' => $formatted,
                                'name' => $user->name,
                            ];
                        }
                    }
                }
            } elseif ($recipientType === 'custom' && !empty($recipientFilters)) {
                // Custom filters
                $query = DB::table('users as u')
                    ->join('ticket_purchases as tp', 'u.id', '=', 'tp.user_id')
                    ->where('tp.event_id', $eventId)
                    ->where('tp.status', 'paid')
                    ->whereNotNull('u.phone')
                    ->where('u.sms_opt_in', true)
                    ->where('u.sms_notifications_enabled', true)
                    ->select('u.id', 'u.phone', 'u.name')
                    ->distinct();

                if (isset($recipientFilters['ticketType'])) {
                    $query->where('tp.ticket_id', $recipientFilters['ticketType']);
                }

                $users = $query->get();

                foreach ($users as $user) {
                    if ($user->phone) {
                        $formatted = $this->smsService->formatPhoneNumber($user->phone);
                        $isOptedOut = $this->smsService->checkOptOut($formatted);
                        if (!$isOptedOut) {
                            $recipients[] = [
                                'userId' => $user->id,
                                'phoneNumber' => $formatted,
                                'name' => $user->name,
                            ];
                        }
                    }
                }
            }

            return $recipients;
        } catch (\Exception $e) {
            Log::error('Error getting recipients: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Create SMS campaign
     */
    public function createCampaign(array $campaignData): string
    {
        $campaignId = \Illuminate\Support\Str::uuid()->toString();
        $recipients = $this->getRecipients($campaignData);

        DB::table('sms_campaigns')->insert([
            'id' => $campaignId,
            'event_id' => $campaignData['eventId'],
            'organizer_id' => $campaignData['organizerId'],
            'name' => $campaignData['name'],
            'message' => $campaignData['message'],
            'template_id' => $campaignData['templateId'] ?? null,
            'recipient_type' => $campaignData['recipientType'],
            'recipient_filters' => json_encode($campaignData['recipientFilters'] ?? []),
            'scheduled_at' => isset($campaignData['scheduledAt']) ? $campaignData['scheduledAt'] : null,
            'status' => isset($campaignData['scheduledAt']) ? 'scheduled' : 'draft',
            'total_recipients' => count($recipients),
            'created_at' => now(),
        ]);

        return $campaignId;
    }

    /**
     * Send campaign
     */
    public function sendCampaign(
        string $campaignId,
        ?string $organizerId = null,
        string $paymentMethod = 'gateway'
    ): array {
        try {
            // Get campaign
            $campaign = DB::table('sms_campaigns')->where('id', $campaignId)->first();

            if (!$campaign) {
                return ['success' => false, 'error' => 'Campaign not found'];
            }

            if (in_array($campaign->status, ['completed', 'sending'])) {
                return ['success' => false, 'error' => 'Campaign already sent or in progress'];
            }

            // Get recipients to calculate cost
            $recipients = $this->getRecipients([
                'eventId' => $campaign->event_id,
                'organizerId' => $campaign->organizer_id,
                'name' => $campaign->name,
                'message' => $campaign->message,
                'recipientType' => $campaign->recipient_type,
                'recipientFilters' => $campaign->recipient_filters ? json_decode($campaign->recipient_filters, true) : null,
            ]);

            if (empty($recipients)) {
                DB::table('sms_campaigns')
                    ->where('id', $campaignId)
                    ->update(['status' => 'failed', 'updated_at' => now()]);
                return ['success' => false, 'error' => 'No recipients found'];
            }

            // Calculate total cost
            $totalCost = count($recipients) * $this->smsCostPerMessage;

            // Handle wallet payment if selected
            if ($paymentMethod === 'wallet' && $organizerId) {
                $walletBalance = $this->walletService->getWalletBalance($organizerId);
                if ($walletBalance < $totalCost) {
                    return [
                        'success' => false,
                        'error' => "Insufficient wallet balance. Your balance is ₦" . number_format($walletBalance, 2) . ", but you need ₦" . number_format($totalCost, 2) . " for " . count($recipients) . " SMS",
                    ];
                }

                // Deduct from wallet first
                $deductResult = $this->walletService->deductFunds(
                    $organizerId,
                    $totalCost,
                    'sms_campaign',
                    "SMS Campaign: {$campaign->name} - " . count($recipients) . " messages",
                    $campaignId,
                    [
                        'campaignId' => $campaignId,
                        'eventId' => $campaign->event_id,
                        'recipientCount' => count($recipients),
                        'costPerMessage' => $this->smsCostPerMessage,
                    ]
                );

                if (!$deductResult['success']) {
                    return [
                        'success' => false,
                        'error' => $deductResult['error'] ?? 'Failed to deduct from wallet',
                    ];
                }
            }

            // Update status to sending
            DB::table('sms_campaigns')
                ->where('id', $campaignId)
                ->update(['status' => 'sending', 'updated_at' => now()]);

            // Send bulk SMS
            $result = $this->smsService->sendBulkSMS(
                array_map(function ($r) {
                    return [
                        'phoneNumber' => $r['phoneNumber'],
                        'userId' => $r['userId'],
                    ];
                }, $recipients),
                $campaign->message,
                $campaignId
            );

            // Update campaign status
            DB::table('sms_campaigns')
                ->where('id', $campaignId)
                ->update([
                    'status' => 'completed',
                    'sent_count' => $result['successCount'],
                    'failed_count' => $result['failureCount'],
                    'updated_at' => now(),
                ]);

            // If wallet payment and some messages failed, refund proportional amount
            if ($paymentMethod === 'wallet' && $organizerId && $result['failureCount'] > 0) {
                $refundAmount = $result['failureCount'] * $this->smsCostPerMessage;
                if ($refundAmount > 0) {
                    try {
                        $this->walletService->addFunds(
                            $organizerId,
                            $refundAmount,
                            "Refund for failed SMS: Campaign {$campaign->name}",
                            [
                                'campaignId' => $campaignId,
                                'refundReason' => 'failed_sms',
                                'failedCount' => $result['failureCount'],
                            ]
                        );
                    } catch (\Exception $refundError) {
                        Log::error('Error refunding wallet after failed SMS: ' . $refundError->getMessage());
                    }
                }
            }

            return [
                'success' => true,
                'data' => [
                    'sentCount' => $result['successCount'],
                    'failedCount' => $result['failureCount'],
                    'totalCost' => $paymentMethod === 'wallet' ? $totalCost : null,
                ],
            ];
        } catch (\Exception $e) {
            Log::error('Error sending campaign: ' . $e->getMessage());
            
            // Update campaign status to failed
            DB::table('sms_campaigns')
                ->where('id', $campaignId)
                ->update(['status' => 'failed', 'updated_at' => now()]);

            return ['success' => false, 'error' => $e->getMessage() ?? 'Failed to send campaign'];
        }
    }

    /**
     * Get campaign status
     */
    public function getCampaignStatus(string $campaignId): ?array
    {
        $campaign = DB::table('sms_campaigns')->where('id', $campaignId)->first();

        if (!$campaign) {
            return null;
        }

        // Get message statistics
        $stats = DB::table('sms_messages')
            ->where('campaign_id', $campaignId)
            ->selectRaw('
                COUNT(*) as total,
                SUM(CASE WHEN status = "sent" THEN 1 ELSE 0 END) as sent,
                SUM(CASE WHEN status = "delivered" THEN 1 ELSE 0 END) as delivered,
                SUM(CASE WHEN status = "failed" THEN 1 ELSE 0 END) as failed
            ')
            ->first();

        return [
            'id' => $campaign->id,
            'event_id' => $campaign->event_id,
            'organizer_id' => $campaign->organizer_id,
            'name' => $campaign->name,
            'message' => $campaign->message,
            'recipient_type' => $campaign->recipient_type,
            'recipient_filters' => $campaign->recipient_filters ? json_decode($campaign->recipient_filters, true) : null,
            'status' => $campaign->status,
            'total_recipients' => $campaign->total_recipients,
            'sent_count' => $campaign->sent_count,
            'failed_count' => $campaign->failed_count,
            'scheduled_at' => $campaign->scheduled_at,
            'created_at' => $campaign->created_at,
            'updated_at' => $campaign->updated_at,
            'statistics' => [
                'total' => (int) ($stats->total ?? 0),
                'sent' => (int) ($stats->sent ?? 0),
                'delivered' => (int) ($stats->delivered ?? 0),
                'failed' => (int) ($stats->failed ?? 0),
            ],
        ];
    }

    /**
     * Cancel campaign
     */
    public function cancelCampaign(string $campaignId): bool
    {
        try {
            DB::table('sms_campaigns')
                ->where('id', $campaignId)
                ->whereIn('status', ['draft', 'scheduled'])
                ->update(['status' => 'cancelled', 'updated_at' => now()]);
            return true;
        } catch (\Exception $e) {
            Log::error('Error cancelling campaign: ' . $e->getMessage());
            return false;
        }
    }
}
