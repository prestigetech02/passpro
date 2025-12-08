import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { PointsService } from '../services/pointsService';

/**
 * Get user points balance
 * @route   GET /api/v1/points
 * @access  Private
 */
export const getPointsBalance = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const balance = await PointsService.getPointsBalance(req.user.id);

    res.json({
      success: true,
      data: balance,
    });
  } catch (error: any) {
    console.error('Get points balance error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get points balance',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get points transaction history
 * @route   GET /api/v1/points/history
 * @access  Private
 */
export const getPointsHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    const transactionType = req.query.type as string | undefined;

    const history = await PointsService.getPointsHistory(
      req.user.id,
      limit,
      offset,
      transactionType
    );

    res.json({
      success: true,
      data: history,
    });
  } catch (error: any) {
    console.error('Get points history error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get points history',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get expiring points
 * @route   GET /api/v1/points/expiring
 * @access  Private
 */
export const getExpiringPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const days = parseInt(req.query.days as string) || 30;

    const expiring = await PointsService.getExpiringPoints(req.user.id, days);

    res.json({
      success: true,
      data: expiring,
    });
  } catch (error: any) {
    console.error('Get expiring points error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get expiring points',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Spend points
 * @route   POST /api/v1/points/spend
 * @access  Private
 */
export const spendPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { points, description } = req.body;

    if (!points || points <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Points must be greater than 0',
      });
    }

    if (!description) {
      return res.status(400).json({
        success: false,
        message: 'Description is required',
      });
    }

    const result = await PointsService.spendPoints({
      userId: req.user.id,
      points,
      description,
    });

    res.json({
      success: true,
      message: 'Points spent successfully',
      data: result,
    });
  } catch (error: any) {
    console.error('Spend points error:', error);
    const statusCode = error.message.includes('Insufficient') ? 400 : 500;
    res.status(statusCode).json({
      success: false,
      message: error.message || 'Failed to spend points',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Award points for booking success (viewing success screen)
 * @route   POST /api/v1/points/award-booking-success
 * @access  Private
 */
export const awardBookingSuccessPoints = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { transaction_reference } = req.body;

    if (!transaction_reference) {
      return res.status(400).json({
        success: false,
        message: 'Transaction reference is required',
      });
    }

    // Check if points were already awarded for this transaction
    const { PointsTransactionModel } = require('../models/PointsTransaction');
    const existingTransaction = await PointsTransactionModel.findBySourceIdAndType(
      transaction_reference,
      'booking_success_view'
    );

    if (existingTransaction) {
      // Points already awarded
      const balance = await PointsService.getPointsBalance(req.user.id);
      return res.json({
        success: true,
        message: 'Points already awarded',
        data: {
          pointsAwarded: 50,
          newBalance: balance.points,
          alreadyAwarded: true,
        },
      });
    }

    // Award 50 points for viewing booking success screen
    const result = await PointsService.awardPoints({
      userId: req.user.id,
      points: 50,
      sourceType: 'booking_success_view',
      sourceId: transaction_reference,
      description: 'Earned 50 PassPoints for successful ticket booking',
      expiresInMonths: 24, // Points expire after 24 months
    });

    res.json({
      success: true,
      message: 'Points awarded successfully',
      data: {
        pointsAwarded: 50,
        newBalance: result.newBalance,
        transactionId: result.transactionId,
        alreadyAwarded: false,
      },
    });
  } catch (error: any) {
    console.error('Award booking success points error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to award points',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

