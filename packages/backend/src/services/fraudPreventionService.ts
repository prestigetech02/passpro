import pool from '../config/database';
import { validateQRCodeOffline } from './qrCodeService';

/**
 * Check for duplicate ticket usage
 */
export const checkDuplicateUsage = async (
  purchaseId: string,
  scannedAt: Date
): Promise<boolean> => {
  const [rows] = await pool.execute(
    `SELECT id FROM ticket_scans 
     WHERE purchase_id = ? 
     AND status = 'valid' 
     AND scanned_at > DATE_SUB(?, INTERVAL 1 MINUTE)`,
    [purchaseId, scannedAt]
  );

  return Array.isArray(rows) && rows.length > 0;
};

/**
 * Validate ticket with fraud checks
 */
export const validateTicketWithFraudChecks = async (
  qrCodeString: string,
  scannerId: string
): Promise<{
  valid: boolean;
  fraudDetected: boolean;
  reason?: string;
  ticketData?: any;
}> => {
  // Step 1: Offline QR code validation
  const offlineValidation = validateQRCodeOffline(qrCodeString);
  
  if (!offlineValidation.valid || !offlineValidation.data) {
    return {
      valid: false,
      fraudDetected: true,
      reason: offlineValidation.error || 'Invalid QR code',
    };
  }

  const qrData = offlineValidation.data;

  // Step 2: Check for duplicate usage
  const isDuplicate = await checkDuplicateUsage(qrData.purchaseId, new Date());
  
  if (isDuplicate) {
    return {
      valid: false,
      fraudDetected: true,
      reason: 'Ticket already scanned',
    };
  }

  // Step 3: Database validation (online check)
  const [tickets] = await pool.execute(
    `SELECT tp.*, e.id as event_id, e.title as event_title
     FROM ticket_purchases tp
     JOIN events e ON tp.event_id = e.id
     WHERE tp.id = ? AND tp.user_id = ? AND tp.status = 'paid'`,
    [qrData.purchaseId, qrData.userId]
  );

  const ticketArray = tickets as any[];
  
  if (!ticketArray || ticketArray.length === 0) {
    return {
      valid: false,
      fraudDetected: true,
      reason: 'Ticket not found or invalid',
    };
  }

  // Step 4: Record scan
  await pool.execute(
    `INSERT INTO ticket_scans (purchase_id, scanner_id, scanned_at, status)
     VALUES (?, ?, ?, 'valid')`,
    [qrData.purchaseId, scannerId, new Date()]
  );

  return {
    valid: true,
    fraudDetected: false,
    ticketData: ticketArray[0],
  };
};

/**
 * Anti-scalping measures
 */
export const checkScalpingPatterns = async (userId: string): Promise<{
  suspicious: boolean;
  reason?: string;
}> => {
  // Check for multiple purchases in short time
  const [recentPurchases] = await pool.execute(
    `SELECT COUNT(*) as count FROM ticket_purchases
     WHERE user_id = ? 
     AND created_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)`,
    [userId]
  );

  const count = (recentPurchases as any[])[0]?.count || 0;
  
  if (count > 10) {
    return {
      suspicious: true,
      reason: 'Too many purchases in short time',
    };
  }

  return { suspicious: false };
};

