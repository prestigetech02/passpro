<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

// Health check endpoint
Route::get('/health', function () {
    return response()->json([
        'status' => 'ok',
        'timestamp' => now()->toISOString(),
    ]);
});

// API Version 1 Routes
Route::prefix('v1')->group(function () {
    
    // ============================================
    // Authentication Routes
    // ============================================
    Route::prefix('auth')->group(function () {
        Route::post('/register', [\App\Http\Controllers\AuthController::class, 'register']);
        Route::post('/login', [\App\Http\Controllers\AuthController::class, 'login']);
        Route::post('/refresh', [\App\Http\Controllers\AuthController::class, 'refreshToken']);
        Route::post('/forgot-password', [\App\Http\Controllers\AuthController::class, 'forgotPassword']);
        Route::post('/reset-password', [\App\Http\Controllers\AuthController::class, 'resetPassword']);
        Route::post('/verify-otp', [\App\Http\Controllers\AuthController::class, 'verifyOtp']);
        Route::post('/resend-otp', [\App\Http\Controllers\AuthController::class, 'resendOtp']);
        
        // Protected routes
        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [\App\Http\Controllers\AuthController::class, 'me']);
            Route::post('/logout', [\App\Http\Controllers\AuthController::class, 'logout']);
        });
    });

    // ============================================
    // Events Routes
    // ============================================
    Route::prefix('events')->group(function () {
        Route::get('/', [\App\Http\Controllers\EventController::class, 'getEvents']);
        Route::get('/nearby', [\App\Http\Controllers\EventController::class, 'getEventsNearby']);
        Route::get('/popular', [\App\Http\Controllers\EventController::class, 'getPopularEvents']);
        Route::get('/search', [\App\Http\Controllers\EventController::class, 'searchEvents']);
        Route::get('/my-events', [\App\Http\Controllers\EventController::class, 'getMyEvents'])->middleware('auth:sanctum');
        Route::get('/{id}', [\App\Http\Controllers\EventController::class, 'getEvent']);
        Route::post('/', [\App\Http\Controllers\EventController::class, 'createEvent'])->middleware('auth:sanctum');
        Route::put('/{id}', [\App\Http\Controllers\EventController::class, 'updateEvent'])->middleware('auth:sanctum');
        Route::delete('/{id}', [\App\Http\Controllers\EventController::class, 'deleteEvent'])->middleware('auth:sanctum');
    });

    // ============================================
    // Tickets Routes
    // ============================================
    Route::prefix('tickets')->group(function () {
        Route::get('/', [\App\Http\Controllers\TicketController::class, 'getAllTickets'])->middleware('auth:sanctum');
        Route::get('/event/{eventId}', [\App\Http\Controllers\TicketController::class, 'getEventTickets']);
        Route::get('/{id}', [\App\Http\Controllers\TicketController::class, 'getTicket']);
        Route::post('/', [\App\Http\Controllers\TicketController::class, 'createTicket'])->middleware('auth:sanctum');
        Route::put('/{id}', [\App\Http\Controllers\TicketController::class, 'updateTicket'])->middleware('auth:sanctum');
        Route::delete('/{id}', [\App\Http\Controllers\TicketController::class, 'deleteTicket'])->middleware('auth:sanctum');
        Route::post('/verify', [\App\Http\Controllers\TicketVerificationController::class, 'verifyTicket'])->middleware('auth:sanctum');
    });

    // ============================================
    // Categories Routes
    // ============================================
    Route::prefix('categories')->group(function () {
        Route::get('/', [\App\Http\Controllers\CategoryController::class, 'getCategories']);
        Route::get('/{id}', [\App\Http\Controllers\CategoryController::class, 'getCategory']);
        Route::post('/', [\App\Http\Controllers\CategoryController::class, 'createCategory'])->middleware('auth:sanctum');
        Route::put('/{id}', [\App\Http\Controllers\CategoryController::class, 'updateCategory'])->middleware('auth:sanctum');
        Route::delete('/{id}', [\App\Http\Controllers\CategoryController::class, 'deleteCategory'])->middleware('auth:sanctum');
    });

    // ============================================
    // Payments Routes
    // ============================================
    Route::prefix('payments')->group(function () {
        Route::post('/initialize', [\App\Http\Controllers\PaymentController::class, 'initializePayment']);
        Route::get('/transaction/{reference}', [\App\Http\Controllers\PaymentController::class, 'getTransactionStatus']);
        Route::get('/verify/{reference}', [\App\Http\Controllers\PaymentController::class, 'verifyPayment']);
        Route::post('/webhook/paystack', [\App\Http\Controllers\PaymentController::class, 'paystackWebhookHandler']);
        Route::post('/webhook/flutterwave', [\App\Http\Controllers\PaymentController::class, 'flutterwaveWebhookHandler']);
    });

    // ============================================
    // Profile Routes
    // ============================================
    Route::prefix('profile')->middleware('auth:sanctum')->group(function () {
        Route::get('/', [\App\Http\Controllers\ProfileController::class, 'getProfile']);
        Route::put('/', [\App\Http\Controllers\ProfileController::class, 'updateProfile']);
        Route::put('/avatar', [\App\Http\Controllers\ProfileController::class, 'updateAvatar']);
        Route::put('/change-password', [\App\Http\Controllers\ProfileController::class, 'changePassword']);
        Route::get('/transactions', [\App\Http\Controllers\ProfileController::class, 'getTransactions']);
        Route::get('/tickets', [\App\Http\Controllers\ProfileController::class, 'getTickets']);
        Route::get('/events', [\App\Http\Controllers\ProfileController::class, 'getEventHistory']);
        Route::get('/location', [\App\Http\Controllers\LocationController::class, 'getLocation']);
        Route::post('/location', [\App\Http\Controllers\LocationController::class, 'updateLocation']);
        Route::put('/location/sharing', [\App\Http\Controllers\LocationController::class, 'toggleLocationSharing']);
    });

    // ============================================
    // Dashboard Routes
    // ============================================
    Route::prefix('dashboard')->middleware('auth:sanctum')->group(function () {
        Route::get('/stats', [\App\Http\Controllers\DashboardController::class, 'getDashboardStats']);
        Route::get('/realtime', [\App\Http\Controllers\DashboardController::class, 'subscribeToRealtimeUpdates']);
    });

    // ============================================
    // Users Routes
    // ============================================
    Route::prefix('users')->middleware('auth:sanctum')->group(function () {
        Route::get('/', [\App\Http\Controllers\UserController::class, 'getUsers']);
        Route::get('/{id}', [\App\Http\Controllers\UserController::class, 'getUser']);
        Route::put('/{id}/disable', [\App\Http\Controllers\UserController::class, 'disableUser']);
        Route::put('/{id}/enable', [\App\Http\Controllers\UserController::class, 'enableUser']);
        Route::delete('/{id}', [\App\Http\Controllers\UserController::class, 'deleteUser']);
    });

    // ============================================
    // Organizers Routes
    // ============================================
    Route::prefix('organizers')->group(function () {
        Route::get('/top', [\App\Http\Controllers\OrganizerController::class, 'getTopOrganizers']);
        Route::get('/{id}', [\App\Http\Controllers\OrganizerController::class, 'getOrganizerById']);
    });

    // ============================================
    // Bookings Routes
    // ============================================
    Route::prefix('bookings')->group(function () {
        Route::post('/', [\App\Http\Controllers\BookingController::class, 'bookTickets']);
        Route::post('/confirm', [\App\Http\Controllers\BookingController::class, 'confirmBooking']);
        Route::get('/', [\App\Http\Controllers\BookingController::class, 'getMyBookings'])->middleware('auth:sanctum');
        Route::get('/{id}', [\App\Http\Controllers\BookingController::class, 'getBooking'])->middleware('auth:sanctum');
        Route::post('/{id}/share', [\App\Http\Controllers\BookingController::class, 'shareTicket'])->middleware('auth:sanctum');
        Route::get('/{id}/download', [\App\Http\Controllers\BookingController::class, 'downloadTicketPDF']);
    });

    // ============================================
    // Notifications Routes
    // ============================================
    Route::prefix('notifications')->middleware('auth:sanctum')->group(function () {
        Route::get('/', [\App\Http\Controllers\NotificationController::class, 'getNotifications']);
        Route::get('/unread-count', [\App\Http\Controllers\NotificationController::class, 'getUnreadCount']);
        Route::put('/read-all', [\App\Http\Controllers\NotificationController::class, 'markAllAsRead']);
        Route::put('/{id}/read', [\App\Http\Controllers\NotificationController::class, 'markAsRead']);
        Route::delete('/{id}', [\App\Http\Controllers\NotificationController::class, 'deleteNotification']);
    });

    // ============================================
    // Bookmarks Routes
    // ============================================
    Route::prefix('bookmarks')->middleware('auth:sanctum')->group(function () {
        Route::get('/', [\App\Http\Controllers\BookmarkController::class, 'getBookmarks']);
        Route::post('/', [\App\Http\Controllers\BookmarkController::class, 'addBookmark']);
        Route::get('/check/{eventId}', [\App\Http\Controllers\BookmarkController::class, 'checkBookmark']);
        Route::delete('/{eventId}', [\App\Http\Controllers\BookmarkController::class, 'removeBookmark']);
    });

    // ============================================
    // Communities Routes
    // ============================================
    Route::prefix('communities')->group(function () {
        Route::get('/', [\App\Http\Controllers\CommunityController::class, 'getAllCommunities'])->middleware('auth:sanctum');
        Route::get('/my-communities', [\App\Http\Controllers\CommunityController::class, 'getUserCommunities'])->middleware('auth:sanctum');
        Route::get('/event/{eventId}/member-count', [\App\Http\Controllers\CommunityController::class, 'getMemberCount']);
        Route::get('/event/{eventId}/membership', [\App\Http\Controllers\CommunityController::class, 'checkMembership'])->middleware('auth:sanctum');
        Route::post('/event/{eventId}/join', [\App\Http\Controllers\CommunityController::class, 'joinCommunity'])->middleware('auth:sanctum');
        Route::post('/event/{eventId}/leave', [\App\Http\Controllers\CommunityController::class, 'leaveCommunity'])->middleware('auth:sanctum');
        Route::get('/chat-room/{chatRoomId}/members', [\App\Http\Controllers\CommunityController::class, 'getChatRoomMembers'])->middleware('auth:sanctum');
    });

    // ============================================
    // Messages Routes
    // ============================================
    Route::prefix('messages')->middleware('auth:sanctum')->group(function () {
        Route::get('/chat-room/{chatRoomId}', [\App\Http\Controllers\MessageController::class, 'getMessages']);
        Route::post('/chat-room/{chatRoomId}', [\App\Http\Controllers\MessageController::class, 'createMessage']);
        Route::get('/event/{eventId}/chat-room', [\App\Http\Controllers\MessageController::class, 'getChatRoomByEventId']);
    });

    // ============================================
    // Follows Routes
    // ============================================
    Route::prefix('follows')->middleware('auth:sanctum')->group(function () {
        Route::get('/followers', [\App\Http\Controllers\FollowController::class, 'getFollowers']);
        Route::get('/following', [\App\Http\Controllers\FollowController::class, 'getFollowing']);
        Route::get('/check/{followingId}', [\App\Http\Controllers\FollowController::class, 'checkFollow']);
        Route::post('/', [\App\Http\Controllers\FollowController::class, 'follow']);
        Route::delete('/{followingId}', [\App\Http\Controllers\FollowController::class, 'unfollow']);
    });

    // ============================================
    // Contacts Routes
    // ============================================
    Route::prefix('contacts')->middleware('auth:sanctum')->group(function () {
        Route::post('/sync', [\App\Http\Controllers\ContactController::class, 'syncContacts']);
        Route::get('/matches', [\App\Http\Controllers\ContactController::class, 'getMatchedContacts']);
        Route::get('/', [\App\Http\Controllers\ContactController::class, 'getContacts']);
        Route::delete('/', [\App\Http\Controllers\ContactController::class, 'deleteContacts']);
        Route::put('/sync/toggle', [\App\Http\Controllers\ContactController::class, 'toggleContactsSync']);
    });

    // ============================================
    // Points Routes
    // ============================================
    Route::prefix('points')->middleware('auth:sanctum')->group(function () {
        Route::get('/', [\App\Http\Controllers\PointsController::class, 'getPointsBalance']);
        Route::get('/history', [\App\Http\Controllers\PointsController::class, 'getPointsHistory']);
        Route::get('/expiring', [\App\Http\Controllers\PointsController::class, 'getExpiringPoints']);
        Route::post('/spend', [\App\Http\Controllers\PointsController::class, 'spendPoints']);
        Route::post('/award-booking-success', [\App\Http\Controllers\PointsController::class, 'awardBookingSuccessPoints']);
        
        // Points Redemption Routes
        Route::post('/calculate-discount', [\App\Http\Controllers\PointsRedemptionController::class, 'calculateDiscount']);
        Route::get('/discounts', [\App\Http\Controllers\PointsRedemptionController::class, 'getAvailableDiscounts']);
        Route::get('/exclusive-access/{eventId}', [\App\Http\Controllers\PointsRedemptionController::class, 'checkExclusiveAccess']);
    });

    // ============================================
    // Promotion Plans Routes
    // ============================================
    Route::prefix('promotion-plans')->group(function () {
        Route::get('/', [\App\Http\Controllers\PromotionPlanController::class, 'getPromotionPlans']);
        Route::get('/{id}', [\App\Http\Controllers\PromotionPlanController::class, 'getPromotionPlanById']);
        Route::post('/activate', [\App\Http\Controllers\PromotionPlanController::class, 'activatePromotionPlan'])->middleware('auth:sanctum');
        
        // Admin only
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/', [\App\Http\Controllers\PromotionPlanController::class, 'createPromotionPlan']);
            Route::put('/{id}', [\App\Http\Controllers\PromotionPlanController::class, 'updatePromotionPlan']);
            Route::delete('/{id}', [\App\Http\Controllers\PromotionPlanController::class, 'deletePromotionPlan']);
        });
    });

    // ============================================
    // Subscription Plans Routes
    // ============================================
    Route::prefix('subscription-plans')->group(function () {
        Route::get('/', [\App\Http\Controllers\SubscriptionPlanController::class, 'getSubscriptionPlans']);
        Route::get('/default', [\App\Http\Controllers\SubscriptionPlanController::class, 'getDefaultSubscriptionPlan']);
        Route::get('/{id}', [\App\Http\Controllers\SubscriptionPlanController::class, 'getSubscriptionPlanById']);
        
        // Admin only
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/', [\App\Http\Controllers\SubscriptionPlanController::class, 'createSubscriptionPlan']);
            Route::put('/{id}', [\App\Http\Controllers\SubscriptionPlanController::class, 'updateSubscriptionPlan']);
            Route::delete('/{id}', [\App\Http\Controllers\SubscriptionPlanController::class, 'deleteSubscriptionPlan']);
        });
    });

    // ============================================
    // Analytics Routes
    // ============================================
    Route::prefix('analytics')->middleware('auth:sanctum')->group(function () {
        Route::get('/events/{eventId}', [\App\Http\Controllers\AnalyticsController::class, 'getEventAnalyticsData']);
        Route::get('/events/{eventId}/realtime', [\App\Http\Controllers\AnalyticsController::class, 'getEventRealTimeStats']);
        Route::get('/events/{eventId}/traffic-sources', [\App\Http\Controllers\AnalyticsController::class, 'getEventTrafficSources']);
        Route::get('/events/{eventId}/trends', [\App\Http\Controllers\AnalyticsController::class, 'getEventTrendsData']);
        Route::get('/events/{eventId}/export', [\App\Http\Controllers\AnalyticsController::class, 'exportEventAnalytics']);
    });

    // ============================================
    // SMS Routes
    // ============================================
    Route::prefix('sms')->group(function () {
        Route::post('/validate-phone', [\App\Http\Controllers\SMSController::class, 'validatePhone'])->middleware('auth:sanctum');
        Route::post('/send', [\App\Http\Controllers\SMSController::class, 'sendSingleSMS'])->middleware('auth:sanctum');
        Route::get('/delivery-status/{messageId}', [\App\Http\Controllers\SMSController::class, 'getSMSDeliveryStatus'])->middleware('auth:sanctum');
        Route::post('/opt-out', [\App\Http\Controllers\SMSController::class, 'optOut'])->middleware('auth:sanctum');
        
        // Campaign routes
        Route::prefix('campaigns')->middleware('auth:sanctum')->group(function () {
            Route::get('/', [\App\Http\Controllers\SMSController::class, 'getCampaigns']);
            Route::get('/{id}', [\App\Http\Controllers\SMSController::class, 'getCampaignDetails']);
            Route::post('/', [\App\Http\Controllers\SMSController::class, 'createSmsCampaign']);
            Route::post('/{id}/send', [\App\Http\Controllers\SMSController::class, 'sendSmsCampaign']);
            Route::delete('/{id}', [\App\Http\Controllers\SMSController::class, 'cancelSmsCampaign']);
        });
        
        // Admin only - Get all messages
        Route::get('/messages', [\App\Http\Controllers\SMSController::class, 'getAllMessages'])->middleware('auth:sanctum');
    });

    // ============================================
    // Airtime & Data Routes
    // ============================================
    Route::prefix('airtime-data')->group(function () {
        Route::get('/networks', [\App\Http\Controllers\AirtimeDataController::class, 'getNetworks']);
        Route::get('/data-plans/{network}', [\App\Http\Controllers\AirtimeDataController::class, 'getNetworkDataPlans']);
        Route::get('/transaction/{transactionId}', [\App\Http\Controllers\AirtimeDataController::class, 'getAirtimeDataTransactionStatus'])->middleware('auth:sanctum');
        Route::get('/transactions', [\App\Http\Controllers\AirtimeDataController::class, 'getMyTransactions'])->middleware('auth:sanctum');
        Route::post('/airtime', [\App\Http\Controllers\AirtimeDataController::class, 'rechargeAirtime'])->middleware('auth:sanctum');
        Route::post('/data', [\App\Http\Controllers\AirtimeDataController::class, 'purchaseInternetData'])->middleware('auth:sanctum');
    });

    // ============================================
    // Support Tickets Routes
    // ============================================
    Route::prefix('support-tickets')->group(function () {
        Route::get('/', [\App\Http\Controllers\SupportTicketController::class, 'getAllSupportTickets'])->middleware('auth:sanctum');
        Route::post('/', [\App\Http\Controllers\SupportTicketController::class, 'createSupportTicket'])->middleware('auth:sanctum');
        Route::get('/my-tickets', [\App\Http\Controllers\SupportTicketController::class, 'getUserSupportTickets'])->middleware('auth:sanctum');
        Route::get('/{id}', [\App\Http\Controllers\SupportTicketController::class, 'getSupportTicket'])->middleware('auth:sanctum');
        Route::put('/{id}', [\App\Http\Controllers\SupportTicketController::class, 'updateSupportTicket'])->middleware('auth:sanctum');
        Route::delete('/{id}', [\App\Http\Controllers\SupportTicketController::class, 'deleteSupportTicket'])->middleware('auth:sanctum');
        Route::post('/{id}/replies', [\App\Http\Controllers\SupportTicketController::class, 'addSupportTicketReply'])->middleware('auth:sanctum');
    });

    // ============================================
    // Wallet Routes
    // ============================================
    Route::prefix('wallet')->middleware('auth:sanctum')->group(function () {
        Route::get('/balance', [\App\Http\Controllers\WalletController::class, 'getBalance']);
        Route::get('/transactions', [\App\Http\Controllers\WalletController::class, 'getTransactions']);
        Route::post('/deposit', [\App\Http\Controllers\WalletController::class, 'deposit']);
        Route::post('/verify-deposit', [\App\Http\Controllers\WalletController::class, 'verifyDeposit']);
        Route::get('/settings', [\App\Http\Controllers\WalletController::class, 'getSettings']);
        Route::post('/convert-points', [\App\Http\Controllers\WalletController::class, 'convertPoints']);
        
        // Withdrawal Routes
        Route::prefix('withdrawals')->group(function () {
            Route::get('/', [\App\Http\Controllers\WithdrawalController::class, 'getUserWithdrawals']);
            Route::get('/{id}', [\App\Http\Controllers\WithdrawalController::class, 'getWithdrawalById']);
            Route::post('/', [\App\Http\Controllers\WithdrawalController::class, 'createWithdrawalRequest']);
            Route::post('/{id}/cancel', [\App\Http\Controllers\WithdrawalController::class, 'cancelWithdrawal']);
        });
        
        // Admin Withdrawal Routes
        Route::prefix('admin/withdrawals')->group(function () {
            Route::get('/', [\App\Http\Controllers\WithdrawalController::class, 'getAllWithdrawals']);
            Route::put('/{id}/status', [\App\Http\Controllers\WithdrawalController::class, 'updateWithdrawalStatus']);
        });
    });

    // ============================================
    // Settings Routes
    // ============================================
    Route::prefix('settings')->group(function () {
        Route::get('/', [\App\Http\Controllers\SettingsController::class, 'getPublicSettings']);
    });

    // ============================================
    // Verifier Routes
    // ============================================
    Route::prefix('verifier')->group(function () {
        Route::post('/login', [\App\Http\Controllers\VerifierController::class, 'verifierLogin']);
        Route::get('/dashboard', [\App\Http\Controllers\VerifierController::class, 'getVerifierDashboard'])->middleware('auth:sanctum');
    });

    // ============================================
    // Platform Fees Routes
    // ============================================
    Route::prefix('platform-fees')->group(function () {
        Route::get('/', [\App\Http\Controllers\PlatformFeeController::class, 'getAllPlatformFees']);
        Route::get('/country/{countryCode}', [\App\Http\Controllers\PlatformFeeController::class, 'getPlatformFeeByCountry']);
        
        // Admin only
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/', [\App\Http\Controllers\PlatformFeeController::class, 'createPlatformFee']);
            Route::put('/{id}', [\App\Http\Controllers\PlatformFeeController::class, 'updatePlatformFee']);
            Route::delete('/{id}', [\App\Http\Controllers\PlatformFeeController::class, 'deletePlatformFee']);
        });
    });

    // ============================================
    // Admin Routes
    // ============================================
    Route::prefix('admin')->middleware('auth:sanctum')->group(function () {
        
        // Admin Analytics
        Route::prefix('analytics')->group(function () {
            Route::get('/', [\App\Http\Controllers\Admin\AdminAnalyticsController::class, 'getAdminAnalytics']);
        });

        // Admin Bookings
        Route::prefix('bookings')->group(function () {
            Route::get('/', [\App\Http\Controllers\Admin\AdminBookingController::class, 'getAllBookings']);
            Route::get('/stats', [\App\Http\Controllers\Admin\AdminBookingController::class, 'getBookingStats']);
            Route::get('/{id}', [\App\Http\Controllers\Admin\AdminBookingController::class, 'getBookingById']);
            Route::post('/{id}/resend', [\App\Http\Controllers\Admin\AdminBookingController::class, 'resendTicket']);
        });

        // Admin Notifications
        Route::prefix('notifications')->group(function () {
            Route::post('/broadcast/all-users', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'broadcastToAllUsers']);
            Route::post('/broadcast/organizers', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'broadcastToOrganizers']);
            Route::post('/broadcast/event-attendees', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'broadcastToEventAttendees']);
            Route::post('/broadcast/all-event-attendees', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'broadcastToAllEventAttendees']);
            Route::post('/broadcast/custom', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'broadcastToCustomUsers']);
            Route::get('/broadcasts', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'getAllBroadcasts']);
            Route::get('/all', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'getAllNotifications']);
            Route::get('/stats', [\App\Http\Controllers\Admin\AdminNotificationController::class, 'getNotificationStats']);
        });

        // Admin Payments
        Route::prefix('payments')->group(function () {
            Route::get('/stats', [\App\Http\Controllers\Admin\AdminPaymentController::class, 'getPaymentStats']);
            Route::get('/transactions', [\App\Http\Controllers\Admin\AdminPaymentController::class, 'getRevenueTransactions']);
        });

        // Admin Points
        Route::prefix('points')->group(function () {
            Route::get('/transactions', [\App\Http\Controllers\Admin\AdminPointsController::class, 'getAllPointsTransactions']);
            Route::get('/stats', [\App\Http\Controllers\Admin\AdminPointsController::class, 'getPointsStats']);
            Route::post('/award', [\App\Http\Controllers\Admin\AdminPointsController::class, 'awardPoints']);
            Route::post('/deduct', [\App\Http\Controllers\Admin\AdminPointsController::class, 'deductPoints']);
            Route::get('/users/{userId}', [\App\Http\Controllers\Admin\AdminPointsController::class, 'getUserPointsDetails']);
        });

        // Admin Settings
        Route::prefix('settings')->group(function () {
            Route::get('/', [\App\Http\Controllers\Admin\AdminSettingsController::class, 'getAllSettings']);
            Route::get('/{key}', [\App\Http\Controllers\Admin\AdminSettingsController::class, 'getSettingByKey']);
            Route::put('/{key}', [\App\Http\Controllers\Admin\AdminSettingsController::class, 'updateSetting']);
            Route::post('/', [\App\Http\Controllers\Admin\AdminSettingsController::class, 'upsertSetting']);
            Route::post('/upload-image', [\App\Http\Controllers\Admin\AdminSettingsController::class, 'uploadImage']);
        });
    });
});
