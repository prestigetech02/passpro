import { Router } from 'express';
import { getUsers, getUser, disableUser, enableUser, deleteUser } from '../controllers/userController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

/**
 * @route   GET /api/v1/users
 * @desc    Get all users (Admin only)
 * @access  Private (Admin only)
 */
router.get('/', authenticate, authorize('admin'), getUsers);

/**
 * @route   GET /api/v1/users/:id
 * @desc    Get user by ID (Admin only)
 * @access  Private (Admin only)
 */
router.get('/:id', authenticate, authorize('admin'), getUser);

/**
 * @route   PUT /api/v1/users/:id/disable
 * @desc    Disable user (Admin only)
 * @access  Private (Admin only)
 */
router.put('/:id/disable', authenticate, authorize('admin'), disableUser);

/**
 * @route   PUT /api/v1/users/:id/enable
 * @desc    Enable user (Admin only)
 * @access  Private (Admin only)
 */
router.put('/:id/enable', authenticate, authorize('admin'), enableUser);

/**
 * @route   DELETE /api/v1/users/:id
 * @desc    Delete user (Admin only)
 * @access  Private (Admin only)
 */
router.delete('/:id', authenticate, authorize('admin'), deleteUser);

export default router;

