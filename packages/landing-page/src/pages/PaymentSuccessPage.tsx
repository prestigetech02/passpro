import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

function PaymentSuccessPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const searchParams = new URLSearchParams(location.search)
  const reference = searchParams.get('reference')
  const transactionId = searchParams.get('transaction_id')
  const [showAppBadge, setShowAppBadge] = useState(true)

  useEffect(() => {
    // If no reference or transaction ID, redirect to home after 3 seconds
    if (!reference && !transactionId) {
      const timer = setTimeout(() => {
        navigate('/')
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [reference, transactionId, navigate])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-success/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-12 h-12 text-success"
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
          <h1 className="text-3xl font-bold text-text-primary mb-2">Payment Successful!</h1>
          <p className="text-text-secondary">
            Your tickets have been booked successfully. You will receive a confirmation email shortly.
          </p>
        </div>

        {reference && (
          <div className="bg-surface rounded-card p-4 mb-6">
            <p className="text-sm text-text-secondary mb-1">Transaction Reference</p>
            <p className="font-mono text-sm font-semibold text-text-primary">{reference}</p>
          </div>
        )}

        {/* Mobile App Download Badge */}
        {showAppBadge && (
          <div className="bg-gradient-to-br from-primary/10 to-accent/10 border border-primary/20 rounded-card p-6 mb-6 relative">
            <button
              onClick={() => setShowAppBadge(false)}
              className="absolute top-4 right-4 p-1 text-text-secondary hover:text-text-primary transition-colors"
              aria-label="Close"
            >
              <svg
                className="w-5 h-5"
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
            
            <div className="flex items-start space-x-4">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center">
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
                      d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              </div>
              
              <div className="flex-1">
                <h3 className="text-lg font-bold text-text-primary mb-2">
                  Download the Passpro App
                </h3>
                <p className="text-sm text-text-secondary mb-4">
                  Enjoy exclusive benefits when you download our mobile app:
                </p>
                
                <ul className="space-y-2 mb-4">
                  <li className="flex items-start text-sm text-text-primary">
                    <svg
                      className="w-5 h-5 text-primary mr-2 flex-shrink-0 mt-0.5"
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
                    <span>Earn PassPoints on every purchase</span>
                  </li>
                  <li className="flex items-start text-sm text-text-primary">
                    <svg
                      className="w-5 h-5 text-primary mr-2 flex-shrink-0 mt-0.5"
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
                    <span>Pay bills using your PassPoints</span>
                  </li>
                  <li className="flex items-start text-sm text-text-primary">
                    <svg
                      className="w-5 h-5 text-primary mr-2 flex-shrink-0 mt-0.5"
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
                    <span>Join event communities and connect with attendees</span>
                  </li>
                </ul>

                <div className="flex flex-col sm:flex-row gap-3">
                  <a
                    href="#"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-primary text-white rounded-button hover:bg-primary/90 transition-colors text-sm font-semibold"
                  >
                    <svg
                      className="w-5 h-5 mr-2"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                    </svg>
                    App Store
                  </a>
                  <a
                    href="#"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center px-4 py-2 bg-primary text-white rounded-button hover:bg-primary/90 transition-colors text-sm font-semibold"
                  >
                    <svg
                      className="w-5 h-5 mr-2"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.53,12.9 20.18,13.18L17.89,14.5L15.39,12L17.89,9.5L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                    </svg>
                    Google Play
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-3">
          <Link
            to="/"
            className="block w-full px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors text-center"
          >
            Back to Home
          </Link>
          <Link
            to="/explore"
            className="block w-full px-6 py-3 bg-surface text-text-primary font-semibold rounded-button hover:bg-surface/80 transition-colors border border-border text-center"
          >
            Explore More Events
          </Link>
        </div>
      </div>
    </div>
  )
}

export default PaymentSuccessPage

