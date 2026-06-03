/**
 * Centralized API Base URL configuration
 * 
 * This utility automatically detects the environment and sets the correct API base URL:
 * - Production: Uses production API URL
 * - Development (localhost): Uses localhost:8000
 * - Development (network access): Uses the same hostname with port 8000
 * 
 * This allows the app to work correctly when accessed from other devices on the network
 * via the public IP address.
 */

export const getApiBaseUrl = (): string => {
  // Production mode - use production API
  if (import.meta.env.PROD) {
    return 'https://api.passproafrica.com.ng/api/v1'
  }
  
  // Check for environment variable override (useful for custom configurations)
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL
  }
  
  // Development mode - detect if accessing via localhost or network IP
  const hostname = window.location.hostname
  
  // If accessing from localhost/127.0.0.1, use localhost for API
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:8000/api/v1'
  }
  
  // If accessing from network IP (e.g., 192.168.1.100:3001), use that IP for API
  // This allows other devices on the network to connect to the backend
  return `http://${hostname}:8000/api/v1`
}

// Export the configured API base URL
export const API_BASE_URL = getApiBaseUrl()

