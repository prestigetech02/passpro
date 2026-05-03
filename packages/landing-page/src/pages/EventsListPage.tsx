import { useState, useEffect } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useCurrency } from '../contexts/CurrencyContext'
import EventCard from '../components/landing/EventCard'
import EventCardSkeleton from '../components/landing/EventCardSkeleton'

interface Event {
  id: string
  title: string
  date: string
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

import { API_BASE_URL } from '../utils/apiConfig'

function EventsListPage() {
  const [searchParams] = useSearchParams()
  const filter = searchParams.get('filter') || 'all'
  const category = searchParams.get('category')
  const { currency } = useCurrency()
  
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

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
      location: location,
      price: displayPrice, // Use display_price (inclusive of fees) for display on cards
      image: imageUrl,
      category: categoryName,
    }
  }

  // Fetch events based on filter
  useEffect(() => {
    const fetchEvents = async () => {
      setLoading(true)
      try {
        let url = `${API_BASE_URL}/events?limit=50`
        
        if (filter === 'recent') {
          url = `${API_BASE_URL}/events?sort=created_at&order=desc&limit=100`
        } else if (filter === 'popular') {
          url = `${API_BASE_URL}/events?popular=true&limit=100`
        } else if (filter === 'free') {
          url = `${API_BASE_URL}/events?limit=200`
        } else if (category) {
          url = `${API_BASE_URL}/events?category=${category}&limit=100`
        }

        const response = await fetch(url)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data && Array.isArray(data.data)) {
            let transformed = data.data.map(transformEvent)
            
            // Filter for free events if needed
            if (filter === 'free') {
              transformed = transformed.filter((event: Event) => event.price === undefined || event.price === 0)
            }
            
            setEvents(transformed)
            setHasMore(transformed.length >= 50)
          }
        }
      } catch (error) {
        console.error('Error fetching events:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchEvents()
  }, [filter, category])

  // Get page title
  const getPageTitle = () => {
    if (category) {
      return `Events in ${category}`
    }
    switch (filter) {
      case 'recent':
        return 'Recently Added Events'
      case 'popular':
        return 'Popular Events'
      case 'free':
        return 'Free Events'
      default:
        return 'All Events'
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header Section */}
      <section className="py-12 bg-surface border-b border-border">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-text-primary mb-2">
                {getPageTitle()}
              </h1>
              <p className="text-text-secondary">
                {events.length > 0 ? `${events.length} events found` : 'Discover amazing events'}
              </p>
            </div>
            <Link
              to="/explore"
              className="text-text-secondary hover:text-primary transition-colors"
            >
              ← Back to Explore
            </Link>
          </div>
        </div>
      </section>

      {/* Events Grid */}
      <section className="py-16">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          {loading ? (
            <>
              {/* Desktop: Skeleton Grid (5 columns) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {Array.from({ length: 20 }).map((_, index) => (
                  <EventCardSkeleton key={index} />
                ))}
              </div>
              {/* Mobile & Tablet: Multiple Independent Carousels (5 cards per carousel) */}
              <div className="lg:hidden space-y-4">
                {Array.from({ length: 4 }).map((_, rowIndex) => (
                  <div key={rowIndex} className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                    <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                      {Array.from({ length: 5 }).map((_, index) => (
                        <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                          <EventCardSkeleton />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : events.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-text-secondary text-lg mb-4">No events found.</p>
              <Link
                to="/explore"
                className="text-primary font-semibold hover:text-primary/80 transition-colors"
              >
                Browse all events →
              </Link>
            </div>
          ) : (
            <>
              {/* Desktop: Grid (5 columns) */}
              <div className="hidden lg:grid lg:grid-cols-5 gap-6">
                {events.map((event) => (
                  <EventCard key={event.id} event={event} currency={currency} />
                ))}
              </div>
              {/* Mobile & Tablet: Multiple Independent Carousels (5 cards per carousel) */}
              <div className="lg:hidden space-y-4">
                {Array.from({ length: Math.ceil(events.length / 5) }).map((_, rowIndex) => (
                  <div key={rowIndex} className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                    <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                      {events.slice(rowIndex * 5, (rowIndex + 1) * 5).map((event) => (
                        <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                          <EventCard event={event} currency={currency} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Load More Button (if needed) */}
              {hasMore && events.length >= 50 && (
                <div className="flex justify-center mt-12">
                  <button
                    onClick={() => setPage(page + 1)}
                    className="px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                  >
                    Load More Events
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  )
}

export default EventsListPage

