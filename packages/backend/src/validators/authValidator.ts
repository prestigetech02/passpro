import { body } from 'express-validator';

export const registerValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('role')
    .notEmpty()
    .withMessage('Role is required')
    .isIn(['attendee', 'organizer'])
    .withMessage('Role must be attendee or organizer (admin cannot be created via registration)'),
];

export const loginValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
];

export const forgotPasswordValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
];

export const resetPasswordValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits')
    .matches(/^\d{6}$/)
    .withMessage('OTP must contain only digits'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
];

export const verifyOtpValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('otp')
    .isLength({ min: 6, max: 6 })
    .withMessage('OTP must be 6 digits')
    .matches(/^\d{6}$/)
    .withMessage('OTP must contain only digits'),
  body('purpose')
    .optional()
    .isIn(['forgot-password', 'verify-email'])
    .withMessage('Purpose must be either forgot-password or verify-email'),
];

export const resendOtpValidator = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('purpose')
    .optional()
    .isIn(['forgot-password', 'verify-email'])
    .withMessage('Purpose must be either forgot-password or verify-email'),
];

export const enable2FAValidator = [
  body('secret')
    .notEmpty()
    .withMessage('Secret is required')
    .isLength({ min: 16 })
    .withMessage('Invalid secret format'),
  body('code')
    .isLength({ min: 6, max: 6 })
    .withMessage('Code must be 6 digits')
    .matches(/^\d{6}$/)
    .withMessage('Code must contain only digits'),
];

export const disable2FAValidator = [
  body('code')
    .isLength({ min: 6, max: 6 })
    .withMessage('Code must be 6 digits')
    .matches(/^\d{6}$/)
    .withMessage('Code must contain only digits'),
];

export const verify2FAValidator = [
  body('code')
    .isLength({ min: 6, max: 6 })
    .withMessage('Code must be 6 digits')
    .matches(/^\d{6}$/)
    .withMessage('Code must contain only digits'),
  body('userId')
    .optional()
    .isUUID()
    .withMessage('User ID must be a valid UUID'),
];

