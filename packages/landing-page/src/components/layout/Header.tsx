import { useState, useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useCurrency, type Country } from '../../contexts/CurrencyContext'
import SearchOverlay from '../search/SearchOverlay'

interface HeaderProps {
  variant?: 'dark' | 'light'
}

function Header({ variant = 'dark' }: HeaderProps = {}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isClosing, setIsClosing] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const location = useLocation()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const { country, currency, setCountry } = useCurrency()
  
  const countries: Country[] = ['Nigeria', 'Ghana', 'Kenya', 'South Africa']
  
  const handleCloseMenu = () => {
    setIsClosing(true)
    setTimeout(() => {
      setIsMenuOpen(false)
      setIsClosing(false)
    }, 300) // Match animation duration
  }

  const isActive = (path: string) => location.pathname === path

  // Check if we're on the home page, event details page, payment success page, pricing page, or explore page to determine header style
  const isHomePage = location.pathname === '/'
  const isEventDetailsPage = location.pathname.startsWith('/events/')
  const isPaymentSuccessPage = location.pathname === '/payment/success'
  const isPricingPage = location.pathname === '/pricing'
  const isExplorePage = location.pathname === '/explore'
  const isPrivacyPage = location.pathname === '/privacy-policy'
  const isTermsPage = location.pathname === '/terms-of-service'
  const shouldUseTransparentHeader = isHomePage || isEventDetailsPage || isPaymentSuccessPage || isPricingPage || isExplorePage
  const useLightVariant = variant === 'light' || isPrivacyPage || isTermsPage

  // Handle scroll detection
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY
      setIsScrolled(scrollPosition > 50)
    }

    window.addEventListener('scroll', handleScroll)
    // Check initial scroll position
    handleScroll()

    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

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

  // Determine header background style
  const getHeaderBackground = () => {
    if (useLightVariant) {
      // Light variant: transparent by default, glassmorphic on scroll (no shadow)
      if (isScrolled) {
        return 'bg-white/50 backdrop-blur-md border-b border-black/10'
      }
      return 'bg-transparent'
    }
    
    // Dark variant (original)
    if (!shouldUseTransparentHeader) {
      return 'bg-background border-b border-border shadow-sm'
    }
    if (isScrolled) {
      return 'bg-black/50 backdrop-blur-md border-b border-white/10 shadow-lg'
    }
    return 'bg-transparent'
  }

  // Determine text colors based on variant
  const getNavTextColor = (isActive: boolean) => {
    if (isActive) {
      return 'text-primary'
    }
    if (useLightVariant) {
      return 'text-text-primary hover:text-primary'
    }
    return shouldUseTransparentHeader ? 'text-white/90 hover:text-white' : 'text-text-secondary hover:text-primary'
  }

  const getIconColor = () => {
    if (useLightVariant) {
      return 'text-text-secondary hover:text-primary'
    }
    return shouldUseTransparentHeader ? 'text-white/90 hover:text-white' : 'text-text-secondary hover:text-primary'
  }

  const getCountryButtonStyle = () => {
    if (useLightVariant) {
      return 'border-border text-text-primary hover:border-primary bg-surface'
    }
    return shouldUseTransparentHeader
      ? 'border-white/20 text-white hover:border-white/40 bg-white/5'
      : 'border-border text-text-primary hover:border-primary bg-surface'
  }

  return (
    <>
      <header 
        className={`sticky top-0 z-50 transition-all duration-300 ${getHeaderBackground()}`}
      >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <img 
              src={useLightVariant ? "/images/logo-light.png" : "/images/logo-dark.png"}
              alt="Passpro Logo" 
              className="h-10 w-auto"
            />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            <Link
              to="/explore"
              className={`font-medium transition-colors ${getNavTextColor(isActive('/explore'))}`}
            >
              Explore
            </Link>
            <Link
              to="/pricing"
              className={`font-medium transition-colors ${getNavTextColor(isActive('/pricing'))}`}
            >
              Pricing
            </Link>
            <Link
              to="/blog"
              className={`font-medium transition-colors ${getNavTextColor(isActive('/blog'))}`}
            >
              Blog
            </Link>
          </nav>

          {/* Right Side Actions */}
          <div className="flex items-center space-x-3 md:space-x-4">
            {/* Search Icon - Hidden on mobile */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className={`hidden md:block p-2 transition-colors ${getIconColor()}`}
              aria-label="Search"
            >
              <svg
                className="w-6 h-6 md:w-7 md:h-7"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </button>

            {/* Country Selection Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsCountryDropdownOpen(!isCountryDropdownOpen)}
                className={`flex items-center space-x-1 px-3 py-2 rounded-button border transition-colors ${getCountryButtonStyle()}`}
                aria-label="Select country"
              >
                <span className="text-sm font-medium hidden sm:inline">
                  {currency.symbol}
                </span>
                <span className="text-xs font-medium sm:hidden">
                  {currency.code}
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

              {/* Dropdown Menu */}
              {isCountryDropdownOpen && (
                <div className={`absolute right-0 mt-2 w-48 rounded-button shadow-lg z-50 ${
                  useLightVariant
                    ? 'bg-background border border-border'
                    : shouldUseTransparentHeader
                    ? 'bg-black/95 backdrop-blur-md border border-white/10'
                    : 'bg-background border border-border'
                }`}>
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
                            ? 'text-primary font-semibold'
                            : useLightVariant
                            ? 'text-text-primary hover:bg-surface'
                            : shouldUseTransparentHeader
                            ? 'text-white hover:bg-white/10'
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

            {/* Login Button */}
            <Link
              to="/login"
              className="hidden sm:inline-flex px-4 py-2 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
            >
              Login
            </Link>

            {/* Mobile Menu Button */}
            <button
              className={`md:hidden p-2 transition-colors ${getIconColor()}`}
              onClick={() => {
                if (isMenuOpen) {
                  handleCloseMenu()
                } else {
                  setIsMenuOpen(true)
                }
              }}
              aria-label="Toggle menu"
            >
              {isMenuOpen ? (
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
              ) : (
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
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
    
    {/* Mobile Side Navigation - Outside header for proper z-index */}
    {(isMenuOpen || isClosing) && (
      <>
        {/* Backdrop */}
        <div
          className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden transition-opacity duration-300 ${
            isClosing ? 'opacity-0' : 'opacity-100'
          }`}
          onClick={handleCloseMenu}
          style={{
            animation: isClosing ? 'fadeOut 0.3s ease-out' : 'fadeIn 0.3s ease-out',
          }}
        />
        
        {/* Side Navigation Panel */}
        <div 
          className={`fixed top-0 right-0 h-full w-80 max-w-[85vw] bg-black/95 backdrop-blur-md z-50 md:hidden transition-transform duration-300 ease-out ${
            isClosing ? 'translate-x-full' : 'translate-x-0'
          }`}
          style={{
            animation: isClosing 
              ? 'slideOutToRight 0.3s ease-out' 
              : 'slideInFromRight 0.3s ease-out',
          }}
        >
          <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <Link
                to="/"
                className="flex items-center space-x-2"
                onClick={handleCloseMenu}
              >
                <img 
                  src={useLightVariant ? "/images/logo-light.png" : "/images/logo-dark.png"}
                  alt="Passpro Logo" 
                  className="h-8 w-auto"
                />
              </Link>
              <button
                    onClick={handleCloseMenu}
                className="p-2 text-white hover:text-primary transition-colors"
                aria-label="Close menu"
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

            {/* Navigation Links */}
            <nav className="flex-1 px-6 py-8 space-y-6 overflow-y-auto">
              <Link
                to="/explore"
                className={`block font-semibold text-lg transition-colors ${
                  isActive('/explore')
                    ? 'text-primary'
                    : 'text-white hover:text-primary'
                }`}
                    onClick={handleCloseMenu}
              >
                Explore
              </Link>
              <Link
                to="/pricing"
                className={`block font-semibold text-lg transition-colors ${
                  isActive('/pricing')
                    ? 'text-primary'
                    : 'text-white hover:text-primary'
                }`}
                    onClick={handleCloseMenu}
              >
                Pricing
              </Link>
              <Link
                to="/blog"
                className={`block font-semibold text-lg transition-colors ${
                  isActive('/blog')
                    ? 'text-primary'
                    : 'text-white hover:text-primary'
                }`}
                    onClick={handleCloseMenu}
              >
                Blog
              </Link>
            </nav>

            {/* Bottom Actions */}
            <div className="p-6 border-t border-white/10 space-y-4">
              {/* Search Button */}
              <button
                className="w-full flex items-center justify-center p-3 text-white hover:text-primary transition-colors border border-white/20 rounded-button hover:border-primary"
                    onClick={handleCloseMenu}
              >
                <svg
                  className="w-5 h-5 mr-2"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                Search
              </button>
              
              {/* Login Button */}
              <Link
                to="/login"
                className="block w-full px-4 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors text-center"
                    onClick={handleCloseMenu}
              >
                Login
              </Link>
            </div>
          </div>
        </div>
      </>
    )}
    
    {/* Search Overlay */}
    <SearchOverlay isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  )
}

export default Header

