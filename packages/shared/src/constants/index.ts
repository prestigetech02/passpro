// Shared constants

export const USER_ROLES = {
  ATTENDEE: 'attendee',
  ORGANIZER: 'organizer',
  ADMIN: 'admin',
} as const;

export const EVENT_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
} as const;

export const TICKET_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
} as const;

export const CHAT_ROOM_TYPES = {
  PUBLIC: 'public',
  PRIVATE: 'private',
} as const;

export const MESSAGE_TYPES = {
  TEXT: 'text',
  IMAGE: 'image',
  FILE: 'file',
} as const;

export const NOTIFICATION_TYPES = {
  EVENT_REMINDER: 'event_reminder',
  TICKET_PURCHASED: 'ticket_purchased',
  TICKET_SOLD: 'ticket_sold', // For organizers when someone buys tickets
  EVENT_UPDATED: 'event_updated',
  NEW_MESSAGE: 'new_message',
  FOLLOW: 'follow',
  ACHIEVEMENT: 'achievement',
} as const;

export const QR_CODE_EXPIRY_MINUTES = 5; // Dynamic QR code refresh interval

export const GAMIFICATION = {
  POINTS_PER_TICKET: 10,
  POINTS_PER_EVENT_CREATE: 50,
  POINTS_PER_REFERRAL: 25,
  LEVEL_UP_THRESHOLD: 100,
} as const;

