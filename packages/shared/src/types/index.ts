// Shared TypeScript types and interfaces

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'attendee' | 'organizer' | 'admin';
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Event {
  id: string;
  title: string;
  description: string;
  organizerId: string;
  venue: string;
  location: {
    latitude: number;
    longitude: number;
    address: string;
    city: string;
    state: string;
    country: string;
  };
  startDate: Date;
  endDate: Date;
  imageUrl?: string;
  category: string;
  tags: string[];
  isFeatured: boolean;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  createdAt: Date;
  updatedAt: Date;
}

export interface Ticket {
  id: string;
  eventId: string;
  type: string;
  price: number;
  quantity: number;
  available: number;
  description?: string;
  saleStartDate: Date;
  saleEndDate: Date;
}

export interface TicketPurchase {
  id: string;
  userId: string;
  eventId: string;
  ticketId: string;
  quantity: number;
  totalAmount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  qrCode: string;
  qrCodeExpiry: Date;
  transactionId: string;
  createdAt: Date;
}

export interface GroupTicket {
  id: string;
  purchaseId: string;
  groupId: string;
  ticketPurchases: string[];
  createdBy: string;
  createdAt: Date;
}

export interface ChatRoom {
  id: string;
  eventId: string;
  name: string;
  type: 'public' | 'private';
  createdAt: Date;
}

export interface Message {
  id: string;
  chatRoomId: string;
  userId: string;
  content: string;
  type: 'text' | 'image' | 'file';
  createdAt: Date;
}

export interface Follow {
  id: string;
  followerId: string;
  followingId: string;
  type: 'organizer' | 'attendee';
  createdAt: Date;
}

export interface Gamification {
  userId: string;
  points: number;
  level: number;
  badges: string[];
  achievements: string[];
  lastUpdated: Date;
}

export interface RideShare {
  id: string;
  eventId: string;
  userId: string;
  type: 'driver' | 'passenger';
  availableSeats?: number;
  pickupLocation: {
    latitude: number;
    longitude: number;
    address: string;
  };
  createdAt: Date;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, any>;
  read: boolean;
  createdAt: Date;
}

export type PaymentProvider = 'flutterwave' | 'paystack';

export interface PaymentInitRequest {
  provider: PaymentProvider;
  amount: number;
  email: string;
  currency?: string;
  reference?: string;
  metadata?: Record<string, any>;
  callbackUrl?: string;
}

export interface PaymentInitResponse {
  success: boolean;
  provider: PaymentProvider;
  authorizationUrl?: string;
  accessCode?: string;
  reference: string;
  message?: string;
}

export interface PaymentVerifyResponse {
  success: boolean;
  provider: PaymentProvider;
  status: 'success' | 'failed' | 'pending';
  amount: number;
  currency: string;
  reference: string;
  transactionId?: string;
  customer?: {
    email: string;
    name?: string;
  };
  metadata?: Record<string, any>;
  message?: string;
}

