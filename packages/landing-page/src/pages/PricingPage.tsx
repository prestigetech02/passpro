import { useState, useEffect, useRef } from 'react'
import { useCurrency, type Country } from '../contexts/CurrencyContext'

function PricingPage() {
  const { country, currency, setCountry } = useCurrency()
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  
  const countries: Country[] = ['Nigeria', 'Ghana', 'Kenya', 'South Africa']

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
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

  // Get pricing based on country
  const getPricing = () => {
    switch (country) {
      case 'Nigeria':
        return { percentage: '8%', fixed: `${currency.symbol}100` }
      case 'Ghana':
        return { percentage: '6%', fixed: `GHC4` }
      case 'South Africa':
        return { percentage: '4.5%', fixed: `R5` }
      case 'Kenya':
        return { percentage: '5%', fixed: null }
      default:
        return { percentage: '8%', fixed: `${currency.symbol}100` }
    }
  }

  const pricing = getPricing()
  
  // Helper function to highlight specific words
  const renderHeading = (heading: string) => {
    const words = heading.split(' ')
    return words.map((word, index) => {
      const shouldHighlight = 
        word.toLowerCase().includes('free') ||
        word.toLowerCase().includes('less') ||
        word.toLowerCase().includes('more')
      
      return (
        <span key={index}>
          {shouldHighlight ? (
            <span className="text-primary">{word}</span>
          ) : (
            word
          )}
          {index < words.length - 1 && ' '}
        </span>
      )
    })
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Pricing Page Hero Section - Extends behind header */}
      <section className="relative min-h-[600px] flex flex-col overflow-visible -mt-16 md:-mt-20 pt-16 md:pt-20">
        {/* Background Image - Extends behind header */}
        <div
          className="absolute -top-16 md:-top-20 left-0 right-0 w-full h-full bg-cover bg-center"
          style={{ 
            backgroundImage: `url(/images/hero2.jpg)`,
            height: 'calc(100% + 4rem)'
          }}
        />

        {/* Black Overlay - Extends behind header */}
        <div 
          className="absolute -top-16 md:-top-20 left-0 right-0 w-full h-full bg-black/60"
          style={{ 
            height: 'calc(100% + 4rem)'
          }}
        />

        {/* Main Content */}
        <div className="relative z-10 flex-1 flex items-start justify-center pt-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="max-w-4xl mx-auto text-center">
              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 drop-shadow-lg">
                {renderHeading("Publish Events for Free, Pay Less for More")}
              </h1>
              <p className="text-lg sm:text-xl md:text-2xl text-white/90 mb-8 max-w-2xl mx-auto drop-shadow-md">
                Enjoy top-tier event tools for free and benefit from some of the lowest fees on paid tickets—everything you need at the best price.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Structure Section */}
      <div className="py-16 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            {/* Info Message */}
            <p className="text-text-primary text-center mb-8">
              All free events listed on Passpro is not charged. Meaning, you list these free events at no cost..
            </p>

            {/* Location Selector */}
            <div className="flex justify-center mb-8">
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                  className="flex items-center space-x-2 px-4 py-2 bg-surface border border-border rounded-button hover:border-primary transition-colors"
                >
                  <svg
                    className="w-5 h-5 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span className="text-text-primary font-medium">{country}</span>
                  <svg
                    className={`w-4 h-4 text-text-secondary transition-transform ${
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

                {/* Dropdown Menu */}
                {isCountryDropdownOpen && (
                  <div className="absolute top-full left-0 mt-2 w-48 bg-background border border-border rounded-button shadow-lg z-50">
                    <div className="py-2">
                      {countries.map((countryOption) => (
                        <button
                          key={countryOption}
                          onClick={() => {
                            setCountry(countryOption)
                            setIsCountryDropdownOpen(false)
                          }}
                          className={`w-full text-left px-4 py-2 text-sm transition-colors flex items-center justify-between ${
                            country === countryOption
                              ? 'text-primary font-semibold bg-primary/10'
                              : 'text-text-primary hover:bg-surface'
                          }`}
                        >
                          <span>{countryOption}</span>
                          <span className="text-xs opacity-70">
                            {countryOption === 'Nigeria' && '₦'}
                            {countryOption === 'Ghana' && '₵'}
                            {countryOption === 'Kenya' && 'KSh'}
                            {countryOption === 'South Africa' && 'R'}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Pricing Box */}
            <div className="bg-primary/10 border-2 border-primary rounded-card p-12 text-center">
              <div className="mb-4">
                <div className="text-6xl sm:text-7xl md:text-8xl font-bold text-text-primary mb-2">
                  {pricing.percentage}
                  {pricing.fixed && ` + ${pricing.fixed}`}
                </div>
                <div className="text-xl sm:text-2xl text-primary font-semibold">
                  per paid ticket
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20 bg-surface">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            {/* Section Header */}
            <div className="text-center mb-12">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-text-primary mb-4">
                Everything You Need to <span className="text-primary">Succeed</span>
              </h2>
              <p className="text-lg text-text-secondary max-w-2xl mx-auto">
                Powerful features included with every plan to help you create, manage, and sell tickets for your events
              </p>
            </div>

            {/* Features Grid - 3 cards per row, 2 rows */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Card 1 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Free Event Hosting
                </h3>
                <p className="text-text-secondary">
                  Host unlimited free events at no cost. Perfect for community gatherings and non-profit events.
                </p>
              </div>

              {/* Card 2 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Low Transaction Fees
                </h3>
                <p className="text-text-secondary">
                  One of the lowest fee structures in the industry. Keep more of your revenue with transparent pricing.
                </p>
              </div>

              {/* Card 3 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Real-Time Analytics
                </h3>
                <p className="text-text-secondary">
                  Track ticket sales, revenue, and attendee data in real-time with comprehensive analytics dashboard.
                </p>
              </div>

              {/* Card 4 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Secure Payments
                </h3>
                <p className="text-text-secondary">
                  Industry-leading security with encrypted payment processing. Your customers' data is always protected.
                </p>
              </div>

              {/* Card 5 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Attendee Management
                </h3>
                <p className="text-text-secondary">
                  Manage your attendees with ease. Check-in, communicate, and engage with your event participants.
                </p>
              </div>

              {/* Card 6 */}
              <div className="bg-background rounded-card p-6 border border-border hover:border-primary transition-colors">
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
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
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                    />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-text-primary mb-2">
                  Easy Integration
                </h3>
                <p className="text-text-secondary">
                  Seamlessly integrate with your website, social media, and marketing tools. Get started in minutes.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default PricingPage

