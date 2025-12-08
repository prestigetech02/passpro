import pool from '../config/database';
import { UserModel } from '../models/User';
import { ContactModel } from '../models/Contact';
import { calculateDistance, isWithinRadius, Coordinates } from './proximityService';
import { sendUserNotification, sendBulkNotification } from './notificationService';
import { NOTIFICATION_TYPES } from '@passpro/shared';

// Proximity notification types (add to shared package if not exists)
const PROXIMITY_NOTIFICATION_TYPES = {
  EVENT_LISTED_NEARBY: 'EVENT_LISTED_NEARBY',
  CONTACT_ATTENDING_EVENT: 'CONTACT_ATTENDING_EVENT',
  CONTACT_BOUGHT_TICKET: 'CONTACT_BOUGHT_TICKET',
  USER_ATTENDING_SAME_EVENT: 'USER_ATTENDING_SAME_EVENT',
};

// Default radius for proximity notifications (in kilometers)
const DEFAULT_PROXIMITY_RADIUS = 10; // 10km

/**
 * Find users within radius of a given location
 */
async function findNearbyUsers(
  center: Coordinates,
  radiusInKm: number = DEFAULT_PROXIMITY_RADIUS,
  excludeUserId?: string
): Promise<Array<{ id: string; name: string; avatar?: string; distance: number }>> {
  try {
    // Get all users with location sharing enabled
    const [users] = await pool.execute(
      `SELECT id, name, avatar, location_latitude, location_longitude 
       FROM users 
       WHERE location_sharing_enabled = TRUE 
       AND location_latitude IS NOT NULL 
       AND location_longitude IS NOT NULL
       ${excludeUserId ? 'AND id != ?' : ''}`,
      excludeUserId ? [excludeUserId] : []
    );

    const userArray = users as any[];
    const nearbyUsers: Array<{ id: string; name: string; avatar?: string; distance: number }> = [];

    for (const user of userArray) {
      const userCoord: Coordinates = {
        latitude: user.location_latitude,
        longitude: user.location_longitude,
      };

      if (isWithinRadius(center, userCoord, radiusInKm)) {
        const distance = calculateDistance(center, userCoord);
        nearbyUsers.push({
          id: user.id,
          name: user.name,
          avatar: user.avatar,
          distance: distance.distance,
        });
      }
    }

    return nearbyUsers;
  } catch (error) {
    console.error('Error finding nearby users:', error);
    return [];
  }
}

/**
 * Check if a proximity notification was already sent (deduplication)
 */
async function wasNotificationSent(
  userId: string,
  type: string,
  referenceId: string // event_id or ticket_purchase_id
): Promise<boolean> {
  try {
    const [rows] = await pool.execute(
      `SELECT id FROM proximity_notifications 
       WHERE user_id = ? AND notification_type = ? AND reference_id = ?`,
      [userId, type, referenceId]
    );
    const notifications = rows as any[];
    return notifications.length > 0;
  } catch (error) {
    // If table doesn't exist yet, return false
    return false;
  }
}

/**
 * Mark proximity notification as sent
 */
async function markNotificationSent(
  userId: string,
  type: string,
  referenceId: string
): Promise<void> {
  try {
    await pool.execute(
      `INSERT INTO proximity_notifications (id, user_id, notification_type, reference_id, created_at)
       VALUES (UUID(), ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE created_at = NOW()`,
      [userId, type, referenceId]
    );
  } catch (error) {
    // If table doesn't exist, just log (migration will create it)
    console.error('Error marking notification sent:', error);
  }
}

/**
 * Notify nearby users about a new event
 */
