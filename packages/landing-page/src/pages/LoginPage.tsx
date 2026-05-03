import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  login as loginApi,
  register as registerApi,
  forgotPassword as forgotPasswordApi,
  verifyOtp as verifyOtpApi,
  resetPassword as resetPasswordApi,
  resendOtp as resendOtpApi,
} from '../services/authApi'

interface CountryCode {
  code: string
  dialCode: string
  name: string
}

const countryCodes: CountryCode[] = [
  { code: 'NG', dialCode: '+234', name: 'Nigeria' },
  { code: 'GH', dialCode: '+233', name: 'Ghana' },
  { code: 'KE', dialCode: '+254', name: 'Kenya' },
  { code: 'ZA', dialCode: '+27', name: 'South Africa' },
  { code: 'US', dialCode: '+1', name: 'United States' },
  { code: 'GB', dialCode: '+44', name: 'United Kingdom' },
]

function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [isSignup, setIsSignup] = useState(location.pathname === '/signup')
  const [isForgotPassword, setIsForgotPassword] = useState(location.pathname === '/forgot-password')
  
  // Login form state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  
  // Forgot password form state
  const [forgotPasswordEmail, setForgotPasswordEmail] = useState('')
  const [forgotPasswordStep, setForgotPasswordStep] = useState<'email' | 'otp' | 'new-password' | 'success'>('email')
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false)
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([])
  
  // Loading and error states
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string>('')
  const [successMessage, setSuccessMessage] = useState<string>('')
  
  // Signup form state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [selectedCountryCode, setSelectedCountryCode] = useState<CountryCode>(countryCodes[0])
  const [phoneNumber, setPhoneNumber] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showSignupPassword, setShowSignupPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptTerms, setAcceptTerms] = useState(false)
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  
  const countryDropdownRef = useRef<HTMLDivElement>(null)

  // Sync form state with URL
  useEffect(() => {
    setIsSignup(location.pathname === '/signup')
    setIsForgotPassword(location.pathname === '/forgot-password')
    if (location.pathname === '/forgot-password') {
      setForgotPasswordStep('email')
    }
  }, [location.pathname])

  // Auto-focus first OTP input when OTP step is shown
  useEffect(() => {
    if (forgotPasswordStep === 'otp' && otpInputRefs.current[0]) {
      otpInputRefs.current[0]?.focus()
    }
  }, [forgotPasswordStep])

  // Close country dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target as Node)) {
        setIsCountryDropdownOpen(false)
      }
    }

    if (isCountryDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isCountryDropdownOpen])

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    try {
      const response = await loginApi({ email, password })
      
      if (response.success) {
        setSuccessMessage('Login successful! Redirecting...')
        // Redirect to organizer dashboard
        setTimeout(() => {
          navigate('/dashboard')
        }, 1000)
      } else {
        setError(response.message || 'Login failed. Please check your credentials.')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    if (signupPassword !== confirmPassword) {
      setError('Passwords do not match')
      setIsLoading(false)
      return
    }

    if (!acceptTerms) {
      setError('Please accept the Terms of Service and Privacy Policy')
      setIsLoading(false)
      return
    }

    try {
      const fullName = `${firstName} ${lastName}`.trim()
      const phone = phoneNumber ? `${selectedCountryCode.dialCode}${phoneNumber}` : undefined
      
      const response = await registerApi({
        email: signupEmail,
        password: signupPassword,
        name: fullName,
        role: 'organizer',
        phone,
      })
      
      if (response.success) {
        setSuccessMessage('Registration successful! Redirecting...')
        setTimeout(() => {
          navigate('/dashboard')
        }, 1000)
      } else {
        setError(response.message || 'Registration failed. Please try again.')
        if (response.errors) {
          const errorMessages = response.errors.map(err => err.msg).join(', ')
          setError(errorMessages)
        }
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  // Handle OTP input
  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) return // Only allow single digit
    if (!/^\d*$/.test(value)) return // Only allow numbers
    
    const newOtp = [...otp]
    newOtp[index] = value
    setOtp(newOtp)
    
    // Auto-focus next input
    if (value && index < 5 && otpInputRefs.current[index + 1]) {
      otpInputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus()
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    try {
      const response = await forgotPasswordApi({ email: forgotPasswordEmail })
      
      if (response.success) {
        setSuccessMessage(response.message || 'OTP sent to your email')
        setForgotPasswordStep('otp')
        // Clear OTP fields
        setOtp(['', '', '', '', '', ''])
      } else {
        setError(response.message || 'Failed to send reset code')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    const otpValue = otp.join('')
    if (otpValue.length !== 6) {
      setError('Please enter the complete 6-digit OTP')
      setIsLoading(false)
      return
    }

    try {
      const response = await verifyOtpApi({
        email: forgotPasswordEmail,
        otp: otpValue,
        purpose: 'forgot-password',
      })
      
      if (response.success) {
        setSuccessMessage('OTP verified successfully')
        setForgotPasswordStep('new-password')
      } else {
        setError(response.message || 'Invalid OTP code')
        // Clear OTP on error
        setOtp(['', '', '', '', '', ''])
        otpInputRefs.current[0]?.focus()
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match')
      setIsLoading(false)
      return
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long')
      setIsLoading(false)
      return
    }

    const otpValue = otp.join('')
    if (otpValue.length !== 6) {
      setError('OTP is required. Please go back and verify your OTP.')
      setIsLoading(false)
      return
    }

    try {
      const response = await resetPasswordApi({
        email: forgotPasswordEmail,
        otp: otpValue,
        newPassword: newPassword,
      })
      
      if (response.success) {
        setSuccessMessage('Password reset successfully!')
        setForgotPasswordStep('success')
      } else {
        setError(response.message || 'Failed to reset password')
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="h-screen flex overflow-hidden">
      {/* Left Side - Promotional Section */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(/images/hero-bg.jpg)`,
            filter: 'blur(4px)',
            transform: 'scale(1.1)',
          }}
        />
        
        {/* Orange Overlay */}
        <div className="absolute inset-0 bg-primary/20" />
        
        {/* Promotional Content Box */}
        <div className="relative z-10 flex items-end p-12">
          <div className="bg-white rounded-card p-8 max-w-md">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mr-4">
                <svg
                  className="w-6 h-6 text-primary"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-text-primary">
                Create & Manage Events with Ease
              </h2>
            </div>
            <p className="text-text-secondary">
              Powerful event management platform for organizers. Create events, sell tickets, and track revenue all in one place.
            </p>
          </div>
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 bg-background flex flex-col p-8 overflow-y-auto">
        <div className="w-full max-w-md mx-auto py-8">
          {/* Logo */}
          <div className="mb-6">
            <Link to="/" className="inline-flex items-center space-x-3">
              <img
                src="/images/logo-light.png"
                alt="Passpro Logo"
                className="h-10 w-auto"
                onError={(e) => {
                  // Fallback to logo-dark if logo-light doesn't exist
                  const target = e.target as HTMLImageElement
                  target.src = '/images/logo-dark.png'
                }}
              />
            </Link>
          </div>

          {/* Title and Subtitle */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-text-primary mb-2">
              {isForgotPassword 
                ? forgotPasswordStep === 'email'
                  ? 'Reset your password'
                  : forgotPasswordStep === 'otp'
                  ? 'Enter verification code'
                  : forgotPasswordStep === 'new-password'
                  ? 'Create new password'
                  : 'Password reset successful'
                : isSignup 
                  ? 'Create your account' 
                  : 'Get access to your account'
              }
            </h1>
            <p className="text-sm text-text-secondary">
              {isForgotPassword
                ? forgotPasswordStep === 'email'
                  ? 'Enter your email address and we\'ll send you a verification code'
                  : forgotPasswordStep === 'otp'
                  ? `We've sent a 6-digit code to ${forgotPasswordEmail}`
                  : forgotPasswordStep === 'new-password'
                  ? 'Enter your new password below'
                  : 'Your password has been successfully reset. You can now sign in with your new password.'
                : isSignup 
                  ? 'Join Passpro and start creating amazing events today'
                  : 'Sign in to manage your events and track your sales'
              }
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-4 p-3 bg-error/10 border border-error/20 rounded-button text-error text-sm">
              {error}
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="mb-4 p-3 bg-success/10 border border-success/20 rounded-button text-success text-sm">
              {successMessage}
            </div>
          )}

          {/* Login Form */}
          {!isSignup && !isForgotPassword ? (
            <form onSubmit={handleLoginSubmit} className="space-y-6">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-text-primary mb-2">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg
                    className="w-5 h-5 text-text-secondary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                </div>
                <input
                  type="email"
                  id="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="Enter your email address"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-text-primary mb-2">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg
                    className="w-5 h-5 text-text-secondary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-12 pr-12 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-secondary hover:text-primary transition-colors"
                >
                  {showPassword ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.132m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me & Forgot Password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 text-primary border-border rounded focus:ring-primary accent-primary checked:bg-primary checked:border-primary"
                />
                <span className="ml-2 text-sm text-text-primary">Remember me</span>
              </label>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  navigate('/forgot-password')
                }}
                className="text-sm text-primary font-medium hover:text-primary/80 transition-colors"
              >
                Forgot Password?
              </button>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Signing in...' : 'Sign In'}
            </button>

            {/* Create Account Link */}
            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setIsSignup(true)
                  navigate('/signup')
                }}
                className="text-primary font-medium hover:text-primary/80 transition-colors"
              >
                Create an account
              </button>
            </div>
          </form>
          ) : isSignup ? (
            <form onSubmit={handleSignupSubmit} className="space-y-6">
              {/* First Name Field */}
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-text-primary mb-2">
                  First Name
                </label>
                <input
                  type="text"
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="Enter your first name"
                  required
                />
              </div>

              {/* Last Name Field */}
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-text-primary mb-2">
                  Last Name
                </label>
                <input
                  type="text"
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="Enter your last name"
                  required
                />
              </div>

              {/* Email Field */}
              <div>
                <label htmlFor="signupEmail" className="block text-sm font-medium text-text-primary mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg
                      className="w-5 h-5 text-text-secondary"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                      />
                    </svg>
                  </div>
                  <input
                    type="email"
                    id="signupEmail"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    placeholder="Enter your email address"
                    required
                  />
                </div>
              </div>

              {/* Phone Number Field with Country Code */}
              <div>
                <label htmlFor="phoneNumber" className="block text-sm font-medium text-text-primary mb-2">
                  Phone Number
                </label>
                <div className="flex gap-2">
                  <div className="relative" ref={countryDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                      className="px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary flex items-center gap-2 min-w-[120px]"
                    >
                      <span className="text-sm font-medium text-text-primary">
                        {selectedCountryCode.dialCode}
                      </span>
                      <svg
                        className={`w-4 h-4 transition-transform ${
                          isCountryDropdownOpen ? 'rotate-180' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 9l-7 7-7-7"
                        />
                      </svg>
                    </button>
                    {isCountryDropdownOpen && (
                      <div className="absolute top-full left-0 mt-2 w-64 rounded-button shadow-lg z-50 bg-background border border-border max-h-60 overflow-y-auto">
                        <div className="py-2">
                          {countryCodes.map((country) => (
                            <button
                              key={country.code}
                              type="button"
                              onClick={() => {
                                setSelectedCountryCode(country)
                                setIsCountryDropdownOpen(false)
                              }}
                              className={`w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between ${
                                selectedCountryCode.code === country.code
                                  ? 'text-primary font-semibold bg-primary/10'
                                  : 'text-text-primary hover:bg-surface'
                              }`}
                            >
                              <span>{country.name}</span>
                              <span className="text-xs opacity-70">{country.dialCode}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <input
                    type="tel"
                    id="phoneNumber"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    placeholder="Enter your phone number"
                    required
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <label htmlFor="signupPassword" className="block text-sm font-medium text-text-primary mb-2">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg
                      className="w-5 h-5 text-text-secondary"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <input
                    type={showSignupPassword ? 'text' : 'password'}
                    id="signupPassword"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    className="w-full pl-12 pr-12 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    placeholder="Enter your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowSignupPassword(!showSignupPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-secondary hover:text-primary transition-colors"
                  >
                    {showSignupPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.132m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password Field */}
              <div>
                <label htmlFor="confirmPassword" className="block text-sm font-medium text-text-primary mb-2">
                  Confirm Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg
                      className="w-5 h-5 text-text-secondary"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </div>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    id="confirmPassword"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-12 pr-12 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    placeholder="Confirm your password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-secondary hover:text-primary transition-colors"
                  >
                    {showConfirmPassword ? (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.132m0 0L21 21" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Terms Acceptance */}
              <div>
                <label className="flex items-start">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="w-4 h-4 text-primary border-border rounded focus:ring-primary accent-primary checked:bg-primary checked:border-primary mt-1"
                    required
                  />
                  <span className="ml-2 text-sm text-text-primary">
                    I accept the{' '}
                    <Link to="/terms" className="text-primary hover:text-primary/80 transition-colors">
                      Terms of Service
                    </Link>{' '}
                    and{' '}
                    <Link to="/privacy" className="text-primary hover:text-primary/80 transition-colors">
                      Privacy Policy
                    </Link>
                  </span>
                </label>
              </div>

              {/* Sign Up Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? 'Creating account...' : 'Sign Up'}
              </button>

              {/* Sign In Link */}
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsSignup(false)
                    navigate('/login')
                  }}
                  className="text-primary font-medium hover:text-primary/80 transition-colors"
                >
                  Already have an account? Sign in
                </button>
              </div>
            </form>
          ) : isForgotPassword ? (
            <>
              {forgotPasswordStep === 'email' && (
                <form onSubmit={handleEmailSubmit} className="space-y-6">
                  {/* Email Field */}
                  <div>
                    <label htmlFor="forgotPasswordEmail" className="block text-sm font-medium text-text-primary mb-2">
                      Email Address
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg
                          className="w-5 h-5 text-text-secondary"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                          />
                        </svg>
                      </div>
                      <input
                        type="email"
                        id="forgotPasswordEmail"
                        value={forgotPasswordEmail}
                        onChange={(e) => setForgotPasswordEmail(e.target.value)}
                        className="w-full pl-12 pr-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        placeholder="Enter your email address"
                        required
                      />
                    </div>
                  </div>

                  {/* Next Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Sending...' : 'Next'}
                  </button>

                  {/* Back to Sign In Link */}
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setIsForgotPassword(false)
                        navigate('/login')
                      }}
                      className="text-primary font-medium hover:text-primary/80 transition-colors"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </form>
              )}

              {forgotPasswordStep === 'otp' && (
                <form onSubmit={handleOtpSubmit} className="space-y-6">
                  {/* OTP Input Fields */}
                  <div>
                    <label className="block text-sm font-medium text-text-primary mb-4 text-center">
                      Enter the 6-digit code
                    </label>
                    <div className="flex justify-center gap-3">
                      {otp.map((digit, index) => (
                        <input
                          key={index}
                          ref={(el) => (otpInputRefs.current[index] = el)}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(index, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(index, e)}
                          className="w-12 h-14 text-center text-xl font-semibold bg-transparent border-2 border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                          required
                        />
                      ))}
                    </div>
                    <div className="text-center mt-4">
                      <button
                        type="button"
                        onClick={async () => {
                          setIsLoading(true)
                          setError('')
                          try {
                            const response = await resendOtpApi({
                              email: forgotPasswordEmail,
                              purpose: 'forgot-password',
                            })
                            if (response.success) {
                              setSuccessMessage(response.message || 'Code resent to your email')
                              setOtp(['', '', '', '', '', ''])
                              otpInputRefs.current[0]?.focus()
                            } else {
                              setError(response.message || 'Failed to resend code')
                            }
                          } catch (err) {
                            setError('An unexpected error occurred. Please try again.')
                          } finally {
                            setIsLoading(false)
                          }
                        }}
                        disabled={isLoading}
                        className="text-sm text-primary font-medium hover:text-primary/80 transition-colors disabled:opacity-50"
                      >
                        {isLoading ? 'Resending...' : 'Resend code'}
                      </button>
                    </div>
                  </div>

                  {/* Verify Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Verifying...' : 'Verify'}
                  </button>

                  {/* Back to Email Link */}
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setForgotPasswordStep('email')}
                      className="text-primary font-medium hover:text-primary/80 transition-colors"
                    >
                      Change email address
                    </button>
                  </div>
                </form>
              )}

              {forgotPasswordStep === 'new-password' && (
                <form onSubmit={handleNewPasswordSubmit} className="space-y-6">
                  {/* New Password Field */}
                  <div>
                    <label htmlFor="newPassword" className="block text-sm font-medium text-text-primary mb-2">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg
                          className="w-5 h-5 text-text-secondary"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                          />
                        </svg>
                      </div>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        id="newPassword"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full pl-12 pr-12 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        placeholder="Enter your new password"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-secondary hover:text-primary transition-colors"
                      >
                        {showNewPassword ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.132m0 0L21 21" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Confirm New Password Field */}
                  <div>
                    <label htmlFor="confirmNewPassword" className="block text-sm font-medium text-text-primary mb-2">
                      Confirm New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg
                          className="w-5 h-5 text-text-secondary"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                          />
                        </svg>
                      </div>
                      <input
                        type={showConfirmNewPassword ? 'text' : 'password'}
                        id="confirmNewPassword"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full pl-12 pr-12 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        placeholder="Confirm your new password"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmNewPassword(!showConfirmNewPassword)}
                        className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-secondary hover:text-primary transition-colors"
                      >
                        {showConfirmNewPassword ? (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.132m0 0L21 21" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Reset Password Button */}
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Resetting...' : 'Reset Password'}
                  </button>
                </form>
              )}

              {forgotPasswordStep === 'success' && (
                <div className="space-y-6">
                  {/* Success Icon */}
                  <div className="flex justify-center">
                    <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                      <svg
                        className="w-8 h-8 text-primary"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Success Message */}
                  <div className="text-center space-y-2">
                    <p className="text-text-secondary">
                      Your password has been successfully reset.
                    </p>
                  </div>

                  {/* Sign In Button */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsForgotPassword(false)
                      navigate('/login')
                    }}
                    className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                  >
                    Sign In
                  </button>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export default LoginPage

