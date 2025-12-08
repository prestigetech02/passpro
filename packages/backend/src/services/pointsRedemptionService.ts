import { PointsService } from './pointsService';
import { PointsModel } from '../models/Points';

export interface PointsDiscount {
  pointsRequired: number;
  discountPercentage: number;
  discountAmount?: number; // Fixed amount discount (alternative to percentage)
}

export interface CalculateDiscountData {
  userId: string;
  totalAmount: number;
  pointsToUse: number;
}

export interface ApplyPointsDiscountResult {
  success: boolean;
  discountAmount: number;
  finalAmount: number;
  pointsUsed: number;
  newBalance: number;
}

/**
 * Service for points redemption and discounts
 */
export class PointsRedemptionService {
  // Points to discount conversion rates
  private static readonly DISCOUNT_RATES: PointsDiscount[] = [
    { pointsRequired: 100, discountPercentage: 5 },
    { pointsRequired: 200, discountPercentage: 10 },
    { pointsRequired: 300, discountPercentage: 15 },
    { pointsRequired: 500, discountPercentage: 25 },
  ];

  private static readonly MIN_REDEMPTION = 50;

  /**
   * Calculate discount for given points
   */
  static calculateDiscount(
    points: number,
    totalAmount: number
  ): {
    discountPercentage: number;
    discountAmount: number;
    pointsRequired: number;
  } {
    if (points < this.MIN_REDEMPTION) {
      return {
        discountPercentage: 0,
        discountAmount: 0,
        pointsRequired: 0,
      };
    }

    // Find the best discount rate for the points
    let bestRate: PointsDiscount | null = null;
    for (const rate of this.DISCOUNT_RATES) {
      if (points >= rate.pointsRequired) {
        if (!bestRate || rate.discountPercentage > bestRate.discountPercentage) {
          bestRate = rate;
        }
      }
    }

    if (!bestRate) {
      // Use linear calculation: 100 points = 5%
      const discountPercentage = (points / 100) * 5;
      const discountAmount = (totalAmount * discountPercentage) / 100;
      return {
        discountPercentage: Math.min(discountPercentage, 50), // Max 50% discount
        discountAmount: Math.min(discountAmount, totalAmount * 0.5),
        pointsRequired: points,
      };
    }

    const discountAmount = (totalAmount * bestRate.discountPercentage) / 100;
    return {
      discountPercentage: bestRate.discountPercentage,
      discountAmount,
      pointsRequired: bestRate.pointsRequired,
    };
  }

  /**
   * Apply points discount to a purchase
   */
  static async applyPointsDiscount(
    data: CalculateDiscountData
  ): Promise<ApplyPointsDiscountResult> {
    try {
      // Validate minimum redemption
      if (data.pointsToUse < this.MIN_REDEMPTION) {
        throw new Error(`Minimum redemption is ${this.MIN_REDEMPTION} points`);
      }

      // Get user points balance
      const userPoints = await PointsModel.findByUserId(data.userId);
      if (!userPoints || userPoints.points < data.pointsToUse) {
        throw new Error('Insufficient points balance');
      }

      // Calculate discount
      const discount = this.calculateDiscount(data.pointsToUse, data.totalAmount);

      // Spend points
      const spendResult = await PointsService.spendPoints({
        userId: data.userId,
        points: discount.pointsRequired,
        description: `Redeemed ${discount.pointsRequired} points for ${discount.discountPercentage}% discount`,
      });

      return {
        success: true,
        discountAmount: discount.discountAmount,
        finalAmount: data.totalAmount - discount.discountAmount,
        pointsUsed: discount.pointsRequired,
        newBalance: spendResult.newBalance,
      };
    } catch (error: any) {
      console.error('Error applying points discount:', error);
      throw error;
    }
  }

  /**
   * Get available discount options for user
   */
  static async getAvailableDiscounts(
    userId: string,
    totalAmount: number
  ): Promise<Array<{
    pointsRequired: number;
    discountPercentage: number;
    discountAmount: number;
    available: boolean;
  }>> {
    const userPoints = await PointsModel.findByUserId(userId);
    const availablePoints = userPoints?.points || 0;

    return this.DISCOUNT_RATES.map((rate) => {
      const discountAmount = (totalAmount * rate.discountPercentage) / 100;
      return {
        pointsRequired: rate.pointsRequired,
        discountPercentage: rate.discountPercentage,
        discountAmount,
        available: availablePoints >= rate.pointsRequired,
      };
    });
  }

  /**
   * Validate if user can use points for exclusive event access
   */
  static async canAccessExclusiveEvent(
    userId: string,
    requiredPoints: number
  ): Promise<{
    canAccess: boolean;
    hasEnoughPoints: boolean;
    currentBalance: number;
  }> {
    const userPoints = await PointsModel.findByUserId(userId);
    const currentBalance = userPoints?.points || 0;

    return {
      canAccess: currentBalance >= requiredPoints,
      hasEnoughPoints: currentBalance >= requiredPoints,
      currentBalance,
    };
  }

  /**
   * Use points for exclusive event access
   */
  static async usePointsForExclusiveAccess(
    userId: string,
    requiredPoints: number,
    eventId: string,
    eventTitle: string
  ): Promise<{
    success: boolean;
    newBalance: number;
  }> {
    try {
      const validation = await this.canAccessExclusiveEvent(userId, requiredPoints);
      if (!validation.canAccess) {
        throw new Error('Insufficient points for exclusive event access');
      }

      const result = await PointsService.spendPoints({
        userId,
        points: requiredPoints,
        description: `Used ${requiredPoints} points for exclusive access to ${eventTitle}`,
      });

      return {
        success: true,
        newBalance: result.newBalance,
      };
    } catch (error: any) {
      console.error('Error using points for exclusive access:', error);
      throw error;
    }
  }
}

