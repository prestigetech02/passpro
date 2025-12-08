import { authenticator } from 'otplib';
import QRCode from 'qrcode';

/**
 * Two-Factor Authentication Service
 * Handles TOTP generation, verification, and QR code generation
 */
export class TwoFactorService {
  /**
   * Generate a new TOTP secret
   */
  static generateSecret(): string {
    return authenticator.generateSecret();
  }

  /**
   * Generate QR code data URL for authenticator app
   */
  static async generateQRCodeDataUrl(
    secret: string,
    email: string,
    serviceName: string = 'PassPro'
  ): Promise<string> {
    const otpauthUrl = authenticator.keyuri(email, serviceName, secret);
    
    try {
      const dataUrl = await QRCode.toDataURL(otpauthUrl);
      return dataUrl;
    } catch (error) {
      throw new Error('Failed to generate QR code');
    }
  }

  /**
   * Generate QR code URI for manual entry
   */
  static generateQRCodeURI(
    secret: string,
    email: string,
    serviceName: string = 'PassPro'
  ): string {
    return authenticator.keyuri(email, serviceName, secret);
  }

  /**
   * Verify a TOTP token
   */
  static verifyToken(secret: string, token: string): boolean {
    try {
      return authenticator.verify({
        token,
        secret,
      });
    } catch (error) {
      return false;
    }
  }

  /**
   * Generate a TOTP token (for testing purposes)
   */
  static generateToken(secret: string): string {
    return authenticator.generate(secret);
  }
}

