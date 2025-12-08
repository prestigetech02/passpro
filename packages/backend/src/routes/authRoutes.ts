import { Router } from 'express';
import {
  register,
  login,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyOtp,
  resendOtp,
  setup2FA,
  enable2FA,
  disable2FA,
  verify2FA,
  googleAuth,
} from '../controllers/authController';
import {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  verifyOtpValidator,
  resendOtpValidator,
  enable2FAValidator,
  disable2FAValidator,
  verify2FAValidator,
} from '../validators/authValidator';
import { authenticate } from '../middleware/auth';

const router = Router();

/**
 * @route   POST /api/v1/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', registerValidator, register);

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', loginValidator, login);

/**
 * @route   POST /api/v1/auth/refresh
 * @desc    Refresh access token
 * @access  Public
 */
router.post('/refresh', refreshToken);

/**
 * @route   POST /api/v1/auth/forgot-password
 * @desc    Request password reset
 * @access  Public
 */
router.post('/forgot-password', forgotPasswordValidator, forgotPassword);

/**
 * @route   POST /api/v1/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 */
router.post('/reset-password', resetPasswordValidator, resetPassword);

/**
 * @route   POST /api/v1/auth/verify-otp
 * @desc    Verify OTP code
 * @access  Public
 */
router.post('/verify-otp', verifyOtpValidator, verifyOtp);

/**
 * @route   POST /api/v1/auth/resend-otp
 * @desc    Resend OTP code
 * @access  Public
 */
router.post('/resend-otp', resendOtpValidator, resendOtp);

/**
 * @route   POST /api/v1/auth/2fa/setup
 * @desc    Initialize 2FA setup (generate secret and QR code)
 * @access  Private
 */
router.post('/2fa/setup', authenticate, setup2FA);

/**
 * @route   POST /api/v1/auth/2fa/enable
 * @desc    Enable 2FA with verification code
 * @access  Private
 */
router.post('/2fa/enable', authenticate, enable2FAValidator, enable2FA);

/**
 * @route   POST /api/v1/auth/2fa/disable
 * @desc    Disable 2FA with verification code
 * @access  Private
 */
router.post('/2fa/disable', authenticate, disable2FAValidator, disable2FA);

/**
 * @route   POST /api/v1/auth/2fa/verify
 * @desc    Verify 2FA code (for login)
 * @access  Private/Public (depends on use case)
 */
router.post('/2fa/verify', verify2FAValidator, verify2FA);

/**
 * @route   POST /api/v1/auth/google
 * @desc    Login/Sign up with Google
 * @access  Public
 */
router.post('/google', googleAuth);

export default router;

