// Import centralized API configuration
import { API_BASE_URL } from '../utils/apiConfig'

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  name: string
  role: 'organizer' | 'attendee'
  phone?: string
}

export interface AuthResponse {
  success: boolean
  message?: string
  data?: {
    user: {
      id: string
      email: string
      name: string
      role: string
    }
    accessToken: string
    refreshToken: string
  }
  errors?: Array<{ msg: string; param: string }>
}

export interface ForgotPasswordRequest {
  email: string
}

export interface VerifyOtpRequest {
  email: string
  otp: string
  purpose: 'forgot-password' | 'verify-email'
}

export interface ResetPasswordRequest {
  email: string
  otp: string
  newPassword: string
}

export interface ResendOtpRequest {
  email: string
  purpose: 'forgot-password' | 'verify-email'
}

/**
 * Login user
 */
export const login = async (credentials: LoginRequest): Promise<AuthResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Login failed',
        errors: data.errors,
      }
    }

    // Store tokens in localStorage
    if (data.data?.accessToken) {
      localStorage.setItem('accessToken', data.data.accessToken)
      localStorage.setItem('refreshToken', data.data.refreshToken)
      localStorage.setItem('user', JSON.stringify(data.data.user))
    }

    return {
      success: true,
      message: data.message || 'Login successful',
      data: data.data,
    }
  } catch (error) {
    console.error('Login error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Register new user
 */
export const register = async (userData: RegisterRequest): Promise<AuthResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Registration failed',
        errors: data.errors,
      }
    }

    // Store tokens in localStorage
    if (data.data?.accessToken) {
      localStorage.setItem('accessToken', data.data.accessToken)
      localStorage.setItem('refreshToken', data.data.refreshToken)
      localStorage.setItem('user', JSON.stringify(data.data.user))
    }

    return {
      success: true,
      message: data.message || 'Registration successful',
      data: data.data,
    }
  } catch (error) {
    console.error('Registration error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Request password reset (sends OTP)
 */
export const forgotPassword = async (request: ForgotPasswordRequest): Promise<{ success: boolean; message?: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Failed to send reset code',
      }
    }

    return {
      success: true,
      message: data.message || 'Reset code sent to your email',
    }
  } catch (error) {
    console.error('Forgot password error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Verify OTP code
 */
export const verifyOtp = async (request: VerifyOtpRequest): Promise<{ success: boolean; message?: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/verify-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Invalid OTP code',
      }
    }

    return {
      success: true,
      message: data.message || 'OTP verified successfully',
    }
  } catch (error) {
    console.error('Verify OTP error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Reset password with email, OTP, and new password
 */
export const resetPassword = async (request: ResetPasswordRequest): Promise<{ success: boolean; message?: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: request.email,
        otp: request.otp,
        newPassword: request.newPassword,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Failed to reset password',
      }
    }

    return {
      success: true,
      message: data.message || 'Password reset successfully',
    }
  } catch (error) {
    console.error('Reset password error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Resend OTP code
 */
export const resendOtp = async (request: ResendOtpRequest): Promise<{ success: boolean; message?: string }> => {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/resend-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Failed to resend code',
      }
    }

    return {
      success: true,
      message: data.message || 'Code resent to your email',
    }
  } catch (error) {
    console.error('Resend OTP error:', error)
    return {
      success: false,
      message: 'Network error. Please try again.',
    }
  }
}

/**
 * Logout user (clear tokens)
 */
export const logout = (): void => {
  localStorage.removeItem('accessToken')
  localStorage.removeItem('refreshToken')
  localStorage.removeItem('user')
}

/**
 * Get current user from localStorage
 */
export const getCurrentUser = () => {
  const userStr = localStorage.getItem('user')
  if (userStr) {
    try {
      return JSON.parse(userStr)
    } catch {
      return null
    }
  }
  return null
}

/**
 * Check if user is authenticated
 */
export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem('accessToken')
}

