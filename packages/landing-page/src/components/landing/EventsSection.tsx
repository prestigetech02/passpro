import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useCurrency } from '../../contexts/CurrencyContext'
import EventCard from './EventCard'
import EventCardSkeleton from './EventCardSkeleton'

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

interface Category {
  id: string
  name: string
}

import { API_BASE_URL } from '../../utils/apiConfig'

// Placeholder events data with placeholder images (fallback)
const placeholderEvents: Event[] = [
  {
    id: '1',
    title: "Seli's Bistro presents Monthly Live Band Music with Cedi Band",
    date: 'Fri, 12 Dec',
    location: "Seli's Bistro, Accra",
    price: 0, // Free
    image: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd0?w=400&h=300&fit=crop',
    category: 'Concert',
  },
  {
    id: '2',
    title: 'Tema Masqueraders Carnival 2025',
    date: 'Tue, 23 Dec',
    location: 'VERA, Tema Metropolitan',
    price: 150,
    image: 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=400&h=300&fit=crop',
    category: 'Festival',
  },
  {
    id: '3',
    title: 'CRUISEFEST #TAKEMEHOME EDITION',
    date: 'Sat, 13 Dec',
    location: 'ERIANT INN APARTMENT, MUMMYS JOY EDUCATIONAL CENTRE',
    price: 100,
    image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&h=300&fit=crop',
    category: 'Festival',
  },
  {
    id: '4',
    title: 'XMAS RAVE PARTY',
    date: 'Sat, 27 Dec',
    location: 'Pera Lounge and Bar, Adenta Municipal',
    price: 50,
    image: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&h=300&fit=crop',
    category: 'Festival',
  },
  {
    id: '5',
    title: 'Xmas Festa Day Tour! Experience Culture, History & Festive Fun',
    date: 'Sat, 27 Dec',
    location: 'Landtours Ghana, Accra',
    price: 1175,
    image: 'https://images.unsplash.com/photo-1539650116574-75c0c6d73a6e?w=400&h=300&fit=crop',
    category: 'Tour',
  },
  {
    id: '6',
    title: 'Tech Innovation Summit 2025',
    date: 'Mon, 15 Dec',
    location: 'Accra International Conference Centre',
    price: 200,
    image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=400&h=300&fit=crop',
    category: 'Conference',
  },
  {
    id: '7',
    title: 'Ghana Music Awards Live',
    date: 'Sun, 21 Dec',
    location: 'National Theatre, Accra',
    price: 150,
    image: 'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd0?w=400&h=300&fit=crop',
    category: 'Concert',
  },
  {
    id: '8',
    title: 'Digital Marketing Workshop',
    date: 'Wed, 18 Dec',
    location: 'Online Event',
    price: 75,
    image: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=400&h=300&fit=crop',
    category: 'Workshop',
  },
  {
    id: '9',
    title: 'Premier League Watch Party',
    date: 'Sat, 20 Dec',
    location: 'Sports Bar, Accra',
    price: 30,
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=400&h=300&fit=crop',
    category: 'Sports',
  },
  {
    id: '10',
    title: 'Jazz Night Under the Stars',
    date: 'Fri, 19 Dec',
    location: 'Skybar, Accra',
    price: 120,
    image: 'https://images.unsplash.com/photo-1415201364774-f6f0bb35f28f?w=400&h=300&fit=crop',
    category: 'Concert',
  },
  {
    id: '11',
    title: 'Startup Pitch Competition',
    date: 'Thu, 17 Dec',
    location: 'Innovation Hub, Accra',
    price: 0, // Free
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?w=400&h=300&fit=crop',
    category: 'Conference',
  },
  {
    id: '12',
    title: 'Cooking Masterclass',
    date: 'Sun, 14 Dec',
    location: 'Culinary School, Accra',
    price: 80,
    image: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=400&h=300&fit=crop',
    category: 'Workshop',
  },
  {
    id: '13',
    title: 'Beach Volleyball Tournament',
    date: 'Sat, 20 Dec',
    location: 'Labadi Beach, Accra',
    price: 25,
    image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=300&fit=crop',
    category: 'Sports',
  },
  {
    id: '14',
    title: 'Cultural Heritage Tour',
    date: 'Mon, 16 Dec',
    location: 'Various Locations, Accra',
    price: 90,
    image: 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=400&h=300&fit=crop',
    category: 'Tour',
  },
  {
    id: '15',
    title: 'New Year Countdown Festival',
    date: 'Tue, 31 Dec',
    location: 'Independence Square, Accra',
    price: 300,
    image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&h=300&fit=crop',
    category: 'Festival',
  },
]

