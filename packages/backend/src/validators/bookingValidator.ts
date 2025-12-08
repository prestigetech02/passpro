import { body } from 'express-validator';

/**
 * Validation rules for booking tickets
 */
export const bookTicketsValidator = [
  body('event_id')
    .notEmpty()
    .withMessage('Event ID is required')
    .isUUID()
    .withMessage('Event ID must be a valid UUID'),

  body('ticket_selections')
    .isArray({ min: 1 })
    .withMessage('At least one ticket selection is required'),

  body('ticket_selections.*.ticket_id')
    .notEmpty()
    .withMessage('Ticket ID is required for each selection')
    .isUUID()
    .withMessage('Ticket ID must be a valid UUID'),

  body('ticket_selections.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),

  body('payment_provider')
    .optional()
    .isIn(['paystack', 'flutterwave'])
    .withMessage('Payment provider must be either paystack or flutterwave'),
];

export const confirmBookingValidator = [
  body('transaction_reference')
    .notEmpty()
    .withMessage('Transaction reference is required'),

  body('payment_status')
    .optional()
    .isIn(['success', 'failed', 'pending'])
    .withMessage('Payment status must be success, failed, or pending'),
];

