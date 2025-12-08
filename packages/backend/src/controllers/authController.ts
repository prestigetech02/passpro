import { Request, Response } from 'express';
import { UserModel, CreateUserData } from '../models/User';
import { UserDeviceModel } from '../models/UserDevice';
import { OtpModel } from '../models/Otp';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt';
import { validationResult } from 'express-validator';
import crypto from 'crypto';
import { TwoFactorService } from '../services/twoFactorService';
import { AuthRequest } from '../middleware/auth';
import { sendMulticastNotification } from '../services/fcmService';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config';
import { SettingsModel } from '../models/Settings';
import { PointsService } from '../services/pointsService';

/**
 * Register a new user
 */
export const register = async (req: Request, res: Response) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, password, name, role } = req.body;

    // Check if email already exists
    const emailExists = await UserModel.emailExists(email);
    if (emailExists) {
      return res.status(409).json({
        success: false,
        message: 'Email already registered',
      });
    }

    // Validate and set role (only 'attendee' or 'organizer' allowed, role is required)
    let userRole: 'attendee' | 'organizer';
    if (role === 'organizer') {
      userRole = 'organizer';
    } else if (role === 'attendee') {
      userRole = 'attendee';
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Role must be "attendee" or "organizer" (admin cannot be created via registration).',
      });
    }

    // Create user
    const userData: CreateUserData = {
      email,
      password,
      name,
      role: userRole,
    };

    const user = await UserModel.create(userData);

    // Generate OTP for email verification
    const otp = await OtpModel.create({
      email,
      purpose: 'verify-email',
    });

    // TODO: Send email with OTP code
    // For now, in development, log OTP code (remove in production)
    console.log(`\n========================================`);
    console.log(`REGISTRATION - Email: ${email}`);
    console.log(`OTP Code: ${otp.code}`);
    console.log(`Expires at: ${otp.expires_at}`);
    console.log(`========================================\n`);

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    // Award signup bonus if enabled
    try {
      const signupBonusEnabled = await SettingsModel.getValue<boolean>(
        'signup_bonus_enabled',
        false
      );

      if (signupBonusEnabled) {
        const signupBonusAmount = await SettingsModel.getValue<number>(
          'signup_bonus_amount',
          100
        );

        if (signupBonusAmount > 0) {
          await PointsService.awardPoints({
            userId: user.id,
            points: signupBonusAmount,
            sourceType: 'signup_bonus',
            sourceId: user.id,
            description: `Welcome bonus: ${signupBonusAmount} PassPoints for signing up!`,
            expiresInMonths: 24, // Signup bonus points expire after 24 months
          });
        }
      }
    } catch (error) {
      console.error('Error awarding signup bonus:', error);
      // Don't fail registration if signup bonus fails
    }

    // Emit real-time dashboard update
    try {
      const { emitDashboardUpdate } = require('../server');
      emitDashboardUpdate('user_registered', {
        userId: user.id,
        email: user.email,
        role: user.role,
      });
    } catch (error) {
      console.error('Error emitting dashboard update:', error);
    }

    res.status(201).json({
      success: true,
      message: 'Account created successfully. Please verify your email with the OTP sent to your email.',
      data: {
        user: userWithoutPassword,
        // Don't return tokens yet - user needs to verify email first
        // In development only, return OTP code for testing
        ...(process.env.NODE_ENV === 'development' && { otpCode: otp.code }),
      },
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Login user
 */
export const login = async (req: Request, res: Response) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, password, device_id, device_name, device_type, fcm_token } = req.body;

    // Find user by email
    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Check if user is active
    if (user.is_active === false) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been disabled. Please contact support.',
      });
    }

    // Verify password
    const isPasswordValid = await UserModel.verifyPassword(user, password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // Track device if device_id is provided
    let currentDeviceId: string | undefined;
    if (device_id) {
      try {
        const device = await UserDeviceModel.upsert({
          user_id: user.id,
          device_id,
          device_name: device_name || null,
          device_type: device_type || null,
          fcm_token: fcm_token || null,
        });
        currentDeviceId = device.device_id;
      } catch (error) {
        console.error('Error tracking device:', error);
        // Continue with login even if device tracking fails
      }
    }

    // Send login alert to other devices if enabled
    if (user.login_alerts_enabled !== false && currentDeviceId) {
      try {
        // Get FCM tokens for all other devices
        const otherDeviceTokens = await UserDeviceModel.getFcmTokensForUser(
          user.id,
          currentDeviceId
        );

        if (otherDeviceTokens.length > 0) {
          // Get device info for the notification
          const deviceInfo = device_name || device_type || 'a new device';
          const location = req.ip || 'Unknown location';
          
          await sendMulticastNotification(
            otherDeviceTokens,
            'New Login Detected',
            `Your account was logged in from ${deviceInfo}. If this wasn't you, please secure your account immediately.`,
            {
              type: 'login_alert',
              device_id: currentDeviceId,
              device_name: deviceInfo,
              timestamp: new Date().toISOString(),
            }
          );
        }
      } catch (error) {
        console.error('Error sending login alert:', error);
        // Continue with login even if notification fails
      }
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userWithoutPassword,
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Refresh access token
 */
export const refreshToken = async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required',
      });
    }

    // Verify refresh token
    const { verifyRefreshToken, generateAccessToken } = await import('../utils/jwt');
    const payload = verifyRefreshToken(refreshToken);

    if (!payload) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token',
      });
    }

    // Generate new access token
    const newAccessToken = generateAccessToken(payload);

    res.json({
      success: true,
      data: {
        accessToken: newAccessToken,
      },
    });
  } catch (error: any) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refresh token',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Forgot password - send OTP to email
 */
