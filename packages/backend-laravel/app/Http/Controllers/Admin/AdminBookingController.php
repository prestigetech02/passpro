<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TicketPurchase;
use App\Models\TicketScan;
use App\Models\User;
use App\Models\Event;
use App\Models\Ticket;
use App\Services\QRCodeService;
use App\Services\EmailService;
use App\Services\PDFService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class AdminBookingController extends Controller
{
    /**
     * Get all bookings with filters (Admin only)
     * 
     * @route GET /api/v1/admin/bookings
     */
    public function getAllBookings(Request $request): JsonResponse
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
            $eventId = $request->query('eventId');
            $userId = $request->query('userId');
            $search = $request->query('search');
            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');
            $limit = (int) ($request->query('limit') ?? 50);
            $offset = (int) ($request->query('offset') ?? 0);

            $query = TicketPurchase::with(['user', 'event', 'ticket', 'transaction'])
                ->select('ticket_purchases.*');

            // Status filter (transaction status takes precedence)
            if ($status) {
                if ($status === 'paid') {
                    $query->where(function($q) {
                        $q->whereHas('transaction', function($tq) {
                            $tq->where('status', 'success');
                        })->orWhere(function($q2) {
                            $q2->where('status', 'paid')
                               ->whereDoesntHave('transaction', function($tq) {
                                   $tq->where('status', 'failed');
                               });
                        });
                    });
                } elseif ($status === 'pending') {
                    $query->where('status', 'pending')
                          ->where(function($q) {
                              $q->whereDoesntHave('transaction')
                                ->orWhereHas('transaction', function($tq) {
                                    $tq->where('status', 'pending');
                                });
                          });
                } elseif ($status === 'cancelled') {
                    $query->where(function($q) {
                        $q->whereHas('transaction', function($tq) {
                            $tq->whereIn('status', ['failed', 'cancelled']);
                        })->orWhere('status', 'cancelled');
                    });
                } else {
                    $query->where('status', $status);
                }
            }

            if ($eventId) {
                $query->where('event_id', $eventId);
            }

            if ($userId) {
                $query->where('user_id', $userId);
            }

            if ($startDate) {
                $query->whereDate('created_at', '>=', $startDate);
            }

            if ($endDate) {
                $query->whereDate('created_at', '<=', $endDate);
            }

            if ($search) {
                $searchTerm = "%{$search}%";
                $query->where(function($q) use ($searchTerm) {
                    $q->whereHas('user', function($uq) use ($searchTerm) {
                        $uq->where('name', 'like', $searchTerm)
                           ->orWhere('email', 'like', $searchTerm);
                    })
                    ->orWhereHas('event', function($eq) use ($searchTerm) {
                        $eq->where('title', 'like', $searchTerm);
                    })
                    ->orWhereHas('ticket', function($tq) use ($searchTerm) {
                        $tq->where('type_name', 'like', $searchTerm);
                    })
                    ->orWhereHas('transaction', function($trq) use ($searchTerm) {
                        $trq->where('reference', 'like', $searchTerm);
                    });
                });
            }

            $total = $query->count();
            $bookings = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->offset($offset)
                ->get()
                ->map(function($booking) {
                    $data = $booking->toArray();
                    
                    // Add scan count
                    $data['scan_count'] = TicketScan::where('purchase_id', $booking->id)->count();
                    $lastScan = TicketScan::where('purchase_id', $booking->id)
                        ->orderBy('scanned_at', 'desc')
                        ->first();
                    $data['last_scan_at'] = $lastScan?->scanned_at;
                    
                    // Determine status from transaction
                    if ($booking->transaction && $booking->transaction->status === 'success') {
                        $data['status'] = 'paid';
                    } elseif ($booking->transaction && in_array($booking->transaction->status, ['failed', 'cancelled'])) {
                        $data['status'] = 'cancelled';
                    }
                    
                    return $data;
                });

            return response()->json([
                'success' => true,
                'data' => $bookings,
                'total' => $total,
                'limit' => $limit,
                'offset' => $offset,
            ]);
        } catch (\Exception $e) {
            Log::error('Get all bookings error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get bookings',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get booking statistics (Admin only)
     * 
     * @route GET /api/v1/admin/bookings/stats
     */
    public function getBookingStats(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $startDate = $request->query('startDate');
            $endDate = $request->query('endDate');

            $query = TicketPurchase::query();
            if ($startDate && $endDate) {
                $query->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            }

            // Total bookings
            $totalBookings = $query->count();

            // Bookings by status
            $bookingsByStatus = TicketPurchase::selectRaw('
                status,
                COUNT(*) as count,
                SUM(total_amount) as total_revenue
            ')
            ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                $q->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('status')
            ->get();

            // Total revenue (paid bookings only)
            $totalRevenue = TicketPurchase::where('status', 'paid')
                ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                    $q->whereBetween(DB::raw('DATE(created_at)'), [$startDate, $endDate]);
                })
                ->selectRaw('
                    COALESCE(SUM(total_amount), 0) as total,
                    COUNT(*) as count
                ')
                ->first();

            // Top events
            $topEvents = TicketPurchase::selectRaw('
                e.id,
                e.title,
                COUNT(tp.id) as booking_count,
                SUM(tp.total_amount) as total_revenue,
                SUM(tp.quantity) as total_tickets
            ')
            ->from('ticket_purchases as tp')
            ->leftJoin('events as e', 'tp.event_id', '=', 'e.id')
            ->where('tp.status', 'paid')
            ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                $q->whereBetween(DB::raw('DATE(tp.created_at)'), [$startDate, $endDate]);
            })
            ->groupBy('e.id', 'e.title')
            ->orderBy('booking_count', 'desc')
            ->limit(10)
            ->get();

            // Recent bookings (last 7 days)
            $recentBookings = TicketPurchase::selectRaw('
                DATE(created_at) as date,
                COUNT(*) as count,
                SUM(CASE WHEN status = "paid" THEN total_amount ELSE 0 END) as revenue
            ')
            ->where('created_at', '>=', now()->subDays(7))
            ->groupBy(DB::raw('DATE(created_at)'))
            ->orderBy('date', 'desc')
            ->get();

            // QR code verification stats
            $verificationStats = TicketPurchase::selectRaw('
                COUNT(DISTINCT tp.id) as total_purchases,
                COUNT(DISTINCT ts.purchase_id) as verified_purchases,
                COUNT(ts.id) as total_scans
            ')
            ->from('ticket_purchases as tp')
            ->leftJoin('ticket_scans as ts', 'tp.id', '=', 'ts.purchase_id')
            ->where('tp.status', 'paid')
            ->when($startDate && $endDate, function($q) use ($startDate, $endDate) {
                $q->whereBetween(DB::raw('DATE(tp.created_at)'), [$startDate, $endDate]);
            })
            ->first();

            return response()->json([
                'success' => true,
                'data' => [
                    'totalBookings' => $totalBookings,
                    'bookingsByStatus' => $bookingsByStatus,
                    'totalRevenue' => $totalRevenue,
                    'topEvents' => $topEvents,
                    'recentBookings' => $recentBookings,
                    'verificationStats' => $verificationStats,
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Get booking stats error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get booking statistics',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get booking by ID (Admin only)
     * 
     * @route GET /api/v1/admin/bookings/{id}
     */
    public function getBookingById(Request $request, string $id): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user || $user->role !== 'admin') {
                return response()->json([
                    'success' => false,
                    'message' => 'Admin access required',
                ], 403);
            }

            $booking = TicketPurchase::with(['user', 'event', 'ticket', 'transaction'])->find($id);

            if (!$booking) {
                return response()->json([
                    'success' => false,
                    'message' => 'Booking not found',
                ], 404);
            }

            // Get scan history
            $scans = TicketScan::with('scanner')
                ->where('purchase_id', $id)
                ->orderBy('scanned_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'data' => array_merge($booking->toArray(), [
                    'scans' => $scans,
                ]),
            ]);
        } catch (\Exception $e) {
            Log::error('Get booking by ID error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get booking',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Resend ticket to user (Admin only)
     * 
     * @route POST /api/v1/admin/bookings/{id}/resend
     */
    public function resendTicket(Request $request, string $id): JsonResponse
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
                'recipientEmail' => 'sometimes|email',
                'recipientName' => 'sometimes|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $purchase = TicketPurchase::with(['event', 'ticket', 'user'])->find($id);
            
            if (!$purchase) {
                return response()->json([
                    'success' => false,
                    'message' => 'Booking not found',
                ], 404);
            }

            $recipientEmail = $request->input('recipientEmail') ?? $purchase->user->email;
            $recipientName = $request->input('recipientName') ?? $purchase->user->name;

            if (!$recipientEmail || !$recipientName) {
                return response()->json([
                    'success' => false,
                    'message' => 'Recipient email and name are required',
                ], 400);
            }

            // Generate QR code if not exists
            $qrCodeService = app(QRCodeService::class);
            if (!$purchase->qr_code) {
                $qrResult = $qrCodeService->generateTicketQRCode([
                    'ticketId' => $purchase->ticket_id,
                    'purchaseId' => $purchase->id,
                    'eventId' => $purchase->event_id,
                    'userId' => $purchase->user_id,
                ]);
                $purchase->qr_code = $qrResult['qrCodeDataUrl'];
                $purchase->save();
            }

            // Generate PDF
            $pdfService = app(PDFService::class);
            $pdfBuffer = $pdfService->generateTicketPdf([
                'event' => $purchase->event,
                'ticket' => $purchase->ticket,
                'purchase' => $purchase,
                'ticketHolderName' => $recipientName,
                'ticketHolderEmail' => $recipientEmail,
                'qrCodeDataUrl' => $purchase->qr_code,
            ]);

            // Send email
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
                'message' => 'Ticket resent successfully',
            ]);
        } catch (\Exception $e) {
            Log::error('Resend ticket error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to resend ticket',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
