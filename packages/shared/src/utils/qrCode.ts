// QR Code utilities for fraud prevention

export interface QRCodeData {
  ticketId: string;
  purchaseId: string;
  eventId: string;
  userId: string;
  timestamp: number;
  nonce: string;
}

/**
 * Generate QR code data with timestamp and nonce for dynamic refresh
 */
export const generateQRCodeData = (ticketPurchase: {
  ticketId: string;
  purchaseId: string;
  eventId: string;
  userId: string;
}): QRCodeData => {
  return {
    ...ticketPurchase,
    timestamp: Date.now(),
    nonce: Math.random().toString(36).substring(2, 15),
  };
};

/**
 * Validate QR code expiry (for dynamic refresh)
 */
export const isQRCodeExpired = (qrData: QRCodeData, expiryMinutes: number = 5): boolean => {
  const expiryTime = qrData.timestamp + expiryMinutes * 60 * 1000;
  return Date.now() > expiryTime;
};

/**
 * Serialize QR code data for encoding
 */
export const serializeQRCodeData = (data: QRCodeData): string => {
  return JSON.stringify(data);
};

/**
 * Deserialize QR code data from string
 */
export const deserializeQRCodeData = (dataString: string): QRCodeData | null => {
  try {
    return JSON.parse(dataString) as QRCodeData;
  } catch {
    return null;
  }
};

