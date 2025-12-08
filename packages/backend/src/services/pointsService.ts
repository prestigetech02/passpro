import { PointsModel } from '../models/Points';
import { PointsTransactionModel, CreateTransactionData } from '../models/PointsTransaction';

export interface AwardPointsData {
  userId: string;
  points: number;
  sourceType: string;
  sourceId?: string;
  description?: string;
  expiresInMonths?: number; // Points expiration in months (null = never expires)
}

export interface SpendPointsData {
  userId: string;
  points: number;
  description: string;
}

/**
 * Service for managing user points
 */
export class PointsService {
  /**
   * Award points to a user
   */
  static async awardPoints(data: AwardPointsData): Promise<{
    success: boolean;
    newBalance: number;
    transactionId?: string;
  }> {
    try {
      // Validate points
      if (data.points <= 0) {
        throw new Error('Points must be greater than 0');
      }

      // Get current points balance
      const currentPoints = await PointsModel.findByUserId(data.userId);
      if (!currentPoints) {
        await PointsModel.createOrInitialize(data.userId);
      }

      // Calculate expiration date if provided
      let expiresAt: Date | undefined;
      if (data.expiresInMonths) {
        expiresAt = new Date();
        expiresAt.setMonth(expiresAt.getMonth() + data.expiresInMonths);
      }

      // Create transaction record
      const transaction = await PointsTransactionModel.create({
        user_id: data.userId,
        points: data.points,
        transaction_type: 'earned',
        source_type: data.sourceType,
        source_id: data.sourceId,
        description: data.description || `Earned ${data.points} points`,
        expires_at: expiresAt,
      });

      // Update user points balance
      const updatedPoints = await PointsModel.updatePoints(
        data.userId,
        data.points,
        true // Update lifetime points
      );

      return {
        success: true,
        newBalance: updatedPoints.points,
        transactionId: transaction.id,
      };
    } catch (error: any) {
      console.error('Error awarding points:', error);
      throw error;
    }
  }

  /**
   * Spend points (deduct from balance)
   */
  static async spendPoints(data: SpendPointsData): Promise<{
    success: boolean;
    newBalance: number;
    transactionId?: string;
  }> {
    try {
      // Validate points
      if (data.points <= 0) {
        throw new Error('Points must be greater than 0');
      }

      // Get current points balance
      const currentPoints = await PointsModel.findByUserId(data.userId);
      if (!currentPoints) {
        throw new Error('User has no points balance');
      }

      // Check if user has enough points
      if (currentPoints.points < data.points) {
        throw new Error('Insufficient points balance');
      }

      // Create transaction record
      const transaction = await PointsTransactionModel.create({
        user_id: data.userId,
        points: -data.points, // Negative for spending
        transaction_type: 'spent',
        source_type: 'redemption',
        description: data.description,
      });

      // Update user points balance
      const updatedPoints = await PointsModel.updatePoints(
        data.userId,
        -data.points, // Negative delta
        false // Don't update lifetime points
      );

      return {
        success: true,
        newBalance: updatedPoints.points,
        transactionId: transaction.id,
      };
    } catch (error: any) {
      console.error('Error spending points:', error);
      throw error;
    }
  }

  /**
   * Get user points balance
   */
  static async getPointsBalance(userId: string): Promise<{
    points: number;
    lifetimePoints: number;
    expiringSoon: number;
  }> {
    const userPoints = await PointsModel.findByUserId(userId);
    if (!userPoints) {
      await PointsModel.createOrInitialize(userId);
      return {
        points: 0,
        lifetimePoints: 0,
        expiringSoon: 0,
      };
    }

    // Calculate expiring points
    const expiringTransactions = await PointsTransactionModel.findExpiringPoints(
      userId,
      30
    );
    const expiringPoints = expiringTransactions.reduce(
      (sum, t) => sum + t.points,
      0
    );

    return {
      points: userPoints.points,
      lifetimePoints: userPoints.lifetime_points,
      expiringSoon: expiringPoints,
    };
  }

  /**
   * Get points transaction history
   */
  static async getPointsHistory(
    userId: string,
    limit: number = 50,
    offset: number = 0,
    transactionType?: string
  ) {
    const transactions = await PointsTransactionModel.findByUserId(
      userId,
      limit,
      offset,
      transactionType
    );

    return {
      transactions,
      total: transactions.length,
      limit,
      offset,
    };
  }

  /**
   * Get expiring points
   */
  static async getExpiringPoints(userId: string, days: number = 30) {
    const transactions = await PointsTransactionModel.findExpiringPoints(
      userId,
      days
    );
    const totalExpiring = transactions.reduce(
      (sum, t) => sum + t.points,
      0
    );

    return {
      transactions,
      totalExpiring,
      days,
    };
  }
}

