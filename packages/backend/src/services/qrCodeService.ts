import QRCode from 'qrcode';
import crypto from 'crypto';
import { config } from '../config';
import { generateQRCodeData, serializeQRCodeData, QRCodeData } from '@passpro/shared';

/**
 * Generate dynamic QR code for ticket with auto-refresh capability
 */
export const generateTicketQRCode = async (
  ticketPurchase: {
    ticketId: string;
    purchaseId: string;
    eventId: string;
    userId: string;
  }
): Promise<{ qrCodeDataUrl: string; qrCodeData: QRCodeData; expiry: Date }> => {
  const qrData = generateQRCodeData(ticketPurchase);
  const serializedData = serializeQRCodeData(qrData);
  
  // Add signature for offline validation
  const signature = crypto
    .createHmac('sha256', config.jwt.secret)
    .update(serializedData)
    .digest('hex');
  
  const signedData = {
    ...qrData,
    signature,
  };

  const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(signedData), {
    errorCorrectionLevel: 'H',
    type: 'image/png',
    width: 300,
  });

  const expiry = new Date(qrData.timestamp + config.qrCode.refreshInterval);

  return {
    qrCodeDataUrl,
    qrCodeData: qrData,
    expiry,
  };
};

/**
 * Validate QR code offline (without database check)
 */
export const validateQRCodeOffline = (qrCodeString: string): {
  valid: boolean;
  data?: QRCodeData;
  error?: string;
} => {
  try {
    const qrData = JSON.parse(qrCodeString) as QRCodeData & { signature?: string };
    
    if (!qrData.signature) {
      return { valid: false, error: 'Missing signature' };
    }

    // Verify signature
    const { signature, ...data } = qrData;
    const serializedData = serializeQRCodeData(data as QRCodeData);
    const expectedSignature = crypto
      .createHmac('sha256', config.jwt.secret)
      .update(serializedData)
      .digest('hex');

    if (signature !== expectedSignature) {
      return { valid: false, error: 'Invalid signature' };
    }

    // Check expiry
    const expiryTime = qrData.timestamp + config.qrCode.refreshInterval;
    if (Date.now() > expiryTime) {
      return { valid: false, error: 'QR code expired' };
    }

    return { valid: true, data: qrData as QRCodeData };
  } catch (error) {
    return { valid: false, error: 'Invalid QR code format' };
  }
};

/**
 * Refresh QR code (generate new one with updated timestamp)
 */
export const refreshQRCode = async (
  existingQRData: QRCodeData
): Promise<{ qrCodeDataUrl: string; qrCodeData: QRCodeData; expiry: Date }> => {
  return generateTicketQRCode({
    ticketId: existingQRData.ticketId,
    purchaseId: existingQRData.purchaseId,
    eventId: existingQRData.eventId,
    userId: existingQRData.userId,
  });
};

