import { body, param, query } from 'express-validator';

/**
 * Validation rules for initializing payment
 */
export const initializePaymentValidator = [
  body('amount')
    .notEmpty()
    .withMessage('Amount is required')
    .isFloat({ min: 0.01 })
    .withMessage('Amount must be greater than 0'),
  body('email')
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Invalid email format'),
  body('firstName')
    .optional()
    .isString()
    .withMessage('First name must be a string'),
  body('lastName')
    .optional()
    .isString()
    .withMessage('Last name must be a string'),
  body('phone')
    .optional()
    .isString()
    .withMessage('Phone must be a string'),
  body('eventId')
    .notEmpty()
    .withMessage('Event ID is required')
    .isString()
    .withMessage('Event ID must be a string'),
  body('ticketSelections')
    .optional()
    .isArray()
    .withMessage('Ticket selections must be an array'),
  body('ticketSelections.*.ticketId')
    .optional()
    .isString()
    .withMessage('Ticket ID must be a string'),
  body('ticketSelections.*.quantity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer'),
  body('currency')
    .optional()
    .isString()
    .withMessage('Currency must be a string')
    .isLength({ min: 3, max: 3 })
    .withMessage('Currency must be 3 characters'),
  body('provider')
    .optional()
    .isIn(['paystack', 'flutterwave'])
    .withMessage('Provider must be either paystack or flutterwave'),
];

/**
 * Validation rules for verifying payment
 */
export const verifyPaymentValidator = [
  param('reference')
    .notEmpty()
    .withMessage('Payment reference is required')
    .isString()
    .withMessage('Payment reference must be a string'),
  query('provider')
    .optional()
    .isIn(['paystack', 'flutterwave'])
    .withMessage('Provider must be either paystack or flutterwave'),
];

