import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3000'),
    env: process.env.NODE_ENV || 'development',
    apiVersion: process.env.API_VERSION || 'v1',
  },
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'passpro_db',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    refreshSecret: process.env.JWT_REFRESH_SECRET || '',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },
  oauth: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    },
    apple: {
      clientId: process.env.APPLE_CLIENT_ID || '',
      clientSecret: process.env.APPLE_CLIENT_SECRET || '',
    },
  },
  flutterwave: {
    publicKey: process.env.FLW_PUBLIC_KEY || '',
    secretKey: process.env.FLW_SECRET_KEY || '',
    encryptionKey: process.env.FLW_ENCRYPTION_KEY || '',
  },
  paystack: {
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || '',
    secretKey: process.env.PAYSTACK_SECRET_KEY || '',
  },
  fcm: {
    serviceAccountPath: process.env.FCM_SERVICE_ACCOUNT_PATH || '',
    serviceAccount: process.env.FCM_SERVICE_ACCOUNT ? JSON.parse(process.env.FCM_SERVICE_ACCOUNT) : null,
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  email: {
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER || '',
      pass: process.env.EMAIL_PASSWORD || '',
    },
    fromEmail: process.env.EMAIL_FROM || '',
    fromName: process.env.EMAIL_FROM_NAME || 'Passpro',
  },
  qrCode: {
    expiryMinutes: parseInt(process.env.QR_CODE_EXPIRY_MINUTES || '5'),
    refreshInterval: parseInt(process.env.QR_CODE_REFRESH_INTERVAL || '300000'),
  },
  business: {
    commissionRate: parseFloat(process.env.COMMISSION_RATE || '0.05'),
    featuredEventPrice: parseFloat(process.env.FEATURED_EVENT_PRICE || '50000'),
  },
  maps: {
    googleApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  },
  rideSharing: {
    uberApiKey: process.env.UBER_API_KEY || '',
    boltApiKey: process.env.BOLT_API_KEY || '',
  },
  frontend: {
    adminUrl: process.env.ADMIN_FRONTEND_URL || 'http://localhost:3001',
    mobileAppUrl: process.env.MOBILE_APP_URL || 'http://localhost:3002',
  },
  smartsms: {
    token: process.env.SMARTSMS_TOKEN || '',
    senderId: process.env.SMARTSMS_SENDER_ID || '',
    baseUrl: process.env.SMARTSMS_BASE_URL || 'https://app.smartsmssolutions.com/io/api/client/v1',
    smsApiUrl: process.env.SMARTSMS_SMS_API_URL || 'https://api.smartsmssolutions.com/sms/api.php', // For SMS sending
  },
  wallet: {
    minWithdrawalAmount: parseFloat(process.env.MIN_WITHDRAWAL_AMOUNT || '1000'),
    withdrawalFeePercentage: parseFloat(process.env.WITHDRAWAL_FEE_PERCENTAGE || '2'),
  },
};

