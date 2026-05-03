import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrency } from '../../contexts/CurrencyContext'
import { API_BASE_URL } from '../../utils/apiConfig'

// Declare PaystackPop type for TypeScript
declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string
        email: string
        amount: number
        currency?: string
        ref: string
        metadata?: Record<string, any>
        callback: (response: { reference: string; status: string }) => void
        onClose: () => void
      }) => {
        openIframe: () => void
      }
    }
  }
}

interface TicketCategory {
  id: string
  name: string
  price: number // Original ticket price
  platformFee?: number // Platform fee amount
  displayPrice?: number // Total price (price + fee) for display
  type?: 'single' | 'group'
  available_quantity?: number
  description?: string
}

interface TicketSelection {
  ticketId: string
  quantity: number
  price: number
  fee: number
  name: string
  type?: 'single' | 'group'
}

interface TicketModalProps {
  isOpen: boolean
  onClose: () => void
  eventTitle: string
  ticketCategories: TicketCategory[]
  loading?: boolean
  eventId?: string
}

function TicketModal({ isOpen, onClose, eventTitle, ticketCategories, loading = false, eventId }: TicketModalProps) {
  const { currency } = useCurrency()
  const navigate = useNavigate()
  const [selections, setSelections] = useState<Record<string, TicketSelection>>({})
  const [currentStep, setCurrentStep] = useState(0) // 0 = ticket selection, 1 = contact information
  const [isProcessing, setIsProcessing] = useState(false)
  
  // Contact information form state
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [confirmEmail, setConfirmEmail] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [sendToFriend, setSendToFriend] = useState(false)
  const [friendFullName, setFriendFullName] = useState('')
  const [friendEmail, setFriendEmail] = useState('')
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [showConfirmClose, setShowConfirmClose] = useState(false)

  // Check if there are unsaved changes
  const hasUnsavedChanges = () => {
    // Check if there are ticket selections
    if (Object.keys(selections).length > 0) return true
    // Check if any form fields are filled
    if (firstName || lastName || email || confirmEmail || phoneNumber || friendFullName || friendEmail) return true
    return false
  }

  // Handle close with confirmation
  const handleCloseRequest = () => {
    // Don't allow closing during payment processing
    if (isProcessing) {
      return
    }
    if (hasUnsavedChanges()) {
      setShowConfirmClose(true)
    } else {
      onClose()
    }
  }

  // Handle confirmed close
  const handleConfirmClose = () => {
    setShowConfirmClose(false)
    onClose()
  }

  // Handle cancel close
  const handleCancelClose = () => {
    setShowConfirmClose(false)
  }

  // Reset all state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelections({})
      setCurrentStep(0)
      setFirstName('')
      setLastName('')
      setEmail('')
      setConfirmEmail('')
      setPhoneNumber('')
      setSendToFriend(false)
      setFriendFullName('')
      setFriendEmail('')
      setFormErrors({})
    }
  }, [isOpen])

  const handleQuantityChange = (ticketId: string, ticket: TicketCategory, quantity: number) => {
    if (quantity === 0) {
      const newSelections = { ...selections }
      delete newSelections[ticketId]
      setSelections(newSelections)
    } else {
      // Use platform fee from backend if available, otherwise calculate fallback
      const fee = ticket.platformFee !== undefined ? ticket.platformFee : calculateFeeFallback(ticket.price)
      setSelections({
        ...selections,
        [ticketId]: {
          ticketId,
          quantity,
          price: ticket.price, // Original ticket price
          fee: fee, // Platform fee
          name: ticket.name,
          type: ticket.type || 'single',
        },
      })
    }
  }

  // Fallback fee calculation (if backend doesn't provide platform_fee)
  // This should rarely be used as backend now provides platform_fee
  const calculateFeeFallback = (price: number): number => {
    if (price <= 0) return 0
    // Default: 8% + 100 Naira (Nigeria default)
    return Math.round(price * 0.08) + 100
  }

  const calculateTotal = () => {
    return Object.values(selections).reduce((total, selection) => {
      const subtotal = selection.price * selection.quantity
      const fees = selection.fee * selection.quantity
      return total + subtotal + fees
    }, 0)
  }

  const calculateTotalFees = () => {
    return Object.values(selections).reduce((total, selection) => {
      return total + selection.fee * selection.quantity
    }, 0)
  }

  const calculateSubtotal = () => {
    return Object.values(selections).reduce((total, selection) => {
      return total + selection.price * selection.quantity
    }, 0)
  }

  const getTotalQuantity = () => {
    return Object.values(selections).reduce((total, selection) => {
      return total + selection.quantity
    }, 0)
  }

  const handleProceed = () => {
    // Move to contact information step
    setCurrentStep(1)
  }

  const handleBack = () => {
    setCurrentStep(0)
    setFormErrors({})
  }

  const validateForm = () => {
    const errors: Record<string, string> = {}

    if (!firstName.trim()) {
      errors.firstName = 'First name is required'
    }
    if (!lastName.trim()) {
      errors.lastName = 'Last name is required'
    }
    if (!email.trim()) {
      errors.email = 'Email is required'
    } else if (!email.includes('@')) {
      errors.email = 'Email must contain @'
    }
    if (!confirmEmail.trim()) {
      errors.confirmEmail = 'Please confirm your email'
    } else if (email !== confirmEmail) {
      errors.confirmEmail = 'Emails do not match'
    }
    if (!phoneNumber.trim()) {
      errors.phoneNumber = 'Phone number is required'
    } else {
      const digitsOnly = phoneNumber.replace(/\D/g, '')
      if (digitsOnly.length !== 11) {
        errors.phoneNumber = 'Phone number must be 11 digits'
      }
    }

    if (sendToFriend) {
      if (!friendFullName.trim()) {
        errors.friendFullName = 'Full name is required'
      }
      if (!friendEmail.trim()) {
        errors.friendEmail = 'Email is required'
      } else if (!friendEmail.includes('@')) {
        errors.friendEmail = 'Email must contain @'
      }
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const handleCheckout = async () => {
    if (!validateForm()) {
      return
    }

    if (!eventId) {
      alert('Event ID is missing. Please try again.')
      return
    }

    setIsProcessing(true)

    try {
      // Prepare ticket selections for backend
      const ticketSelections = Object.values(selections).map((selection) => ({
        ticket_id: selection.ticketId,
        quantity: selection.quantity,
      }))

      // Call backend to initialize booking and payment

      // Get authentication token from localStorage (optional for guest checkout)
      const token = localStorage.getItem('authToken') || localStorage.getItem('token')

      // Prepare request headers
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      }

      // Add auth token if available (for logged-in users)
      if (token) {
        headers.Authorization = `Bearer ${token}`
      }

      // Prepare request body with contact information for guest checkout
      const requestBody: any = {
        event_id: eventId,
        ticket_selections: ticketSelections,
        payment_provider: 'paystack',
      }

      // Add contact information for guest checkout
      if (!token) {
        // Guest checkout - include contact information
        requestBody.guest_checkout = true
        requestBody.contact_info = {
          first_name: firstName,
          last_name: lastName,
          email: email,
          phone_number: phoneNumber,
          send_to_friend: sendToFriend,
          friend_info: sendToFriend ? {
            full_name: friendFullName,
            email: friendEmail,
          } : null,
        }
      }

      const response = await fetch(`${API_BASE_URL}/bookings`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      })

      const data = await response.json()

      if (!data.success) {
        throw new Error(data.message || 'Failed to initialize payment')
      }

      // Initialize Paystack payment
      // Get Paystack public key from backend response or environment
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const PAYSTACK_PUBLIC_KEY = data.data.payment?.paystack_public_key || (import.meta as any).env?.VITE_PAYSTACK_PUBLIC_KEY

      if (!PAYSTACK_PUBLIC_KEY) {
        throw new Error('Paystack public key is not configured. Please set VITE_PAYSTACK_PUBLIC_KEY in your environment variables.')
      }

      if (window.PaystackPop) {
        // Use Paystack inline payment (popup modal)
        const handler = window.PaystackPop.setup({
          key: PAYSTACK_PUBLIC_KEY,
          email: email,
          amount: Math.round(data.data.total_amount * 100), // Convert to kobo (Paystack uses smallest currency unit)
          currency: 'NGN',
          ref: data.data.transaction_reference,
          metadata: {
            custom_fields: [
              {
                display_name: 'Event',
                variable_name: 'event_title',
                value: eventTitle,
              },
              {
                display_name: 'First Name',
                variable_name: 'first_name',
                value: firstName,
              },
              {
                display_name: 'Last Name',
                variable_name: 'last_name',
                value: lastName,
              },
              {
                display_name: 'Phone Number',
                variable_name: 'phone_number',
                value: phoneNumber,
              },
            ],
          },
          callback: (response) => {
            // Payment successful
            setIsProcessing(false)
            onClose()
            // Navigate to success page with transaction reference
            navigate(`/payment/success?reference=${response.reference}&transaction_id=${data.data.booking_id}`)
          },
          onClose: () => {
            // User closed the payment modal
            setIsProcessing(false)
            alert('Payment was cancelled. You can try again.')
          },
        })

        handler.openIframe()
      } else if (data.data.payment?.payment_url || data.data.payment?.authorization_url) {
        // Fallback: redirect to payment URL if PaystackPop is not available
        window.location.href = data.data.payment.payment_url || data.data.payment.authorization_url
      } else {
        throw new Error('Payment URL not available')
      }
    } catch (error: any) {
      console.error('Payment initialization error:', error)
      setIsProcessing(false)
      alert(error.message || 'Failed to initialize payment. Please try again.')
    }
  }

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 transition-opacity duration-300"
        onClick={handleCloseRequest}
      />

      {/* Side Modal */}
      <div className="fixed top-0 right-0 h-full w-full max-w-4xl bg-background shadow-2xl z-50 transform transition-transform duration-300 ease-out overflow-y-auto translate-x-0">
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-border">
            <div className="flex items-center space-x-4">
              {currentStep === 1 && (
                <button
                  onClick={handleBack}
                  className="p-2 text-text-secondary hover:text-text-primary transition-colors"
                  aria-label="Go back"
                >
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 19l-7-7 7-7"
                    />
                  </svg>
                </button>
              )}
              <div>
                <h2 className="text-2xl font-bold text-text-primary">
                  {currentStep === 0 ? 'Select Tickets' : 'Contact Information'}
                </h2>
                <p className="text-sm font-bold text-text-primary mt-1">{eventTitle}</p>
              </div>
            </div>
            <button
              onClick={handleCloseRequest}
              className="p-2 text-text-secondary hover:text-text-primary transition-colors"
              aria-label="Close modal"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Content - Ticket Selection or Contact Information */}
          {currentStep === 0 ? (
            <div className="flex-1 overflow-hidden flex">
              {/* Left Column - Ticket List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 border-r border-border">
            {loading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-text-secondary">Loading tickets...</p>
              </div>
            ) : ticketCategories.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-text-secondary">No tickets available for this event.</p>
              </div>
            ) : (
              ticketCategories.map((ticket) => {
                const selection = selections[ticket.id]
                const quantity = selection?.quantity || 0
                const isAvailable = ticket.available_quantity === undefined || ticket.available_quantity > 0
                const maxQuantity = ticket.available_quantity || 10

                return (
                  <div
                    key={ticket.id}
                    className={`border border-border rounded-card p-4 transition-all ${
                      quantity > 0 ? 'border-primary bg-primary/5' : 'bg-background'
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-semibold text-text-primary mb-1">{ticket.name}</h3>
                        {ticket.type && (
                          <span className="inline-block px-2 py-1 text-xs font-medium rounded-full bg-surface text-text-secondary mb-2">
                            {ticket.type === 'group' ? 'Group' : 'Single'}
                          </span>
                        )}
                        {ticket.description && (
                          <p className="text-sm text-text-secondary mt-1">{ticket.description}</p>
                        )}
                      </div>
                      <div className="text-right ml-4">
                        {ticket.price === 0 ? (
                          <div className="text-xl font-bold text-primary">Free</div>
                        ) : (
                          <>
                            {/* Show breakdown: Price + Fee = Total */}
                            <div className="text-sm text-text-secondary">
                              Price: {currency.symbol}{ticket.price.toLocaleString()}
                            </div>
                            {(() => {
                              const fee = ticket.platformFee !== undefined ? ticket.platformFee : calculateFeeFallback(ticket.price)
                              const total = ticket.displayPrice !== undefined ? ticket.displayPrice : (ticket.price + fee)
                              return fee > 0 ? (
                                <>
                                  <div className="text-sm text-text-secondary mt-1">
                                    Fee: {currency.symbol}{fee.toLocaleString()}
                                  </div>
                                  <div className="text-xl font-bold text-primary mt-1">
                                    {currency.symbol}{total.toLocaleString()}
                                  </div>
                                  <div className="text-xs text-text-secondary mt-0.5">
                                    per ticket
                                  </div>
                                </>
                              ) : (
                                <div className="text-xl font-bold text-primary mt-1">
                                  {currency.symbol}{ticket.price.toLocaleString()}
                                </div>
                              )
                            })()}
                          </>
                        )}
                        {ticket.available_quantity !== undefined && (
                          <div className="text-xs text-text-secondary mt-1">
                            {ticket.available_quantity} available
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-text-primary">Quantity:</label>
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => handleQuantityChange(ticket.id, ticket, Math.max(0, quantity - 1))}
                          disabled={quantity === 0 || !isAvailable}
                          className={`w-8 h-8 rounded-full border border-border flex items-center justify-center transition-colors ${
                            quantity === 0 || !isAvailable
                              ? 'opacity-50 cursor-not-allowed'
                              : 'hover:bg-surface hover:border-primary'
                          }`}
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M20 12H4"
                            />
                          </svg>
                        </button>
                        <select
                          value={quantity}
                          onChange={(e) =>
                            handleQuantityChange(ticket.id, ticket, parseInt(e.target.value) || 0)
                          }
                          disabled={!isAvailable}
                          className={`px-3 py-1 border border-border rounded-button text-center font-medium focus:outline-none focus:ring-1 focus:ring-primary ${
                            !isAvailable ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                          }`}
                        >
                          {Array.from({ length: maxQuantity + 1 }, (_, i) => (
                            <option key={i} value={i}>
                              {i}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() =>
                            handleQuantityChange(ticket.id, ticket, Math.min(maxQuantity, quantity + 1))
                          }
                          disabled={quantity >= maxQuantity || !isAvailable}
                          className={`w-8 h-8 rounded-full border border-border flex items-center justify-center transition-colors ${
                            quantity >= maxQuantity || !isAvailable
                              ? 'opacity-50 cursor-not-allowed'
                              : 'hover:bg-surface hover:border-primary'
                          }`}
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M12 4v16m8-8H4"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
              </div>

              {/* Right Column - Order Summary */}
              <div className="w-80 bg-surface border-l border-border flex flex-col">
                <div className="p-6 border-b border-border">
                  <h3 className="font-semibold text-text-primary text-lg">Order Summary</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-6">
                  {Object.keys(selections).length === 0 ? (
                    <div className="text-center py-8">
                      <p className="text-text-secondary text-sm">No tickets selected</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3 mb-4">
                        {Object.values(selections).map((selection) => {
                          const subtotal = selection.price * selection.quantity
                          const fees = selection.fee * selection.quantity
                          return (
                            <div key={selection.ticketId} className="space-y-1">
                              <div className="flex justify-between text-sm">
                                <span className="text-text-secondary">
                                  {selection.name} × {selection.quantity}
                                </span>
                                <span className="font-medium text-text-primary">
                                  {currency.symbol}{subtotal.toLocaleString()}
                                </span>
                              </div>
                              {fees > 0 && (
                                <div className="flex justify-between text-xs text-text-secondary pl-4">
                                  <span>Fee</span>
                                  <span>{currency.symbol}{fees.toLocaleString()}</span>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                      <div className="pt-4 border-t border-border space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-text-secondary">Subtotal</span>
                          <span className="font-medium text-text-primary">
                            {currency.symbol}{calculateSubtotal().toLocaleString()}
                          </span>
                        </div>
                        {calculateTotalFees() > 0 && (
                          <div className="flex justify-between text-sm">
                            <span className="text-text-secondary">Fees</span>
                            <span className="font-medium text-text-primary">
                              {currency.symbol}{calculateTotalFees().toLocaleString()}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-center pt-2 border-t border-border">
                          <span className="text-lg font-semibold text-text-primary">Total</span>
                          <span className="text-2xl font-bold text-primary">
                            {currency.symbol}{calculateTotal().toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </>
                  )}
                </div>
                {Object.keys(selections).length > 0 && (
                  <div className="p-6 border-t border-border">
                    <button
                      onClick={handleProceed}
                      className="w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                    >
                      Proceed ({getTotalQuantity()} {getTotalQuantity() === 1 ? 'ticket' : 'tickets'})
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Contact Information Form */
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Order Summary */}
              <div className="bg-surface rounded-card p-4 border border-border">
                <h3 className="font-semibold text-text-primary mb-3">Order Summary</h3>
                <div className="space-y-2 mb-3">
                  {Object.values(selections).map((selection) => {
                    const subtotal = selection.price * selection.quantity
                    const fees = selection.fee * selection.quantity
                    return (
                      <div key={selection.ticketId} className="space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-text-secondary">
                            {selection.name} × {selection.quantity}
                          </span>
                          <span className="font-medium text-text-primary">
                            {currency.symbol}{subtotal.toLocaleString()}
                          </span>
                        </div>
                        {fees > 0 && (
                          <div className="flex justify-between text-xs text-text-secondary pl-4">
                            <span>Fee</span>
                            <span>{currency.symbol}{fees.toLocaleString()}</span>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
                <div className="pt-3 border-t border-border space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-text-secondary">Subtotal</span>
                    <span className="font-medium text-text-primary">
                      {currency.symbol}{calculateSubtotal().toLocaleString()}
                    </span>
                  </div>
                  {calculateTotalFees() > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-text-secondary">Fees</span>
                      <span className="font-medium text-text-primary">
                        {currency.symbol}{calculateTotalFees().toLocaleString()}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-border">
                    <span className="font-semibold text-text-primary">Total</span>
                    <span className="text-xl font-bold text-primary">
                      {currency.symbol}{calculateTotal().toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {/* Contact Information Form */}
              <div className="space-y-4">
                {/* First Name */}
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    First Name <span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                      formErrors.firstName ? 'border-error' : 'border-border'
                    }`}
                    placeholder="Enter your first name"
                  />
                  {formErrors.firstName && (
                    <p className="text-sm text-error mt-1">{formErrors.firstName}</p>
                  )}
                </div>

                {/* Last Name */}
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Last Name <span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                      formErrors.lastName ? 'border-error' : 'border-border'
                    }`}
                    placeholder="Enter your last name"
                  />
                  {formErrors.lastName && (
                    <p className="text-sm text-error mt-1">{formErrors.lastName}</p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Email <span className="text-primary">*</span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                      formErrors.email ? 'border-error' : 'border-border'
                    }`}
                    placeholder="Enter your email address"
                  />
                  {formErrors.email && (
                    <p className="text-sm text-error mt-1">{formErrors.email}</p>
                  )}
                </div>

                {/* Confirm Email */}
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Confirm Email <span className="text-primary">*</span>
                  </label>
                  <input
                    type="email"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                      formErrors.confirmEmail ? 'border-error' : 'border-border'
                    }`}
                    placeholder="Re-enter your email address"
                  />
                  {formErrors.confirmEmail && (
                    <p className="text-sm text-error mt-1">{formErrors.confirmEmail}</p>
                  )}
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-sm font-medium text-text-primary mb-2">
                    Phone Number <span className="text-primary">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                      formErrors.phoneNumber ? 'border-error' : 'border-border'
                    }`}
                    placeholder="Enter your phone number"
                  />
                  {formErrors.phoneNumber && (
                    <p className="text-sm text-error mt-1">{formErrors.phoneNumber}</p>
                  )}
                </div>

                {/* Send to a friend */}
                <div className="pt-4">
                  <label className="block text-sm font-semibold text-text-primary mb-4">
                    Send to a friend?
                  </label>
                  <div className="flex items-center space-x-6">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="sendToFriend"
                        checked={sendToFriend === true}
                        onChange={() => setSendToFriend(true)}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-text-primary">Yes</span>
                    </label>
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="radio"
                        name="sendToFriend"
                        checked={sendToFriend === false}
                        onChange={() => setSendToFriend(false)}
                        className="w-4 h-4 text-primary focus:ring-primary"
                      />
                      <span className="text-text-primary">No</span>
                    </label>
                  </div>

                  {/* Friend Information Fields */}
                  {sendToFriend && (
                    <div className="mt-6 space-y-4 pt-4 border-t border-border">
                      <div>
                        <label className="block text-sm font-medium text-text-primary mb-2">
                          Full Name <span className="text-primary">*</span>
                        </label>
                        <input
                          type="text"
                          value={friendFullName}
                          onChange={(e) => setFriendFullName(e.target.value)}
                          className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                            formErrors.friendFullName ? 'border-error' : 'border-border'
                          }`}
                          placeholder="Enter full name"
                        />
                        {formErrors.friendFullName && (
                          <p className="text-sm text-error mt-1">{formErrors.friendFullName}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-text-primary mb-2">
                          Email <span className="text-primary">*</span>
                        </label>
                        <input
                          type="email"
                          value={friendEmail}
                          onChange={(e) => setFriendEmail(e.target.value)}
                          className={`w-full px-4 py-3 border rounded-button focus:outline-none focus:ring-1 focus:ring-primary ${
                            formErrors.friendEmail ? 'border-error' : 'border-border'
                          }`}
                          placeholder="Enter email address"
                        />
                        {formErrors.friendEmail && (
                          <p className="text-sm text-error mt-1">{formErrors.friendEmail}</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Action Button */}
          {currentStep === 1 && (
            <div className="border-t border-border bg-surface p-6">
              <button
                onClick={handleCheckout}
                disabled={isProcessing}
                className={`w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors ${
                  isProcessing ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                {isProcessing ? 'Processing...' : 'Checkout'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmClose && (
        <>
          {/* Confirmation Backdrop */}
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] transition-opacity duration-300"
            onClick={handleCancelClose}
          />
          
          {/* Confirmation Dialog */}
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
            <div
              className="bg-background rounded-card shadow-2xl max-w-md w-full p-6 border border-border"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4">
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Close Ticket Selection?
                </h3>
                <p className="text-text-secondary">
                  You have unsaved changes. Are you sure you want to close? Your ticket selections and form data will be lost.
                </p>
              </div>
              
              <div className="flex gap-3 justify-end">
                <button
                  onClick={handleCancelClose}
                  className="px-6 py-2 bg-surface text-text-primary font-semibold rounded-button hover:bg-surface/80 transition-colors border border-border"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmClose}
                  className="px-6 py-2 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                >
                  Close Anyway
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  )
}

export default TicketModal