export const forgotPassword = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email } = req.body;

    // Check if user exists
    const user = await UserModel.findByEmail(email);
    if (!user) {
      // Don't reveal if email exists or not (security best practice)
      return res.json({
        success: true,
        message: 'If an account with that email exists, a password reset code has been sent.',
      });
    }

    // Generate OTP
    const otp = await OtpModel.create({
      email,
      purpose: 'forgot-password',
    });

    // TODO: Send email with OTP
    console.log(`\n========================================`);
    console.log(`PASSWORD RESET - Email: ${email}`);
    console.log(`OTP Code: ${otp.code}`);
    console.log(`Expires at: ${otp.expires_at}`);
    console.log(`========================================\n`);

    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset code has been sent.',
      // In development only, return OTP code for testing
      ...(process.env.NODE_ENV === 'development' && { otpCode: otp.code }),
    });
  } catch (error: any) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset request',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Reset password with OTP
 */
export const resetPassword = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, otp, newPassword } = req.body;

    // Verify OTP
    const isValid = await OtpModel.verifyOtp(
      email,
      otp,
      'forgot-password'
    );

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP code',
      });
    }

    // Get user
    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Update password
    await UserModel.updatePassword(user.id, newPassword);

    // OTP is already marked as verified in verifyOtp method

    res.json({
      success: true,
      message: 'Password reset successfully',
    });
  } catch (error: any) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Verify OTP (for email verification)
 */
export const verifyOtp = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, otp } = req.body;

    // Verify OTP
    const isValid = await OtpModel.verifyOtp(
      email,
      otp,
      'verify-email'
    );

    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP code',
      });
    }

    // Get user
    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Mark email as verified
    await UserModel.update(user.id, { email_verified: true });

    // OTP is already marked as verified in verifyOtp method

    res.json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error: any) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify OTP',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Resend OTP
 */
