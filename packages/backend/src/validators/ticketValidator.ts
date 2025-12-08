import { body } from 'express-validator';

export const createTicketValidator = [
  body('event_id')
    .notEmpty()
    .withMessage('Event ID is required'),
  body('type_name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Ticket name must be between 2 and 100 characters'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('quantity')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer (or omit for unlimited)'),
  body('is_group_ticket')
    .isBoolean()
    .withMessage('is_group_ticket must be a boolean'),
  body('group_size')
    .optional()
    .custom((value, { req }) => {
      if (req.body.is_group_ticket && !value) {
        throw new Error('Group size is required for group tickets');
      }
      if (!req.body.is_group_ticket && value) {
        throw new Error('Group size should only be set for group tickets');
      }
      if (value && (!Number.isInteger(parseInt(value)) || parseInt(value) < 2)) {
        throw new Error('Group size must be an integer of 2 or more');
      }
      return true;
    }),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must be less than 500 characters'),
  body('sale_start_date')
    .isISO8601()
    .withMessage('Valid sale start date is required'),
  body('sale_end_date')
    .isISO8601()
    .withMessage('Valid sale end date is required')
    .custom((value, { req }) => {
      if (new Date(value) <= new Date(req.body.sale_start_date)) {
        throw new Error('Sale end date must be after sale start date');
      }
      return true;
    }),
];

export const updateTicketValidator = [
  body('type_name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Ticket name must be between 2 and 100 characters'),
  body('price')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Price must be a positive number'),
  body('quantity')
    .optional()
    .custom((value) => {
      if (value !== null && (!Number.isInteger(parseInt(value)) || parseInt(value) < 1)) {
        throw new Error('Quantity must be a positive integer or null for unlimited');
      }
      return true;
    }),
  body('is_group_ticket')
    .optional()
    .isBoolean()
    .withMessage('is_group_ticket must be a boolean'),
  body('group_size')
    .optional()
    .custom((value, { req }) => {
      if (req.body.is_group_ticket && !value) {
        throw new Error('Group size is required for group tickets');
      }
      if (value && (!Number.isInteger(parseInt(value)) || parseInt(value) < 2)) {
        throw new Error('Group size must be an integer of 2 or more');
      }
      return true;
    }),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must be less than 500 characters'),
  body('sale_start_date')
    .optional()
    .isISO8601()
    .withMessage('Valid sale start date is required'),
  body('sale_end_date')
    .optional()
    .isISO8601()
    .withMessage('Valid sale end date is required'),
];

