import admin from 'firebase-admin';
import { config } from '../config';

// Initialize Firebase Admin
let initialized = false;

export const initializeFCM = () => {
  if (initialized) {
    return;
  }

  try {
    if (config.fcm.serviceAccount) {
      // Initialize with service account object
      admin.initializeApp({
        credential: admin.credential.cert(config.fcm.serviceAccount as admin.ServiceAccount),
      });
    } else if (config.fcm.serviceAccountPath) {
      // Initialize with service account file path
      admin.initializeApp({
        credential: admin.credential.cert(config.fcm.serviceAccountPath),
      });
    } else {
      console.warn('FCM not initialized: No service account provided');
      return;
    }

    initialized = true;
    console.log('✅ FCM initialized successfully');
  } catch (error) {
    console.error('❌ FCM initialization error:', error);
  }
};

/**
 * Convert data object values to strings (FCM requirement)
 */
const stringifyData = (data?: Record<string, any>): Record<string, string> => {
  if (!data) return {};
  const stringData: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== null && value !== undefined) {
      // Convert to string - handle arrays and objects by JSON stringifying
      if (Array.isArray(value) || typeof value === 'object') {
        stringData[key] = JSON.stringify(value);
      } else {
        stringData[key] = String(value);
      }
    }
  }
  return stringData;
};

/**
 * Send push notification to a single device
 */
export const sendNotification = async (
  fcmToken: string,
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<boolean> => {
  if (!initialized) {
    console.error('FCM not initialized');
    return false;
  }

  try {
    // Convert all data values to strings
    const stringData = stringifyData(data);

    const message: admin.messaging.Message = {
      token: fcmToken,
      notification: {
        title,
        body,
      },
      data: stringData,
      android: {
        priority: 'high',
      },
      apns: {
        headers: {
          'apns-priority': '10',
        },
      },
    };

    const response = await admin.messaging().send(message);
    console.log('✅ Notification sent successfully:', response);
    return true;
  } catch (error: any) {
    console.error('❌ Error sending notification:', error);
    
    // Handle invalid token
    if (error.code === 'messaging/invalid-registration-token' || 
        error.code === 'messaging/registration-token-not-registered') {
      // Token is invalid, should be removed from database
      console.warn('Invalid FCM token, should be removed from database');
    }
    
    return false;
  }
};

/**
 * Send push notification to multiple devices
 */
export const sendMulticastNotification = async (
  fcmTokens: string[],
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<{ successCount: number; failureCount: number }> => {
  if (!initialized) {
    console.error('FCM not initialized');
    return { successCount: 0, failureCount: fcmTokens.length };
  }

  if (fcmTokens.length === 0) {
    return { successCount: 0, failureCount: 0 };
  }

  try {
    // Convert all data values to strings
    const stringData = stringifyData(data);

    const message: admin.messaging.MulticastMessage = {
      tokens: fcmTokens,
      notification: {
        title,
        body,
      },
      data: stringData,
      android: {
        priority: 'high',
      },
      apns: {
        headers: {
          'apns-priority': '10',
        },
      },
    };

    const response = await admin.messaging().sendEachForMulticast(message);
    
    console.log(`✅ Sent ${response.successCount} notifications, ${response.failureCount} failed`);
    
    // Handle invalid tokens
    if (response.failureCount > 0) {
      const invalidTokens: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (!resp.success) {
          const error = resp.error;
          if (error?.code === 'messaging/invalid-registration-token' ||
              error?.code === 'messaging/registration-token-not-registered') {
            invalidTokens.push(fcmTokens[idx]);
          }
        }
      });
      
      if (invalidTokens.length > 0) {
        console.warn('Invalid FCM tokens to remove:', invalidTokens);
        // TODO: Remove invalid tokens from database
      }
    }

    return {
      successCount: response.successCount,
      failureCount: response.failureCount,
    };
  } catch (error) {
    console.error('❌ Error sending multicast notification:', error);
    return { successCount: 0, failureCount: fcmTokens.length };
  }
};

/**
 * Send notification to a topic
 */
export const sendTopicNotification = async (
  topic: string,
  title: string,
  body: string,
  data?: Record<string, any>
): Promise<boolean> => {
  if (!initialized) {
    console.error('FCM not initialized');
    return false;
  }

  try {
    // Convert all data values to strings
    const stringData = stringifyData(data);

    const message: admin.messaging.Message = {
      topic,
      notification: {
        title,
        body,
      },
      data: stringData,
    };

    const response = await admin.messaging().send(message);
    console.log('✅ Topic notification sent successfully:', response);
    return true;
  } catch (error) {
    console.error('❌ Error sending topic notification:', error);
    return false;
  }
};

/**
 * Subscribe device to a topic
 */
export const subscribeToTopic = async (
  fcmTokens: string | string[],
  topic: string
): Promise<boolean> => {
  if (!initialized) {
    console.error('FCM not initialized');
    return false;
  }

  try {
    const tokens = Array.isArray(fcmTokens) ? fcmTokens : [fcmTokens];
    const response = await admin.messaging().subscribeToTopic(tokens, topic);
    console.log(`✅ Subscribed ${response.successCount} tokens to topic: ${topic}`);
    return response.successCount > 0;
  } catch (error) {
    console.error('❌ Error subscribing to topic:', error);
    return false;
  }
};

/**
 * Unsubscribe device from a topic
 */
export const unsubscribeFromTopic = async (
  fcmTokens: string | string[],
  topic: string
): Promise<boolean> => {
  if (!initialized) {
    console.error('FCM not initialized');
    return false;
  }

  try {
    const tokens = Array.isArray(fcmTokens) ? fcmTokens : [fcmTokens];
    const response = await admin.messaging().unsubscribeFromTopic(tokens, topic);
    console.log(`✅ Unsubscribed ${response.successCount} tokens from topic: ${topic}`);
    return response.successCount > 0;
  } catch (error) {
    console.error('❌ Error unsubscribing from topic:', error);
    return false;
  }
};

