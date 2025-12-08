import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { PointsRedemptionService } from '../services/pointsRedemptionService';

/**
 * Calculate discount for points
 * @route   POST /api/v1/points/calculate-discount
 * @access  Private
 */
export const calculateDiscount = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { totalAmount, pointsToUse } = req.body;

    if (!totalAmount || totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Total amount is required and must be greater than 0',
      });
    }

    if (!pointsToUse || pointsToUse < 50) {
      return res.status(400).json({
        success: false,
        message: 'Points to use must be at least 50',
      });
    }

    const discount = PointsRedemptionService.calculateDiscount(
      pointsToUse,
      totalAmount
    );

    res.json({
      success: true,
      data: {
        pointsRequired: discount.pointsRequired,
        discountPercentage: discount.discountPercentage,
        discountAmount: discount.discountAmount,
        finalAmount: totalAmount - discount.discountAmount,
      },
    });
  } catch (error: any) {
    console.error('Calculate discount error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to calculate discount',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Get available discount options
 * @route   GET /api/v1/points/discounts
 * @access  Private
 */
export const getAvailableDiscounts = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const totalAmount = parseFloat(req.query.totalAmount as string) || 0;

    if (totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Total amount is required and must be greater than 0',
      });
    }

    const discounts = await PointsRedemptionService.getAvailableDiscounts(
      req.user.id,
      totalAmount
    );

    res.json({
      success: true,
      data: discounts,
    });
  } catch (error: any) {
    console.error('Get available discounts error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get available discounts',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

/**
 * Check exclusive event access
 * @route   GET /api/v1/points/exclusive-access/:eventId
 * @access  Private
 */
export const checkExclusiveAccess = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
      });
    }

    const { eventId } = req.params;
    const requiredPoints = parseInt(req.query.requiredPoints as string) || 0;

    if (requiredPoints <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Required points must be greater than 0',
      });
    }

    const access = await PointsRedemptionService.canAccessExclusiveEvent(
      req.user.id,
      requiredPoints
    );

    res.json({
      success: true,
      data: access,
    });
  } catch (error: any) {
    console.error('Check exclusive access error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check exclusive access',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

