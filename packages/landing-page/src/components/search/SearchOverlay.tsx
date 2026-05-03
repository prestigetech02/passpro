import { useState, useRef, useEffect } from 'react'
import { useCurrency } from '../../contexts/CurrencyContext'

interface SearchOverlayProps {
  isOpen: boolean
  onClose: () => void
}

function SearchOverlay({ isOpen, onClose }: SearchOverlayProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCountry, setSelectedCountry] = useState('Nigeria')
  const [selectedEventType, setSelectedEventType] = useState('All Events')
  const [selectedPrice, setSelectedPrice] = useState('Price')
  const [selectedDate, setSelectedDate] = useState('Date')
  
  const [isCountryOpen, setIsCountryOpen] = useState(false)
  const [isEventTypeOpen, setIsEventTypeOpen] = useState(false)
  const [isPriceOpen, setIsPriceOpen] = useState(false)
  const [isDateOpen, setIsDateOpen] = useState(false)
  
  const searchInputRef = useRef<HTMLInputElement>(null)
  const countryRef = useRef<HTMLDivElement>(null)
  const eventTypeRef = useRef<HTMLDivElement>(null)
  const priceRef = useRef<HTMLDivElement>(null)
  const dateRef = useRef<HTMLDivElement>(null)

  const countries = ['Nigeria', 'Ghana', 'Kenya', 'South Africa']
  const eventTypes = ['All Events', 'Concert', 'Conference', 'Workshop', 'Festival', 'Sports']
  const { currency } = useCurrency()
  
  const priceOptions = [
    'Price', 
    'Free', 
    `Under ${currency.symbol}5,000`, 
    `${currency.symbol}5,000 - ${currency.symbol}10,000`, 
    `${currency.symbol}10,000+`
  ]
  const dateOptions = ['Date', 'Today', 'This Week', 'This Month', 'Next Month']

  // Focus search input when overlay opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [isOpen])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(event.target as Node)) {
        setIsCountryOpen(false)
      }
      if (eventTypeRef.current && !eventTypeRef.current.contains(event.target as Node)) {
        setIsEventTypeOpen(false)
      }
      if (priceRef.current && !priceRef.current.contains(event.target as Node)) {
        setIsPriceOpen(false)
      }
      if (dateRef.current && !dateRef.current.contains(event.target as Node)) {
        setIsDateOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Close on Escape key
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        onClose()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-white animate-in fade-in duration-200">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        {/* Close Button */}
        <div className="flex justify-end mb-8">
          <button
            onClick={onClose}
            className="p-2 text-text-primary hover:text-primary transition-colors"
            aria-label="Close search"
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

        {/* Search Heading */}
        <h2 className="text-3xl md:text-4xl font-bold text-text-primary mb-6">
          Search
        </h2>

        {/* Search Bar */}
        <div className="relative mb-8">
          <div className="relative">
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2">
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
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-12 pr-12 py-4 text-lg border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 transform -translate-y-1/2 p-1 text-text-secondary hover:text-text-primary transition-colors"
                aria-label="Clear search"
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
            )}
          </div>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-3">
          {/* Country Filter */}
          <div className="relative" ref={countryRef}>
            <button
              onClick={() => {
                setIsCountryOpen(!isCountryOpen)
                setIsEventTypeOpen(false)
                setIsPriceOpen(false)
                setIsDateOpen(false)
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-button hover:bg-black/90 transition-colors"
            >
              <span className="font-medium">{selectedCountry}</span>
              <svg
                className={`w-4 h-4 transition-transform ${
                  isCountryOpen ? 'rotate-180' : ''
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
            {isCountryOpen && (
              <div className="absolute top-full left-0 mt-2 w-48 bg-white border border-border rounded-button shadow-lg z-10">
                <div className="py-2">
                  {countries.map((country) => (
                    <button
                      key={country}
                      onClick={() => {
                        setSelectedCountry(country)
                        setIsCountryOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        selectedCountry === country
                          ? 'bg-surface text-primary font-semibold'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      {country}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Event Type Filter */}
          <div className="relative" ref={eventTypeRef}>
            <button
              onClick={() => {
                setIsEventTypeOpen(!isEventTypeOpen)
                setIsCountryOpen(false)
                setIsPriceOpen(false)
                setIsDateOpen(false)
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-black text-white rounded-button hover:bg-black/90 transition-colors"
            >
              <span className="font-medium">{selectedEventType}</span>
              <svg
                className={`w-4 h-4 transition-transform ${
                  isEventTypeOpen ? 'rotate-180' : ''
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
            {isEventTypeOpen && (
              <div className="absolute top-full left-0 mt-2 w-48 bg-white border border-border rounded-button shadow-lg z-10">
                <div className="py-2">
                  {eventTypes.map((type) => (
                    <button
                      key={type}
                      onClick={() => {
                        setSelectedEventType(type)
                        setIsEventTypeOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        selectedEventType === type
                          ? 'bg-surface text-primary font-semibold'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Price Filter */}
          <div className="relative" ref={priceRef}>
            <button
              onClick={() => {
                setIsPriceOpen(!isPriceOpen)
                setIsCountryOpen(false)
                setIsEventTypeOpen(false)
                setIsDateOpen(false)
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-white border border-border text-text-primary rounded-button hover:bg-surface transition-colors"
            >
              <span className="font-medium">{selectedPrice}</span>
              <svg
                className={`w-4 h-4 transition-transform ${
                  isPriceOpen ? 'rotate-180' : ''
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
            {isPriceOpen && (
              <div className="absolute top-full left-0 mt-2 w-56 bg-white border border-border rounded-button shadow-lg z-10">
                <div className="py-2">
                  {priceOptions.map((price) => (
                    <button
                      key={price}
                      onClick={() => {
                        setSelectedPrice(price)
                        setIsPriceOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        selectedPrice === price
                          ? 'bg-surface text-primary font-semibold'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      {price === 'Price' ? 'Price' : price}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Date Filter */}
          <div className="relative" ref={dateRef}>
            <button
              onClick={() => {
                setIsDateOpen(!isDateOpen)
                setIsCountryOpen(false)
                setIsEventTypeOpen(false)
                setIsPriceOpen(false)
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-white border border-border text-text-primary rounded-button hover:bg-surface transition-colors"
            >
              <span className="font-medium">{selectedDate}</span>
              <svg
                className={`w-4 h-4 transition-transform ${
                  isDateOpen ? 'rotate-180' : ''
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
            {isDateOpen && (
              <div className="absolute top-full left-0 mt-2 w-48 bg-white border border-border rounded-button shadow-lg z-10">
                <div className="py-2">
                  {dateOptions.map((date) => (
                    <button
                      key={date}
                      onClick={() => {
                        setSelectedDate(date)
                        setIsDateOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        selectedDate === date
                          ? 'bg-surface text-primary font-semibold'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      {date}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SearchOverlay

