<?php

namespace App\Http\Controllers;

use App\Models\SupportTicket;
use App\Models\SupportTicketReply;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class SupportTicketController extends Controller
{
    /**
     * Get all support tickets (Admin only)
     * 
     * @route GET /api/v1/support-tickets
     */
    public function getAllSupportTickets(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $status = $request->query('status');
            $priority = $request->query('priority');
            $assignedTo = $request->query('assigned_to');
            $search = $request->query('search');
            $limit = (int) ($request->query('limit') ?? 10);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = SupportTicket::select([
                    'support_tickets.*',
                    'u.name as user_name',
                    'u.email as user_email',
                    'u.avatar as user_avatar',
                    'a.name as assigned_to_name',
                    'a.email as assigned_to_email',
                    DB::raw('COUNT(DISTINCT str.id) as reply_count')
                ])
                ->leftJoin('users as u', 'support_tickets.user_id', '=', 'u.id')
                ->leftJoin('users as a', 'support_tickets.assigned_to', '=', 'a.id')
                ->leftJoin('support_ticket_replies as str', 'support_tickets.id', '=', 'str.ticket_id');

            if ($status) {
                $query->where('support_tickets.status', $status);
            }

            if ($priority) {
                $query->where('support_tickets.priority', $priority);
            }

            if ($assignedTo) {
                $query->where('support_tickets.assigned_to', $assignedTo);
            }

            if ($search) {
                $query->where(function ($q) use ($search) {
                    $q->where('support_tickets.subject', 'like', "%{$search}%")
                      ->orWhere('support_tickets.message', 'like', "%{$search}%")
                      ->orWhere('u.name', 'like', "%{$search}%")
                      ->orWhere('u.email', 'like', "%{$search}%");
                });
            }

            $total = $query->count();

            $tickets = $query->groupBy('support_tickets.id', 'support_tickets.user_id', 
                    'support_tickets.subject', 'support_tickets.message', 'support_tickets.status', 
                    'support_tickets.priority', 'support_tickets.assigned_to', 'support_tickets.created_at', 
                    'support_tickets.updated_at', 'u.name', 'u.email', 'u.avatar', 'a.name', 'a.email')
                ->orderBy('support_tickets.created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get();

            return response()->json([
                'success' => true,
                'data' => $tickets,
                'total' => $total,
                'count' => $tickets->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get all support tickets error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get support tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get support ticket by ID
     * 
     * @route GET /api/v1/support-tickets/{id}
     */
    public function getSupportTicket(Request $request, string $id): JsonResponse
    {
        try {
            $ticket = SupportTicket::select([
                    'support_tickets.*',
                    'u.name as user_name',
                    'u.email as user_email',
                    'u.avatar as user_avatar',
                    'a.name as assigned_to_name',
                    'a.email as assigned_to_email'
                ])
                ->leftJoin('users as u', 'support_tickets.user_id', '=', 'u.id')
                ->leftJoin('users as a', 'support_tickets.assigned_to', '=', 'a.id')
                ->where('support_tickets.id', $id)
                ->first();

            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Support ticket not found',
                ], 404);
            }

            // Get replies with user details
            $replies = SupportTicketReply::where('ticket_id', $id)
                ->with('user:id,name,email,avatar,role')
                ->orderBy('created_at', 'asc')
                ->get()
                ->map(function ($reply) {
                    return [
                        ...$reply->toArray(),
                        'user_name' => $reply->user->name ?? '',
                        'user_email' => $reply->user->email ?? '',
                        'user_avatar' => $reply->user->avatar ?? null,
                        'user_role' => $reply->user->role ?? '',
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    ...$ticket->toArray(),
                    'replies' => $replies,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get support ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get support ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Update support ticket (Admin only)
     * 
     * @route PUT /api/v1/support-tickets/{id}
     */
    public function updateSupportTicket(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $validator = Validator::make($request->all(), [
                'status' => 'sometimes|in:open,in_progress,resolved,closed',
                'priority' => 'sometimes|in:low,medium,high,urgent',
                'assigned_to' => 'sometimes|nullable|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $ticket = SupportTicket::find($id);
            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Support ticket not found',
                ], 404);
            }

            $updateData = [];
            if ($request->has('status')) {
                $updateData['status'] = $request->input('status');
            }
            if ($request->has('priority')) {
                $updateData['priority'] = $request->input('priority');
            }
            if ($request->has('assigned_to')) {
                $updateData['assigned_to'] = $request->input('assigned_to');
            }

            $ticket->update($updateData);
            $ticket->refresh();

            return response()->json([
                'success' => true,
                'data' => $ticket,
                'message' => 'Support ticket updated successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Update support ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to update support ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Add reply to support ticket
     * 
     * @route POST /api/v1/support-tickets/{id}/replies
     */
    public function addSupportTicketReply(Request $request, string $id): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'message' => 'required|string|min:1',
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

            $ticket = SupportTicket::find($id);
            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Support ticket not found',
                ], 404);
            }

            $isAdminReply = $user->role === 'admin';

            // If admin is replying, update ticket status to in_progress if it's open
            if ($isAdminReply && $ticket->status === 'open') {
                $ticket->update(['status' => 'in_progress']);
            }

            $reply = SupportTicketReply::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'ticket_id' => $id,
                'user_id' => $user->id,
                'message' => $request->input('message'),
                'is_admin_reply' => $isAdminReply,
            ]);

            // Send notification to ticket owner if admin is replying
            if ($isAdminReply && $ticket->user_id !== $user->id) {
                try {
                    $notificationService = app(\App\Services\NotificationService::class);
                    $notificationService->sendUserNotification(
                        $ticket->user_id,
                        'support_ticket_reply',
                        'New Reply on Your Support Ticket',
                        "Admin replied to your ticket: \"{$ticket->subject}\"",
                        [
                            'ticketId' => $id,
                            'replyId' => $reply->id,
                            'type' => 'support_ticket_reply',
                        ]
                    );
                } catch (\Exception $e) {
                    Log::error('Error sending support ticket notification: ' . $e->getMessage());
                    // Don't fail the reply if notification fails
                }
            }
            // This would require NotificationService implementation

            return response()->json([
                'success' => true,
                'data' => $reply,
                'message' => 'Reply added successfully',
            ], 201);
        } catch (\Exception $e) {
            Log::error('Add support ticket reply error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to add reply',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Delete support ticket (Admin only)
     * 
     * @route DELETE /api/v1/support-tickets/{id}
     */
    public function deleteSupportTicket(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $ticket = SupportTicket::find($id);
            if (!$ticket) {
                return response()->json([
                    'success' => false,
                    'message' => 'Support ticket not found',
                ], 404);
            }

            $ticket->delete();

            return response()->json([
                'success' => true,
                'message' => 'Support ticket deleted successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Delete support ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete support ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Create support ticket (User)
     * 
     * @route POST /api/v1/support-tickets
     */
    public function createSupportTicket(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'subject' => 'required|string|min:1',
                'message' => 'required|string|min:1',
                'priority' => 'sometimes|in:low,medium,high,urgent',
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

            $ticket = SupportTicket::create([
                'id' => \Illuminate\Support\Str::uuid()->toString(),
                'user_id' => $user->id,
                'subject' => $request->input('subject'),
                'message' => $request->input('message'),
                'priority' => $request->input('priority', 'medium'),
                'status' => 'open',
            ]);

            return response()->json([
                'success' => true,
                'data' => $ticket,
                'message' => 'Support ticket created successfully',
            ], 201);
        } catch (\Exception $e) {
            Log::error('Create support ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to create support ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get user's support tickets
     * 
     * @route GET /api/v1/support-tickets/my-tickets
     */
    public function getUserSupportTickets(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $tickets = SupportTicket::findByUserId($user->id);

            // Get reply count for each ticket
            $ticketsWithReplyCount = $tickets->map(function ($ticket) {
                $replyCount = SupportTicketReply::where('ticket_id', $ticket->id)->count();
                return [
                    ...$ticket->toArray(),
                    'reply_count' => $replyCount,
                ];
            });

            return response()->json([
                'success' => true,
                'data' => $ticketsWithReplyCount,
                'count' => $ticketsWithReplyCount->count(),
            ]);
        } catch (\Exception $e) {
            Log::error('Get user support tickets error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get support tickets',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
