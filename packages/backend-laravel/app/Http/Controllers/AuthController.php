<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserDevice;
use App\Models\Otp;
use App\Models\Settings;
use App\Services\PointsService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * Register a new user
     * 
     * @route POST /api/v1/auth/register
     */
    public function register(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email|max:255',
                'password' => 'required|string|min:6',
                'name' => 'required|string|max:255',
                'role' => 'nullable|in:attendee,organizer',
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
            $name = $request->input('name');
            $role = $request->input('role', 'attendee');

            if (!in_array($role, ['attendee', 'organizer'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid role. Role must be "attendee" or "organizer" (admin cannot be created via registration).',
                ], 400);
            }

            if (User::emailExists($email)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Email already registered',
                ], 409);
            }

            $user = User::create([
                'id' => Str::uuid()->toString(),
                'email' => $email,
                'password_hash' => Hash::make($password),
                'name' => $name,
                'role' => $role,
                'email_verified' => false,
            ]);

            Otp::invalidateAll($email, 'verify-email');
            
            $otp = new Otp();
            $otp->id = Str::uuid()->toString();
            $otp->email = $email;
            $otp->code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $otp->purpose = 'verify-email';
            $otp->expires_at = now()->addMinutes(30);
            $otp->verified = false;
            $otp->save();

            Log::info('REGISTRATION - EMAIL VERIFICATION OTP', [
                'email' => $email,
                'otp_code' => $otp->code,
                'expires_at' => $otp->expires_at,
            ]);
            
            error_log("REGISTRATION OTP - Email: $email, Code: {$otp->code}");

            // Send email with OTP code
            try {
                $emailService = app(\App\Services\EmailService::class);
                $otpEmailHtml = view('emails.otp', [
                    'title' => 'Verify Your Email Address',
                    'message' => 'Please use the following code to verify your email address:',
                    'otpCode' => $otp->code,
                    'expiryMinutes' => 30,
                ])->render();
                
                $emailService->sendEmail(
                    $email,
                    'Verify Your Email - PassPro',
                    $otpEmailHtml
                );
            } catch (\Exception $e) {
                Log::error('Error sending OTP email: ' . $e->getMessage());
            }

            try {
                $signupBonusEnabled = Settings::where('key', 'signup_bonus_enabled')
                    ->value('value') === 'true';

                if ($signupBonusEnabled) {
                    $signupBonusAmount = (int) (Settings::where('key', 'signup_bonus_amount')
                        ->value('value') ?? 100);

                    if ($signupBonusAmount > 0) {
                        // TODO: Implement PointsService
                    }
                }
            } catch (\Exception $e) {
                \Log::error('Error awarding signup bonus: ' . $e->getMessage());
            }

            $user->makeHidden(['password_hash']);

            $data = ['user' => $user];
            
            if (config('app.debug')) {
                $data['otpCode'] = $otp->code;
            }
            
            return response()->json([
                'success' => true,
                'message' => 'Account created successfully. Please verify your email with the OTP sent to your email.',
                'data' => $data,
            ], 201);
        } catch (\Exception $e) {
            \Log::error('Registration error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Registration failed',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Login user
     * 
     * @route POST /api/v1/auth/login
     */
    public function login(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
                'password' => 'required|string',
                'device_id' => 'nullable|string',
                'device_name' => 'nullable|string',
                'device_type' => 'nullable|string|in:ios,android,web',
                'fcm_token' => 'nullable|string',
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

            $user = User::findByEmail($email);

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid email or password',
                ], 401);
            }

            if (!$user->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Account is deactivated. Please contact support.',
                ], 403);
            }

            if (!$user->verifyPassword($password)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid email or password',
                ], 401);
            }

            if ($request->has('device_id')) {
                UserDevice::upsert([
                    'user_id' => $user->id,
                    'device_id' => $request->input('device_id'),
                    'device_name' => $request->input('device_name'),
                    'device_type' => $request->input('device_type'),
                    'fcm_token' => $request->input('fcm_token'),
                ]);
            }

            $token = $user->createToken('auth-token')->plainTextToken;
            $user->makeHidden(['password_hash']);

            return response()->json([
                'success' => true,
                'message' => 'Login successful',
                'data' => [
                    'user' => $user,
                    'token' => $token,
                ],
            ]);
        } catch (\Exception $e) {
            \Log::error('Login error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Login failed',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Get current authenticated user
     * 
     * @route GET /api/v1/auth/me
     */
    public function me(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized',
                ], 401);
            }

            $user->makeHidden(['password_hash']);

            return response()->json([
                'success' => true,
                'data' => $user,
            ]);
        } catch (\Exception $e) {
            \Log::error('Get user error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to get user',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Logout user
     * 
     * @route POST /api/v1/auth/logout
     */
    public function logout(Request $request): JsonResponse
    {
        try {
            $user = $request->user();
            
            if ($user) {
                $request->user()->currentAccessToken()->delete();
            }

            return response()->json([
                'success' => true,
                'message' => 'Logged out successfully',
            ]);
        } catch (\Exception $e) {
            \Log::error('Logout error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Logout failed',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Refresh access token
     * 
     * @route POST /api/v1/auth/refresh
     */
    public function refreshToken(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'refreshToken' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            // TODO: Implement refresh token verification

            return response()->json([
                'success' => false,
                'message' => 'Refresh token not yet implemented',
            ], 501);
        } catch (\Exception $e) {
            \Log::error('Refresh token error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to refresh token',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Forgot password - send OTP to email
     * 
     * @route POST /api/v1/auth/forgot-password
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $email = $request->input('email');

            $user = User::findByEmail($email);
            
            if (!$user) {
                return response()->json([
                    'success' => true,
                    'message' => 'If an account with that email exists, a password reset code has been sent.',
                ]);
            }

            Otp::invalidateAll($email, 'forgot-password');
            
            $otp = new Otp();
            $otp->id = Str::uuid()->toString();
            $otp->email = $email;
            $otp->code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $otp->purpose = 'forgot-password';
            $otp->expires_at = now()->addMinutes(30);
            $otp->verified = false;
            $otp->save();

            Log::info('PASSWORD RESET OTP', [
                'email' => $email,
                'otp_code' => $otp->code,
                'expires_at' => $otp->expires_at,
            ]);
            
            error_log("PASSWORD RESET OTP - Email: $email, Code: {$otp->code}");

            // Send email with OTP
            try {
                $emailService = app(\App\Services\EmailService::class);
                $otpEmailHtml = view('emails.otp', [
                    'title' => 'Reset Your Password',
                    'message' => 'Please use the following code to reset your password:',
                    'otpCode' => $otp->code,
                    'expiryMinutes' => 30,
                ])->render();
                
                $emailService->sendEmail(
                    $email,
                    'Reset Your Password - PassPro',
                    $otpEmailHtml
                );
            } catch (\Exception $e) {
                Log::error('Error sending password reset OTP email: ' . $e->getMessage());
            }

            $response = [
                'success' => true,
                'message' => 'If an account with that email exists, a password reset code has been sent.',
            ];
            
            if (config('app.debug')) {
                $response['otpCode'] = $otp->code;
            }
            
            return response()->json($response);
        } catch (\Exception $e) {
            \Log::error('Forgot password error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to process password reset request',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Reset password with OTP
     * 
     * @route POST /api/v1/auth/reset-password
     */
    public function resetPassword(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
                'otp' => 'required|string|size:6',
                'newPassword' => 'required|string|min:6',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $email = $request->input('email');
            $otpCode = $request->input('otp');
            $newPassword = $request->input('newPassword');

            $verificationResult = Otp::verify($email, $otpCode, 'forgot-password', allowAlreadyVerified: true);

            if ($verificationResult !== 'valid') {
                $message = match($verificationResult) {
                    'already_used' => 'This OTP code has already been used. Please request a new one.',
                    'expired' => 'This OTP code has expired. Please request a new one.',
                    'not_found' => 'Invalid OTP code. Please check and try again.',
                    'wrong_code' => 'Invalid OTP code. Please check and try again.',
                    default => 'Invalid OTP code. Please try again.',
                };

                return response()->json([
                    'success' => false,
                    'message' => $message,
                    'error_type' => $verificationResult,
                ], 400);
            }

            $user = User::findByEmail($email);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            $user->updatePassword($newPassword);
            $user->save();

            return response()->json([
                'success' => true,
                'message' => 'Password reset successfully',
            ]);
        } catch (\Exception $e) {
            \Log::error('Reset password error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to reset password',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Verify OTP (for email verification)
     * 
     * @route POST /api/v1/auth/verify-otp
     */
    public function verifyOtp(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
                'otp' => 'required|string|size:6',
                'purpose' => 'nullable|in:verify-email,forgot-password',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $email = $request->input('email');
            $otpCode = $request->input('otp');
            $purpose = $request->input('purpose', 'verify-email');

            $verificationResult = Otp::verify($email, $otpCode, $purpose);

            if ($verificationResult !== 'valid') {
                $message = match($verificationResult) {
                    'already_used' => 'This OTP code has already been used. Please request a new one.',
                    'expired' => 'This OTP code has expired. Please request a new one.',
                    'not_found' => 'Invalid OTP code. Please check and try again.',
                    'wrong_code' => 'Invalid OTP code. Please check and try again.',
                    default => 'Invalid OTP code. Please try again.',
                };

                return response()->json([
                    'success' => false,
                    'message' => $message,
                    'error_type' => $verificationResult,
                ], 400);
            }

            $user = User::findByEmail($email);
            if (!$user) {
                return response()->json([
                    'success' => false,
                    'message' => 'User not found',
                ], 404);
            }

            $user->update(['email_verified' => true]);

            return response()->json([
                'success' => true,
                'message' => 'Email verified successfully',
            ]);
        } catch (\Exception $e) {
            \Log::error('Verify OTP error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to verify OTP',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }

    /**
     * Resend OTP
     * 
     * @route POST /api/v1/auth/resend-otp
     */
    public function resendOtp(Request $request): JsonResponse
    {
        try {
            $validator = Validator::make($request->all(), [
                'email' => 'required|email',
                'purpose' => 'nullable|in:verify-email,forgot-password',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $validator->errors(),
                ], 400);
            }

            $email = $request->input('email');
            $purpose = $request->input('purpose', 'verify-email');

            Otp::invalidateAll($email, $purpose);
            
            $otp = new Otp();
            $otp->id = Str::uuid()->toString();
            $otp->email = $email;
            $otp->code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $otp->purpose = $purpose;
            $otp->expires_at = now()->addMinutes(30);
            $otp->verified = false;
            $otp->save();

            $purposeTitle = $otp->purpose === 'verify-email' 
                ? 'EMAIL VERIFICATION OTP' 
                : 'PASSWORD RESET OTP';
            
            Log::info($purposeTitle, [
                'email' => $email,
                'otp_code' => $otp->code,
                'expires_at' => $otp->expires_at,
            ]);
            
            error_log("$purposeTitle - Email: $email, Code: {$otp->code}");

            // Send email with OTP
            try {
                $emailService = app(\App\Services\EmailService::class);
                $purposeTitleEmail = $otp->purpose === 'verify-email' 
                    ? 'Verify Your Email Address' 
                    : 'Reset Your Password';
                $purposeMessage = $otp->purpose === 'verify-email'
                    ? 'Please use the following code to verify your email address:'
                    : 'Please use the following code to reset your password:';
                
                $otpEmailHtml = view('emails.otp', [
                    'title' => $purposeTitleEmail,
                    'message' => $purposeMessage,
                    'otpCode' => $otp->code,
                    'expiryMinutes' => 30,
                ])->render();
                
                $emailService->sendEmail(
                    $email,
                    $purposeTitleEmail . ' - PassPro',
                    $otpEmailHtml
                );
            } catch (\Exception $e) {
                Log::error('Error sending resend OTP email: ' . $e->getMessage());
            }

            $response = [
                'success' => true,
                'message' => 'OTP code has been resent',
            ];
            
            if (config('app.debug')) {
                $response['otpCode'] = $otp->code;
            }
            
            return response()->json($response);
        } catch (\Exception $e) {
            \Log::error('Resend OTP error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to resend OTP',
                'error' => config('app.debug') ? $e->getMessage() : null,
            ], 500);
        }
    }
}