export async function notifyNearbyUsersAboutEvent(
  eventId: string,
  eventName: string,
  eventLocation: Coordinates,
  organizerName: string,
  radiusInKm: number = DEFAULT_PROXIMITY_RADIUS
): Promise<{ notifiedCount: number }> {
  try {
    const nearbyUsers = await findNearbyUsers(eventLocation, radiusInKm);

    if (nearbyUsers.length === 0) {
      return { notifiedCount: 0 };
    }

    const userIdsToNotify: string[] = [];
    const notifications: Array<Promise<boolean>> = [];

    for (const user of nearbyUsers) {
      // Check if notification was already sent
      const alreadySent = await wasNotificationSent(
        user.id,
        PROXIMITY_NOTIFICATION_TYPES.EVENT_LISTED_NEARBY,
        eventId
      );

      if (!alreadySent) {
        userIdsToNotify.push(user.id);
        const distanceKm = (user.distance / 1000).toFixed(1);
        
        notifications.push(
          sendUserNotification(
            user.id,
            PROXIMITY_NOTIFICATION_TYPES.EVENT_LISTED_NEARBY,
            'New Event Near You! 🎉',
            `${eventName} by ${organizerName} is happening ${distanceKm}km away`,
            {
              eventId,
              eventName,
              organizerName,
              distance: user.distance,
              type: PROXIMITY_NOTIFICATION_TYPES.EVENT_LISTED_NEARBY,
            }
          )
        );

        // Mark as sent
        await markNotificationSent(
          user.id,
          PROXIMITY_NOTIFICATION_TYPES.EVENT_LISTED_NEARBY,
          eventId
        );
      }
    }

    // Wait for all notifications to be sent
    await Promise.all(notifications);

    return { notifiedCount: userIdsToNotify.length };
  } catch (error) {
    console.error('Error notifying nearby users about event:', error);
    return { notifiedCount: 0 };
  }
}

/**
 * Notify nearby users who are attending the same event
 */