function EventsSection() {
  const [selectedCategory, setSelectedCategory] = useState('All Events')
  const [categories, setCategories] = useState<Category[]>([])
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const { currency } = useCurrency()

  // Fetch categories from backend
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
      }
    }

    fetchCategories()
  }, [])

  useEffect(() => {
    const fetchFeaturedEvents = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/events?featured=true&limit=15`)
        
        if (!response.ok) {
          console.error('Events API error:', response.status, response.statusText)
          setEvents(placeholderEvents)
          setLoading(false)
          return
        }
        
        const data = await response.json()
        console.log('Events API response:', data)

        if (data.success && data.data && Array.isArray(data.data) && data.data.length > 0) {
          // Transform backend events to frontend format
          const transformedEvents: Event[] = data.data.map((event: BackendEvent) => {
            // Format date
            const date = new Date(event.start_date)
            const formattedDate = date.toLocaleDateString('en-US', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            })

            // Format location as "venue name, state"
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
            // Backend now provides display_price which includes platform fees
            // Fallback to min_price if display_price is not available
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
            } 
            // Otherwise, calculate from ticket_categories if available
            else if (event.ticket_categories && Array.isArray(event.ticket_categories) && event.ticket_categories.length > 0) {
              const validPrices = event.ticket_categories
                .filter(tc => tc && tc.price !== null && tc.price !== undefined)
                .map(tc => Number(tc.price))
                .filter(price => !isNaN(price) && price >= 0)
              
              if (validPrices.length > 0) {
                const minTicketPrice = Math.min(...validPrices)
                // Only set to undefined if all prices are 0 (truly free)
                const allZero = validPrices.every(p => p === 0)
                if (!allZero) {
                  // If we have ticket prices but no display_price, we'd need to calculate fees
                  // For now, use min_price as fallback (backend should provide display_price)
                  displayPrice = minTicketPrice
                } else {
                  displayPrice = undefined // Show as "Free"
                }
              }
            }

            // Map category name or use default
            const categoryName = event.category_name || 'Concert'

            // Ensure image URL is absolute (handle both relative and absolute URLs)
            // Check both image_url and cover_image_url
            let imageUrl = event.image_url || event.cover_image_url || ''
            if (imageUrl && !imageUrl.startsWith('http') && !imageUrl.startsWith('//')) {
              // If it's a relative URL, make it absolute using the API base URL
              imageUrl = `${API_BASE_URL.replace('/api/v1', '')}${imageUrl}`
            }

            return {
              id: event.id,
              title: event.title,
              date: formattedDate,
              location: location,
              price: displayPrice, // Use display_price (inclusive of fees) for display on cards
              image: imageUrl, // Use processed image_url from backend
              category: categoryName,
            }
          })

          console.log('Transformed events:', transformedEvents)
          setEvents(transformedEvents)
        } else {
          console.warn('No events data in response or empty array, using placeholders')
          // Fallback to placeholder events if API fails or returns no data
          setEvents(placeholderEvents)
        }
      } catch (error) {
        console.error('Error fetching featured events:', error)
        // Fallback to placeholder events on error
        setEvents(placeholderEvents)
      } finally {
        setLoading(false)
      }
    }

    fetchFeaturedEvents()
  }, [])

  const filteredEvents =
    selectedCategory === 'All Events'
      ? events
      : events.filter((event) => {
          // Match by category name (case-insensitive)
          return event.category?.toLowerCase() === selectedCategory.toLowerCase()
        })

  // Get unique category names from events for filtering
  const eventCategories = Array.from(new Set(events.map(e => e.category))).filter(Boolean)
  // Combine backend categories with event categories, ensuring "All Events" is first
  const allCategories = ['All Events', ...categories.map(c => c.name), ...eventCategories.filter(ec => !categories.some(c => c.name === ec))]
  const uniqueCategories = Array.from(new Set(allCategories))

  return (
    <section className="py-16 md:py-20 bg-primary/5">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-text-primary mb-8 text-center">
          Featured <span className="text-primary">Events</span>
        </h2>

        {/* Categories - Horizontally Scrollable */}
        <div className="mb-12">
          <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4">
            <div className="flex gap-3" style={{ width: 'max-content' }}>
              {uniqueCategories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap flex-shrink-0 ${
                    selectedCategory === category
                      ? 'bg-primary text-white'
                      : 'bg-surface text-text-primary hover:bg-surface/80 border border-border'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <>
            {/* Desktop: Skeleton Grid (5 columns) */}
            <div className="hidden lg:grid lg:grid-cols-5 gap-6">
              {Array.from({ length: 15 }).map((_, index) => (
                <EventCardSkeleton key={index} />
              ))}
            </div>

            {/* Mobile & Tablet: Single Horizontal Carousel */}
            <div className="lg:hidden">
              <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                  {Array.from({ length: 15 }).map((_, index) => (
                    <div key={index} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                      <EventCardSkeleton />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : filteredEvents.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-text-secondary">No events found in this category.</p>
          </div>
        ) : (
          <>
            {/* Desktop: Grid (5 columns) */}
            <div className="hidden lg:grid lg:grid-cols-5 gap-6">
              {filteredEvents.slice(0, 15).map((event) => (
                <EventCard key={event.id} event={event} currency={currency} />
              ))}
            </div>

            {/* Mobile & Tablet: Single Horizontal Carousel */}
            <div className="lg:hidden">
              <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
                <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
                  {filteredEvents.slice(0, 15).map((event) => (
                    <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                      <EventCard event={event} currency={currency} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )}

        {/* CTA Button */}
        <div className="flex justify-center mt-12">
          <Link
            to="/explore"
            className="px-8 py-4 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors text-lg"
          >
            Explore more events
          </Link>
        </div>
      </div>
    </section>
  )
}

export default EventsSection

