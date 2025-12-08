import { aggregateDailyAnalytics } from '../services/analyticsService';

/**
 * Daily analytics aggregation job
 * Should be run daily at midnight (or configured time)
 * Aggregates previous day's analytics events into daily summaries
 */
export const runDailyAnalyticsAggregation = async (): Promise<void> => {
  try {
    console.log('🔄 Starting daily analytics aggregation...');
    
    // Aggregate yesterday's data (default)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);
    
    await aggregateDailyAnalytics(yesterday);
    
    console.log('✅ Daily analytics aggregation completed');
  } catch (error) {
    console.error('❌ Error in daily analytics aggregation:', error);
    throw error;
  }
};

/**
 * Run analytics aggregation for a specific date
 * Useful for backfilling or fixing data
 */
export const runAnalyticsAggregationForDate = async (date: Date): Promise<void> => {
  try {
    console.log(`🔄 Starting analytics aggregation for ${date.toISOString().split('T')[0]}...`);
    
    await aggregateDailyAnalytics(date);
    
    console.log(`✅ Analytics aggregation completed for ${date.toISOString().split('T')[0]}`);
  } catch (error) {
    console.error('❌ Error in analytics aggregation:', error);
    throw error;
  }
};