export async function notifyNearbyUsersAttendingSameEvent(
  eventId: string,
  eventName: string,
  purchaserId: string,
  purchaserLocation: Coordinates,
  radiusInKm: number = DEFAULT_PROXIMITY_RADIUS
): Promise<{ notifiedCount: number }> {
  try {
    // Find nearby users
    const nearbyUsers = await findNearbyUsers(
      purchaserLocation,
      radiusInKm,
      purchaserId
    );

    if (nearbyUsers.length === 0) {
      return { notifiedCount: 0 };
    }

    // Check which nearby users have tickets for this event
    const nearbyUserIds = nearbyUsers.map(u => u.id);
    const placeholders = nearbyUserIds.map(() => '?').join(',');
    
    const [ticketPurchases] = await pool.execute(
      `SELECT DISTINCT user_id 
       FROM ticket_purchases 
       WHERE user_id IN (${placeholders}) 
       AND event_id = ? 
       AND status = 'paid'`,
      [...nearbyUserIds, eventId]
    );

    const purchases = ticketPurchases as any[];
    const attendingUserIds = purchases.map(p => p.user_id);
    
    // Filter nearby users to only those attending
    const attendingNearbyUsers = nearbyUsers.filter(u => 
      attendingUserIds.includes(u.id)
    );

    if (attendingNearbyUsers.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get purchaser info
    const purchaser = await UserModel.findById(purchaserId);
    if (!purchaser) {
      return { notifiedCount: 0 };
    }

    const notifications: Array<Promise<boolean>> = [];

    for (const user of attendingNearbyUsers) {
      // Check if notification was already sent
      const alreadySent = await wasNotificationSent(
        user.id,
        PROXIMITY_NOTIFICATION_TYPES.USER_ATTENDING_SAME_EVENT,
        `${eventId}_${purchaserId}`
      );

      if (!alreadySent) {
        const distanceKm = (user.distance / 1000).toFixed(1);
        
        notifications.push(
          sendUserNotification(
            user.id,
            PROXIMITY_NOTIFICATION_TYPES.USER_ATTENDING_SAME_EVENT,
            'Someone is attending nearby! 👋',
            `${purchaser.name} is attending ${eventName} and is ${distanceKm}km away`,
            {
              eventId,
              eventName,
              purchaserId,
              purchaserName: purchaser.name,
              distance: user.distance,
              type: PROXIMITY_NOTIFICATION_TYPES.USER_ATTENDING_SAME_EVENT,
            }
          )
        );

        await markNotificationSent(
          user.id,
          PROXIMITY_NOTIFICATION_TYPES.USER_ATTENDING_SAME_EVENT,
          `${eventId}_${purchaserId}`
        );
      }
    }

    await Promise.all(notifications);

    return { notifiedCount: attendingNearbyUsers.length };
  } catch (error) {
    console.error('Error notifying nearby users attending same event:', error);
    return { notifiedCount: 0 };
  }
}

/**
 * Notify contacts who are nearby about ticket purchase
 */
export async function notifyNearbyContactsAboutTicketPurchase(
  eventId: string,
  eventName: string,
  purchaserId: string,
  purchaserLocation: Coordinates,
  radiusInKm: number = DEFAULT_PROXIMITY_RADIUS
): Promise<{ notifiedCount: number }> {
  try {
    // Get purchaser's matched contacts
    const matchedContacts = await ContactModel.findMatchedContacts(purchaserId);

    if (matchedContacts.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get locations of matched contacts
    const contactUserIds = matchedContacts
      .map(c => c.matched_user_id)
      .filter((id): id is string => id !== undefined);

    if (contactUserIds.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get contacts with location sharing enabled
    const placeholders = contactUserIds.map(() => '?').join(',');
    const [contacts] = await pool.execute(
      `SELECT id, name, avatar, location_latitude, location_longitude 
       FROM users 
       WHERE id IN (${placeholders}) 
       AND location_sharing_enabled = TRUE 
       AND location_latitude IS NOT NULL 
       AND location_longitude IS NOT NULL`,
      contactUserIds
    );

    const contactArray = contacts as any[];
    const nearbyContacts: Array<{ 
      id: string; 
      name: string; 
      contactName?: string;
      distance: number;
    }> = [];

    for (const contact of contactArray) {
      const contactCoord: Coordinates = {
        latitude: contact.location_latitude,
        longitude: contact.location_longitude,
      };

      if (isWithinRadius(purchaserLocation, contactCoord, radiusInKm)) {
        const distance = calculateDistance(purchaserLocation, contactCoord);
        const matchedContact = matchedContacts.find(c => c.matched_user_id === contact.id);
        
        nearbyContacts.push({
          id: contact.id,
          name: contact.name,
          contactName: matchedContact?.contact_name,
          distance: distance.distance,
        });
      }
    }

    if (nearbyContacts.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get purchaser info
    const purchaser = await UserModel.findById(purchaserId);
    if (!purchaser) {
      return { notifiedCount: 0 };
    }

    const notifications: Array<Promise<boolean>> = [];

    for (const contact of nearbyContacts) {
      // Check if notification was already sent
      const alreadySent = await wasNotificationSent(
        contact.id,
        PROXIMITY_NOTIFICATION_TYPES.CONTACT_BOUGHT_TICKET,
        `${eventId}_${purchaserId}`
      );

      if (!alreadySent) {
        const distanceKm = (contact.distance / 1000).toFixed(1);
        const contactName = contact.contactName || contact.name;
        
        notifications.push(
          sendUserNotification(
            contact.id,
            PROXIMITY_NOTIFICATION_TYPES.CONTACT_BOUGHT_TICKET,
            'Your contact got a ticket! 🎫',
            `${contactName} just got a ticket for ${eventName} and is ${distanceKm}km away`,
            {
              eventId,
              eventName,
              purchaserId,
              purchaserName: purchaser.name,
              contactName,
              distance: contact.distance,
              type: PROXIMITY_NOTIFICATION_TYPES.CONTACT_BOUGHT_TICKET,
            }
          )
        );

        await markNotificationSent(
          contact.id,
          PROXIMITY_NOTIFICATION_TYPES.CONTACT_BOUGHT_TICKET,
          `${eventId}_${purchaserId}`
        );
      }
    }

    await Promise.all(notifications);

    return { notifiedCount: nearbyContacts.length };
  } catch (error) {
    console.error('Error notifying nearby contacts about ticket purchase:', error);
    return { notifiedCount: 0 };
  }
}

/**
 * Notify contacts who are attending the same event
 */
export async function notifyContactsAttendingSameEvent(
  eventId: string,
  eventName: string,
  userId: string,
  userLocation: Coordinates,
  radiusInKm: number = DEFAULT_PROXIMITY_RADIUS
): Promise<{ notifiedCount: number }> {
  try {
    // Get user's matched contacts
    const matchedContacts = await ContactModel.findMatchedContacts(userId);

    if (matchedContacts.length === 0) {
      return { notifiedCount: 0 };
    }

    // Check which contacts have tickets for this event
    const contactUserIds = matchedContacts
      .map(c => c.matched_user_id)
      .filter((id): id is string => id !== undefined);

    if (contactUserIds.length === 0) {
      return { notifiedCount: 0 };
    }

    const placeholders = contactUserIds.map(() => '?').join(',');
    const [ticketPurchases] = await pool.execute(
      `SELECT DISTINCT user_id 
       FROM ticket_purchases 
       WHERE user_id IN (${placeholders}) 
       AND event_id = ? 
       AND status = 'paid'`,
      [...contactUserIds, eventId]
    );

    const purchases = ticketPurchases as any[];
    const attendingContactIds = purchases.map(p => p.user_id);

    if (attendingContactIds.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get locations of attending contacts
    const attendingPlaceholders = attendingContactIds.map(() => '?').join(',');
    const [contacts] = await pool.execute(
      `SELECT id, name, avatar, location_latitude, location_longitude 
       FROM users 
       WHERE id IN (${attendingPlaceholders}) 
       AND location_sharing_enabled = TRUE 
       AND location_latitude IS NOT NULL 
       AND location_longitude IS NOT NULL`,
      attendingContactIds
    );

    const contactArray = contacts as any[];
    const nearbyAttendingContacts: Array<{ 
      id: string; 
      name: string; 
      contactName?: string;
      distance: number;
    }> = [];

    for (const contact of contactArray) {
      const contactCoord: Coordinates = {
        latitude: contact.location_latitude,
        longitude: contact.location_longitude,
      };

      if (isWithinRadius(userLocation, contactCoord, radiusInKm)) {
        const distance = calculateDistance(userLocation, contactCoord);
        const matchedContact = matchedContacts.find(c => c.matched_user_id === contact.id);
        
        nearbyAttendingContacts.push({
          id: contact.id,
          name: contact.name,
          contactName: matchedContact?.contact_name,
          distance: distance.distance,
        });
      }
    }

    if (nearbyAttendingContacts.length === 0) {
      return { notifiedCount: 0 };
    }

    // Get user info
    const user = await UserModel.findById(userId);
    if (!user) {
      return { notifiedCount: 0 };
    }

    const notifications: Array<Promise<boolean>> = [];

    for (const contact of nearbyAttendingContacts) {
      // Check if notification was already sent
      const alreadySent = await wasNotificationSent(
        contact.id,
        PROXIMITY_NOTIFICATION_TYPES.CONTACT_ATTENDING_EVENT,
        `${eventId}_${userId}`
      );

      if (!alreadySent) {
        const distanceKm = (contact.distance / 1000).toFixed(1);
        const contactName = contact.contactName || contact.name;
        
        notifications.push(
          sendUserNotification(
            contact.id,
            PROXIMITY_NOTIFICATION_TYPES.CONTACT_ATTENDING_EVENT,
            'Your contact is attending! 👥',
            `${contactName} is attending ${eventName} and is ${distanceKm}km away`,
            {
              eventId,
              eventName,
              userId,
              userName: user.name,
              contactName,
              distance: contact.distance,
              type: PROXIMITY_NOTIFICATION_TYPES.CONTACT_ATTENDING_EVENT,
            }
          )
        );

        await markNotificationSent(
          contact.id,
          PROXIMITY_NOTIFICATION_TYPES.CONTACT_ATTENDING_EVENT,
          `${eventId}_${userId}`
        );
      }
    }

    await Promise.all(notifications);

    return { notifiedCount: nearbyAttendingContacts.length };
  } catch (error) {
    console.error('Error notifying contacts attending same event:', error);
    return { notifiedCount: 0 };
  }
}

