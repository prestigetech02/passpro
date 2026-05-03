import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCurrency } from '../contexts/CurrencyContext'
import EventCard from '../components/landing/EventCard'
import EventCardSkeleton from '../components/landing/EventCardSkeleton'

interface Event {
  id: string
  title: string
  date: string
  startDate: string // Original date for filtering
  location: string
  price?: number
  image: string
  category: string
}

interface BackendEvent {
  id: string
  title: string
  start_date: string
  venue?: string
  location?: string
  location_city?: string
  location_state?: string
  location_country?: string
  location_address?: string
  image_url?: string
  cover_image_url?: string
  category_id?: string
  category_name?: string
  ticket_categories?: Array<{
    id: string
    name: string
    price: number
  }>
  min_price?: number
  display_price?: number // Price inclusive of platform fees
}

interface Category {
  id: string
  name: string
}

import { API_BASE_URL } from '../utils/apiConfig'

function ExplorePage() {
  const { currency } = useCurrency()
  const [featuredEvents, setFeaturedEvents] = useState<Event[]>([])
  const [allEvents, setAllEvents] = useState<Event[]>([])
  const [recentEvents, setRecentEvents] = useState<Event[]>([])
  const [popularEvents, setPopularEvents] = useState<Event[]>([])
  const [freeEvents, setFreeEvents] = useState<Event[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loadingFeatured, setLoadingFeatured] = useState(true)
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [loadingRecent, setLoadingRecent] = useState(true)
  const [loadingPopular, setLoadingPopular] = useState(true)
  const [loadingFree, setLoadingFree] = useState(true)
  const [loadingCategories, setLoadingCategories] = useState(true)
  
  // Filter states
  const [eventTypeFilter, setEventTypeFilter] = useState('All Events')
  const [priceFilter, setPriceFilter] = useState<string | null>(null)
  const [dateFilter, setDateFilter] = useState<string | null>(null)
  const [isEventTypeDropdownOpen, setIsEventTypeDropdownOpen] = useState(false)
  const [isPriceDropdownOpen, setIsPriceDropdownOpen] = useState(false)
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false)
  const eventTypeDropdownRef = useRef<HTMLDivElement>(null)
  const priceDropdownRef = useRef<HTMLDivElement>(null)
  const dateDropdownRef = useRef<HTMLDivElement>(null)

  // Transform backend event to frontend format
  const transformEvent = (event: BackendEvent): Event => {
    const date = new Date(event.start_date)
    const formattedDate = date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })

    let location = 'Location TBA'
    if (event.venue && event.location_state) {
      location = `${event.venue}, ${event.location_state}`
    } else if (event.venue) {
      location = event.venue
    } else if (event.location_state) {
      location = event.location_state
    } else if (event.location) {
      location = event.location
    } else if (event.location_address) {
      location = event.location_address
    } else if (event.location_city) {
      location = event.location_city
    }

    // Get display price (inclusive of platform fees) or minimum price
    let displayPrice: number | undefined = undefined
    
    // If backend provides display_price (price + fees), use it
    if (event.display_price !== null && event.display_price !== undefined) {
      const price = Number(event.display_price)
      if (!isNaN(price) && price > 0) {
        displayPrice = price
      } else {
        displayPrice = undefined // 0 or invalid means free
      }
    } else if (event.min_price !== null && event.min_price !== undefined) {
      // Fallback to min_price if display_price not available
      const price = Number(event.min_price)
      if (!isNaN(price) && price > 0) {
        displayPrice = price
      } else {
        displayPrice = undefined // 0 or invalid means free
      }
    } else if (event.ticket_categories && Array.isArray(event.ticket_categories) && event.ticket_categories.length > 0) {
      const validPrices = event.ticket_categories
        .filter(tc => tc && tc.price !== null && tc.price !== undefined && String(tc.price) !== '')
        .map(tc => Number(tc.price))
        .filter(price => !isNaN(price) && price >= 0)
      
      if (validPrices.length > 0) {
        const minTicketPrice = Math.min(...validPrices)
        const allZero = validPrices.every(p => p === 0)
        if (!allZero) {
          displayPrice = minTicketPrice
        } else {
          displayPrice = undefined
        }
      }
    }

    const categoryName = event.category_name || 'Concert'
    let imageUrl = event.image_url || event.cover_image_url || ''
    if (imageUrl && !imageUrl.startsWith('http') && !imageUrl.startsWith('//')) {
      imageUrl = `${API_BASE_URL.replace('/api/v1', '')}${imageUrl}`
    }

    return {
      id: event.id,
      title: event.title,
      date: formattedDate,
      startDate: event.start_date, // Keep original date for filtering
      location: location,
      price: displayPrice, // Use display_price (inclusive of fees) for display on cards
      image: imageUrl,
      category: categoryName,
    }
  }

  // Fetch featured events
  useEffect(() => {
    const fetchFeaturedEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?featured=true&limit=10`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            const transformed = data.data.map(transformEvent)
            setFeaturedEvents(transformed)
          }
        }
      } catch (error) {
        console.error('Error fetching featured events:', error)
      } finally {
        setLoadingFeatured(false)
      }
    }
    fetchFeaturedEvents()
  }, [])

  // Fetch all events
  useEffect(() => {
    const fetchAllEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?limit=50`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            const transformed = data.data.map(transformEvent)
            setAllEvents(transformed)
          }
        }
      } catch (error) {
        console.error('Error fetching events:', error)
      } finally {
        setLoadingEvents(false)
      }
    }
    fetchAllEvents()
  }, [])

  // Fetch recently added events
  useEffect(() => {
    const fetchRecentEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?sort=created_at&order=desc&limit=10`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            const transformed = data.data.map(transformEvent)
            setRecentEvents(transformed)
          }
        }
      } catch (error) {
        console.error('Error fetching recent events:', error)
      } finally {
        setLoadingRecent(false)
      }
    }
    fetchRecentEvents()
  }, [])

  // Fetch popular events
  useEffect(() => {
    const fetchPopularEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?popular=true&limit=10`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            const transformed = data.data.map(transformEvent)
            setPopularEvents(transformed)
          }
        }
      } catch (error) {
        console.error('Error fetching popular events:', error)
        // Fallback: use events sorted by some criteria
        if (allEvents.length > 0) {
          const sorted = [...allEvents].sort((a, b) => (b.price || 0) - (a.price || 0))
          setPopularEvents(sorted.slice(0, 10))
        }
      } finally {
        setLoadingPopular(false)
      }
    }
    fetchPopularEvents()
  }, [allEvents])

  // Fetch free events
  useEffect(() => {
    const fetchFreeEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?limit=50`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            const transformed = data.data.map(transformEvent)
            // Filter for free events (price is 0 or undefined)
            const free = transformed.filter((event: Event) => event.price === undefined || event.price === 0)
            setFreeEvents(free.slice(0, 10))
          }
        }
      } catch (error) {
        console.error('Error fetching free events:', error)
        // Fallback: filter from all events
        if (allEvents.length > 0) {
          const free = allEvents.filter((event: Event) => event.price === undefined || event.price === 0)
          setFreeEvents(free.slice(0, 10))
        }
      } finally {
        setLoadingFree(false)
      }
    }
    fetchFreeEvents()
  }, [allEvents])

  // Fetch categories
  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/categories`)
        const data = await response.json()
        if (data.success && data.data && Array.isArray(data.data)) {
          setCategories(data.data)
        }
      } catch (error) {
        console.error('Error fetching categories:', error)
      } finally {
        setLoadingCategories(false)
      }
    }
    fetchCategories()
  }, [])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (eventTypeDropdownRef.current && !eventTypeDropdownRef.current.contains(event.target as Node)) {
        setIsEventTypeDropdownOpen(false)
      }
      if (priceDropdownRef.current && !priceDropdownRef.current.contains(event.target as Node)) {
        setIsPriceDropdownOpen(false)
      }
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(event.target as Node)) {
        setIsDateDropdownOpen(false)
      }
    }

    if (isEventTypeDropdownOpen || isPriceDropdownOpen || isDateDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isEventTypeDropdownOpen, isPriceDropdownOpen, isDateDropdownOpen])

  // Filter function
  const filterEvents = (events: Event[]): Event[] => {
    let filtered = [...events]

    // Filter by event type (All Events, Free events, Paid events)
    if (eventTypeFilter === 'Free events') {
      filtered = filtered.filter(event => event.price === undefined || event.price === 0)
    } else if (eventTypeFilter === 'Paid events') {
      filtered = filtered.filter(event => event.price !== undefined && event.price > 0)
    }

    // Filter by price range
    if (priceFilter === 'Under 5,000') {
      filtered = filtered.filter(event => {
        const price = event.price || 0
        return price > 0 && price < 5000
      })
    } else if (priceFilter === '5,000 to 20,000') {
      filtered = filtered.filter(event => {
        const price = event.price || 0
        return price >= 5000 && price <= 20000
      })
    } else if (priceFilter === '20,000 above') {
      filtered = filtered.filter(event => {
        const price = event.price || 0
        return price > 20000
      })
    }

    // Filter by date
    const today = new Date()
    today.setHours(0, 0, 0, 0)

    if (dateFilter === 'Tomorrow') {
      const tomorrow = new Date(today)
      tomorrow.setDate(today.getDate() + 1)
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.startDate)
        eventDate.setHours(0, 0, 0, 0)
        return eventDate.getTime() === tomorrow.getTime()
      })
    } else if (dateFilter === 'This week') {
      const endOfWeek = new Date(today)
      endOfWeek.setDate(today.getDate() + 7)
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.startDate)
        return eventDate >= today && eventDate <= endOfWeek
      })
    } else if (dateFilter === 'This month') {
      const endOfMonth = new Date(today)
      endOfMonth.setMonth(today.getMonth() + 1)
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.startDate)
        return eventDate >= today && eventDate <= endOfMonth
      })
    }

    return filtered
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Explore Page Hero Section - Extends behind header */}
      <section className="relative min-h-[450px] flex flex-col overflow-visible -mt-16 md:-mt-20 pt-16 md:pt-20">
        {/* Background Image - Extends behind header */}
        <div
          className="absolute left-0 right-0 w-full bg-cover bg-center"
          style={{ 
            backgroundImage: `url(/images/hero3.jpg)`,
            top: '-4rem',
            height: 'calc(100% + 4rem)',
            minHeight: 'calc(450px + 4rem)'
          }}
        />

        {/* Black Overlay - Extends behind header */}
        <div 
          className="absolute left-0 right-0 w-full bg-black/60"
          style={{ 
            top: '-4rem',
            height: 'calc(100% + 4rem)',
            minHeight: 'calc(450px + 4rem)'
          }}
        />

        {/* Main Content */}
        <div className="relative z-10 flex-1 flex items-start justify-center pt-8">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="max-w-4xl mx-auto text-center">
              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 drop-shadow-lg">
                Discover Amazing Events
              </h1>
              <p className="text-lg sm:text-xl md:text-2xl text-white/90 mb-8 max-w-2xl mx-auto drop-shadow-md">
                Find and explore exciting events happening near you. From concerts to conferences, discover your next great experience.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Filters Section */}
      <section className="py-8 bg-background border-b border-border">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-nowrap sm:flex-wrap items-center justify-center gap-2 sm:gap-3 overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            {/* All Events Filter */}
            <div className="relative flex-shrink-0" ref={eventTypeDropdownRef}>
              <button
                onClick={() => setIsEventTypeDropdownOpen(!isEventTypeDropdownOpen)}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-button font-medium transition-colors flex items-center text-[12px] sm:text-base ${
                  eventTypeFilter === 'All Events'
                    ? 'bg-text-primary text-white'
                    : 'bg-background text-text-primary border border-border hover:border-primary'
                }`}
              >
                {eventTypeFilter}
                <svg
                  className={`w-3 h-3 sm:w-4 sm:h-4 ml-1.5 sm:ml-2 transition-transform ${
                    isEventTypeDropdownOpen ? 'rotate-180' : ''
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

              {isEventTypeDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 bg-background border border-border rounded-button shadow-lg z-50">
                  <div className="py-2">
                    <button
                      onClick={() => {
                        setEventTypeFilter('All Events')
                        setIsEventTypeDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        eventTypeFilter === 'All Events'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      All Events
                    </button>
                    <button
                      onClick={() => {
                        setEventTypeFilter('Free events')
                        setIsEventTypeDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        eventTypeFilter === 'Free events'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      Free events
                    </button>
                    <button
                      onClick={() => {
                        setEventTypeFilter('Paid events')
                        setIsEventTypeDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        eventTypeFilter === 'Paid events'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      Paid events
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Price Filter */}
            <div className="relative flex-shrink-0" ref={priceDropdownRef}>
              <button
                onClick={() => setIsPriceDropdownOpen(!isPriceDropdownOpen)}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-button font-medium transition-colors flex items-center text-[12px] sm:text-base ${
                  priceFilter
                    ? 'bg-background text-text-primary border border-primary'
                    : 'bg-background text-text-primary border border-border hover:border-primary'
                }`}
              >
                {priceFilter || 'Price'}
                <svg
                  className={`w-3 h-3 sm:w-4 sm:h-4 ml-1.5 sm:ml-2 transition-transform ${
                    isPriceDropdownOpen ? 'rotate-180' : ''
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

              {isPriceDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-56 bg-background border border-border rounded-button shadow-lg z-50">
                  <div className="py-2">
                    <button
                      onClick={() => {
                        setPriceFilter(null)
                        setIsPriceDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        !priceFilter
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      All Prices
                    </button>
                    <button
                      onClick={() => {
                        setPriceFilter('Under 5,000')
                        setIsPriceDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        priceFilter === 'Under 5,000'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      Under 5,000
                    </button>
                    <button
                      onClick={() => {
                        setPriceFilter('5,000 to 20,000')
                        setIsPriceDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        priceFilter === '5,000 to 20,000'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      5,000 to 20,000
                    </button>
                    <button
                      onClick={() => {
                        setPriceFilter('20,000 above')
                        setIsPriceDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        priceFilter === '20,000 above'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      20,000 above
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Date Filter */}
            <div className="relative flex-shrink-0" ref={dateDropdownRef}>
              <button
                onClick={() => setIsDateDropdownOpen(!isDateDropdownOpen)}
                className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-button font-medium transition-colors flex items-center text-[12px] sm:text-base ${
                  dateFilter
                    ? 'bg-background text-text-primary border border-primary'
                    : 'bg-background text-text-primary border border-border hover:border-primary'
                }`}
              >
                {dateFilter || 'Date'}
                <svg
                  className={`w-3 h-3 sm:w-4 sm:h-4 ml-1.5 sm:ml-2 transition-transform ${
                    isDateDropdownOpen ? 'rotate-180' : ''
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

              {isDateDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 bg-background border border-border rounded-button shadow-lg z-50">
                  <div className="py-2">
                    <button
                      onClick={() => {
                        setDateFilter(null)
                        setIsDateDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        !dateFilter
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      All Dates
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('Tomorrow')
                        setIsDateDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        dateFilter === 'Tomorrow'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      Tomorrow
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('This week')
                        setIsDateDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        dateFilter === 'This week'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      This week
                    </button>
                    <button
                      onClick={() => {
                        setDateFilter('This month')
                        setIsDateDropdownOpen(false)
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        dateFilter === 'This month'
                          ? 'text-primary font-semibold bg-primary/10'
                          : 'text-text-primary hover:bg-surface'
                      }`}
                    >
                      This month
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Events Section - 5 cards per row, 2 rows */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary mb-8 text-center">
            Featured <span className="text-primary">Events</span>
          </h2>
          
          {loadingFeatured ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 10 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : featuredEvents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-text-secondary">No featured events available.</p>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {filterEvents(featuredEvents).slice(0, 10).map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} featured={true} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(featuredEvents).slice(0, 5).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} featured={true} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(featuredEvents).slice(5, 10).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} featured={true} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Categories Badges - Scrollable Horizontally */}
      <section className="py-12 bg-surface">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-6 text-center">
            Browse by <span className="text-primary">Category</span>
          </h2>
          
          {loadingCategories ? (
            <div className="flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : (
            <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4">
              <div className="flex gap-3" style={{ width: 'max-content' }}>
                {categories.map((category) => (
                  <Link
                    key={category.id}
                    to={`/events/list?category=${encodeURIComponent(category.name)}`}
                    className="px-6 py-3 bg-background text-text-primary font-medium rounded-full border border-border hover:border-primary hover:bg-primary/5 transition-colors whitespace-nowrap flex-shrink-0"
                  >
                    {category.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Recently Added Events Section */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary">
              Recently Added <span className="text-primary">Events</span>
            </h2>
            <Link
              to="/events/list?filter=recent"
              className="text-primary font-semibold hover:text-primary/80 transition-colors"
            >
              See all →
            </Link>
          </div>
          
          {loadingRecent ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 10 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : recentEvents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-text-secondary">No recently added events available.</p>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {filterEvents(recentEvents).slice(0, 10).map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(recentEvents).slice(0, 5).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(recentEvents).slice(5, 10).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Popular Events Section */}
      <section className="py-16 bg-surface">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary">
              Popular <span className="text-primary">Events</span>
            </h2>
            <Link
              to="/events/list?filter=popular"
              className="text-primary font-semibold hover:text-primary/80 transition-colors"
            >
              See all →
            </Link>
          </div>
          
          {loadingPopular ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 10 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : popularEvents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-text-secondary">No popular events available.</p>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {filterEvents(popularEvents).slice(0, 10).map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(popularEvents).slice(0, 5).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(popularEvents).slice(5, 10).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Free Events Section */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary">
              Free <span className="text-primary">Events</span>
            </h2>
            <Link
              to="/events/list?filter=free"
              className="text-primary font-semibold hover:text-primary/80 transition-colors"
            >
              See all →
            </Link>
          </div>
          
          {loadingFree ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 10 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : freeEvents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-text-secondary">No free events available.</p>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns, 2 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {filterEvents(freeEvents).slice(0, 10).map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} />
                ))}
              </div>
              {/* Mobile & Tablet: 2 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(freeEvents).slice(0, 5).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {filterEvents(freeEvents).slice(5, 10).map((event) => (
                      <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCard event={event} currency={currency} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* All Events Section - 5 cards per row */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary mb-8 text-center">
            All <span className="text-primary">Events</span>
          </h2>
          
          {loadingEvents ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns, 3 rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 15 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: 3 Independent Carousels */}
              <div className="lg:hidden space-y-4">
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                  <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                        <EventCardSkeleton />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          ) : allEvents.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-text-secondary">No events available.</p>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns, multiple rows) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {filterEvents(allEvents).map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} />
                ))}
              </div>
              {/* Mobile & Tablet: Multiple Independent Carousels (5 cards per carousel) */}
              <div className="lg:hidden space-y-4">
                {Array.from({ length: Math.ceil(filterEvents(allEvents).length / 5) }).map((_, rowIndex) => (
                  <div key={rowIndex} className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                    <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                      {filterEvents(allEvents).slice(rowIndex * 5, (rowIndex + 1) * 5).map((event) => (
                        <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                          <EventCard event={event} currency={currency} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  )
}

export default ExplorePage