export const resendOtp = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, purpose } = req.body;

    // Generate new OTP
    const otp = await OtpModel.create({
      email,
      purpose: purpose || 'verify-email',
    });

    // TODO: Send email with OTP
    console.log(`\n========================================`);
    console.log(`RESEND OTP - Email: ${email}, Purpose: ${purpose || 'verify-email'}`);
    console.log(`OTP Code: ${otp.code}`);
    console.log(`Expires at: ${otp.expires_at}`);
    console.log(`========================================\n`);

    res.json({
      success: true,
      message: 'OTP code has been resent',
      // In development only, return OTP code for testing
      ...(process.env.NODE_ENV === 'development' && { otpCode: otp.code }),
    });
  } catch (error: any) {
    console.error('Resend OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resend OTP',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Setup 2FA - Generate secret and QR code
 */
export const setup2FA = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const user = await UserModel.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    // Generate secret
    const secret = TwoFactorService.generateSecret();

    // Generate QR code
    const qrCodeDataUrl = await TwoFactorService.generateQRCodeDataUrl(
      secret,
      user.email,
      'PassPro'
    );

    // Store secret temporarily (don't enable 2FA yet)
    await UserModel.update(req.user.id, { two_factor_secret: secret });

    res.json({
      success: true,
      data: {
        secret,
        qrCode: qrCodeDataUrl,
      },
    });
  } catch (error: any) {
    console.error('Setup 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to setup 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Enable 2FA
 */
export const enable2FA = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { code } = req.body;

    const user = await UserModel.findById(req.user.id);
    if (!user || !user.two_factor_secret) {
      return res.status(400).json({
        success: false,
        message: '2FA setup not initiated. Please setup 2FA first.',
      });
    }

    // Verify code
    const isValid = TwoFactorService.verifyToken(user.two_factor_secret, code);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code',
      });
    }

    // Enable 2FA
    await UserModel.update(req.user.id, { two_factor_enabled: true });

    res.json({
      success: true,
      message: '2FA enabled successfully',
    });
  } catch (error: any) {
    console.error('Enable 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to enable 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Disable 2FA
 */
export const disable2FA = async (req: AuthRequest, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { code } = req.body;

    const user = await UserModel.findById(req.user.id);
    if (!user || !user.two_factor_secret) {
      return res.status(400).json({
        success: false,
        message: '2FA is not enabled',
      });
    }

    // Verify code
    const isValid = TwoFactorService.verifyToken(user.two_factor_secret, code);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code',
      });
    }

    // Disable 2FA and clear secret
    await UserModel.update(req.user.id, {
      two_factor_enabled: false,
      two_factor_secret: undefined,
    });

    res.json({
      success: true,
      message: '2FA disabled successfully',
    });
  } catch (error: any) {
    console.error('Disable 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Verify 2FA code (for login)
 */
export const verify2FA = async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { email, code } = req.body;

    const user = await UserModel.findByEmail(email);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (!user.two_factor_enabled || !user.two_factor_secret) {
      return res.status(400).json({
        success: false,
        message: '2FA is not enabled for this account',
      });
    }

    // Verify code
    const isValid = TwoFactorService.verifyToken(user.two_factor_secret, code);
    if (!isValid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code',
      });
    }

    res.json({
      success: true,
      message: '2FA code verified successfully',
    });
  } catch (error: any) {
    console.error('Verify 2FA error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify 2FA code',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Login/Sign up with Google
 * @route   POST /api/v1/auth/google
 * @access  Public
 */
export const googleAuth = async (req: Request, res: Response) => {
  try {
    const { idToken, device_id, device_name, device_type, fcm_token } = req.body;

    if (!idToken) {
      return res.status(400).json({
        success: false,
        message: 'Google ID token is required',
      });
    }

    // Verify Google token
    const client = new OAuth2Client(config.oauth.google.clientId);
    let ticket;
    try {
      ticket = await client.verifyIdToken({
        idToken,
        audience: config.oauth.google.clientId,
      });
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token',
      });
    }

    const payload = ticket.getPayload();
    if (!payload) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Google token payload',
      });
    }

    const { email, name, picture, sub: googleId } = payload;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email not provided by Google',
      });
    }

    // Check if user exists
    let user = await UserModel.findByEmail(email);

    if (!user) {
      // Create new user
      const userData: CreateUserData = {
        email,
        password: crypto.randomBytes(32).toString('hex'), // Random password for OAuth users
        name: name || email.split('@')[0],
        role: 'attendee',
      };
      user = await UserModel.create(userData);
      
      // Mark email as verified since it's from Google
      await UserModel.update(user.id, { email_verified: true });

      // Award signup bonus if enabled
      try {
        const signupBonusEnabled = await SettingsModel.getValue<boolean>(
          'signup_bonus_enabled',
          false
        );

        if (signupBonusEnabled) {
          const signupBonusAmount = await SettingsModel.getValue<number>(
            'signup_bonus_amount',
            100
          );

          if (signupBonusAmount > 0) {
            await PointsService.awardPoints({
              userId: user.id,
              points: signupBonusAmount,
              sourceType: 'signup_bonus',
              sourceId: user.id,
              description: `Welcome bonus: ${signupBonusAmount} PassPoints for signing up!`,
              expiresInMonths: 24, // Signup bonus points expire after 24 months
            });
          }
        }
      } catch (error) {
        console.error('Error awarding signup bonus (Google auth):', error);
        // Don't fail registration if signup bonus fails
      }
    }

    // Track device if device_id is provided
    let currentDeviceId: string | undefined;
    if (device_id) {
      try {
        const device = await UserDeviceModel.upsert({
          user_id: user.id,
          device_id,
          device_name: device_name || null,
          device_type: device_type || null,
          fcm_token: fcm_token || null,
        });
        currentDeviceId = device.device_id;
      } catch (error) {
        console.error('Error tracking device:', error);
      }
    }

    // Send login alert to other devices if enabled
    if (user.login_alerts_enabled !== false && currentDeviceId) {
      try {
        const otherDeviceTokens = await UserDeviceModel.getFcmTokensForUser(
          user.id,
          currentDeviceId
        );

        if (otherDeviceTokens.length > 0) {
          const deviceInfo = device_name || device_type || 'a new device';
          await sendMulticastNotification(
            otherDeviceTokens,
            'New Login Detected',
            `Your account was logged in from ${deviceInfo} via Google Sign-In.`,
            {
              type: 'login_alert',
              device_id: currentDeviceId,
              device_name: deviceInfo,
              timestamp: new Date().toISOString(),
            }
          );
        }
      } catch (error) {
        console.error('Error sending login alert:', error);
      }
    }

    // Generate tokens
    const tokenPayload = {
      id: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // Remove password from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Google authentication successful',
      data: {
        user: userWithoutPassword,
        accessToken,
        refreshToken,
      },
    });
  } catch (error: any) {
    console.error('Google auth error:', error);
    res.status(500).json({
      success: false,
      message: 'Google authentication failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

