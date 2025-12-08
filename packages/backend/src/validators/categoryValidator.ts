import { body } from 'express-validator';

export const createCategoryValidator = [
  body('name')
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Category name must be between 2 and 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must be less than 500 characters'),
];

export const updateCategoryValidator = [
  body('name')
    .optional()
    .custom((value) => {
      if (value === undefined || value === null || value === '') {
        return true; // Allow empty/undefined for optional field
      }
      const trimmed = String(value).trim();
      if (trimmed.length < 2 || trimmed.length > 100) {
        throw new Error('Category name must be between 2 and 100 characters');
      }
      return true;
    }),
  body('description')
    .optional()
    .custom((value) => {
      if (value === undefined || value === null || value === '') {
        return true; // Allow empty/undefined for optional field
      }
      const trimmed = String(value).trim();
      if (trimmed.length > 500) {
        throw new Error('Description must be less than 500 characters');
      }
      return true;
    }),
];

