import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom'
import { slugify } from '../utils/slugify'
import RecommendedEventsSection from '../components/landing/RecommendedEventsSection'
import TicketModal from '../components/tickets/TicketModal'

interface Event {
  id: string
  title: string
  description?: string
  start_date: string
  end_date?: string
  start_time?: string
  end_time?: string
  venue?: string
  location?: string
  location_city?: string
  location_state?: string
  location_country?: string
  location_address?: string
  location_latitude?: number
  location_longitude?: number
  latitude?: number
  longitude?: number
  image_url?: string
  cover_image_url?: string
  category_id?: string
  category_name?: string
  organizer_id?: string
  organizer_name?: string
  organizer_avatar?: string
  price?: number
}

interface Organizer {
  id: string
  name: string
  avatar?: string
  email?: string
  stats: {
    followerCount: number
    eventCount: number
  }
  isFollowing?: boolean
}

interface BackendTicket {
  id: string
  type_name: string
  price: number | string
  platform_fee?: number // Platform fee amount
  display_price?: number // Price + fee (for display)
  total_price?: number // Alias for display_price
  quantity: number | null
  available?: number | null
  is_group_ticket: boolean
  group_size: number | null
  description?: string
  sold_count?: number
}

import { API_BASE_URL } from '../utils/apiConfig'

function EventDetailsPage() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [event, setEvent] = useState<Event | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false)
  const [tickets, setTickets] = useState<BackendTicket[]>([])
  const [loadingTickets, setLoadingTickets] = useState(false)
  const [organizer, setOrganizer] = useState<Organizer | null>(null)
  const [showFollowModal, setShowFollowModal] = useState(false)

  useEffect(() => {
    const fetchEvent = async () => {
      if (!slug) {
        setError('Event slug is required')
        setLoading(false)
        return
      }

      try {
        let eventId: string | null = null

        // First, try to get eventId from location state (if navigated from event card)
        if (location.state && typeof location.state === 'object' && 'eventId' in location.state) {
          eventId = (location.state as { eventId: string }).eventId
        }

        // If we have eventId, fetch directly
        if (eventId) {
          const response = await fetch(`${API_BASE_URL}/events/${eventId}`)
          
          if (!response.ok) {
            setError('Event not found')
            setLoading(false)
            return
          }

          const data = await response.json()

          if (data.success && data.data) {
            const eventSlug = slugify(data.data.title)
            // Verify slug matches, redirect if not
            if (slug !== eventSlug) {
              navigate(`/events/${eventSlug}`, { replace: true, state: { eventId } })
              return
            }
            setEvent(data.data)
            // Fetch tickets for this event
            fetchEventTickets(data.data.id)
            // Set organizer from event data if available
            if (data.data.organizer_id && data.data.organizer_name) {
              setOrganizer({
                id: data.data.organizer_id,
                name: data.data.organizer_name,
                avatar: data.data.organizer_avatar,
                email: data.data.organizer_email,
                stats: {
                  followerCount: data.data.organizer_stats?.followerCount || 0,
                  eventCount: data.data.organizer_stats?.eventCount || 0,
                },
                isFollowing: data.data.is_following_organizer || false,
              })
            }
          } else {
            setError(data.message || 'Event not found')
          }
        } else {
          // If no eventId, search for events and find by slug
          const searchResponse = await fetch(`${API_BASE_URL}/events?limit=1000`)
          const searchData = await searchResponse.json()

          if (searchData.success && Array.isArray(searchData.data)) {
            // Find event where slugified title matches the URL slug
            const foundEvent = searchData.data.find((e: Event) => {
              const eventSlug = slugify(e.title)
              return eventSlug === slug
            })

            if (foundEvent) {
              const eventSlug = slugify(foundEvent.title)
              // Verify slug matches exactly
              if (slug !== eventSlug) {
                navigate(`/events/${eventSlug}`, { replace: true })
                return
              }
              setEvent(foundEvent)
              // Fetch tickets for this event
              fetchEventTickets(foundEvent.id)
              // Set organizer from event data if available
              if (foundEvent.organizer_id && foundEvent.organizer_name) {
                setOrganizer({
                  id: foundEvent.organizer_id,
                  name: foundEvent.organizer_name,
                  avatar: foundEvent.organizer_avatar,
                  email: foundEvent.organizer_email,
                  stats: {
                    followerCount: foundEvent.organizer_stats?.followerCount || 0,
                    eventCount: foundEvent.organizer_stats?.eventCount || 0,
                  },
                  isFollowing: foundEvent.is_following_organizer || false,
                })
              }
            } else {
              setError('Event not found')
            }
          } else {
            setError('Failed to search events')
          }
        }
      } catch (err) {
        console.error('Error fetching event:', err)
        setError('Failed to load event details')
      } finally {
        setLoading(false)
      }
    }

    fetchEvent()
  }, [slug, location.state, navigate])

  // Function to fetch tickets for an event
  const fetchEventTickets = async (eventId: string) => {
    setLoadingTickets(true)
    try {
      const response = await fetch(`${API_BASE_URL}/tickets/event/${eventId}`)
      
      if (!response.ok) {
        console.error('Failed to fetch tickets:', response.status)
        setTickets([])
        return
      }

      const data = await response.json()

      if (data.success && Array.isArray(data.data)) {
        setTickets(data.data)
      } else {
        setTickets([])
      }
    } catch (err) {
      console.error('Error fetching tickets:', err)
      setTickets([])
    } finally {
      setLoadingTickets(false)
    }
  }

  // Function to handle follow/unfollow
  const handleFollowToggle = async () => {
    if (!organizer || !event) return
    
    const token = localStorage.getItem('accessToken')
    if (!token) {
      // User not authenticated, show modal
      setShowFollowModal(true)
      return
    }
    
    try {
      const url = `${API_BASE_URL}/follows/${organizer.id}/toggle`
      console.log('Follow toggle URL:', url)
      
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        credentials: 'include',
      })
      
      console.log('Follow toggle response status:', response.status)

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.data) {
          // Update organizer state with new follow status and follower count
          setOrganizer(prev => prev ? {
            ...prev,
            isFollowing: data.data.isFollowing,
            stats: {
              ...prev.stats,
              followerCount: data.data.followerCount,
            }
          } : null)
        }
      } else if (response.status === 401) {
        // Token invalid or expired, show modal
        localStorage.removeItem('accessToken')
        setShowFollowModal(true)
      }
    } catch (err) {
      console.error('Error toggling follow:', err)
      // On error, show modal if user might not be authenticated
      setShowFollowModal(true)
    }
  }

  // Function to get share URL and text
  const getShareData = () => {
    if (!event) return { url: '', text: '' }
    
    const eventUrl = `${window.location.origin}/events/${slug}`
    const eventDate = formatDate(event.start_date)
    const eventTime = getTimeRange()
    const eventLocation = getLocation()
    const shareText = `Check out "${event.title}" on ${eventDate} at ${eventTime}. Location: ${eventLocation}. Get your tickets now!`
    
    return { url: eventUrl, text: shareText }
  }

  // Social media share functions
  const shareToWhatsApp = () => {
    const { url, text } = getShareData()
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`
    window.open(whatsappUrl, '_blank')
  }

  const shareToTwitter = () => {
    const { url, text } = getShareData()
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
    window.open(twitterUrl, '_blank')
  }

  const shareToLinkedIn = () => {
    const { url } = getShareData()
    const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`
    window.open(linkedInUrl, '_blank')
  }

  const shareToFacebook = () => {
    const { url } = getShareData()
    const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
    window.open(facebookUrl, '_blank')
  }

  const copyToClipboard = async () => {
    const { url, text } = getShareData()
    const fullText = `${text} ${url}`
    
    try {
      await navigator.clipboard.writeText(fullText)
      // You could add a toast notification here
      alert('Link copied to clipboard!')
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  // Note: Instagram and TikTok don't support direct URL sharing
  // Users would need to copy the link manually
  const shareToInstagram = () => {
    copyToClipboard()
    alert('Link copied! Paste it in your Instagram story or post.')
  }

  const shareToTikTok = () => {
    copyToClipboard()
    alert('Link copied! Paste it in your TikTok video description.')
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const formatTime = (timeString?: string) => {
    if (!timeString) return ''
    // Assuming time is in HH:MM:SS format
    const [hours, minutes] = timeString.split(':')
    const hour = parseInt(hours)
    const ampm = hour >= 12 ? 'PM' : 'AM'
    const displayHour = hour % 12 || 12
    return `${displayHour}:${minutes} ${ampm}`
  }

  const getTimeRange = () => {
    if (!event?.start_time) return ''
    const startTime = formatTime(event.start_time)
    const endTime = event.end_time ? formatTime(event.end_time) : ''
    return endTime ? `${startTime} - ${endTime} WAT` : `${startTime} WAT`
  }

  const getLocation = () => {
    // Format as "venue, state" to match event cards
    if (event?.venue && event.location_state) {
      return `${event.venue}, ${event.location_state}`
    }
    if (event?.venue) return event.venue
    if (event?.location_state) return event.location_state
    if (event?.location) return event.location
    if (event?.location_address) return event.location_address
    if (event?.location_city) {
      return event.location_country 
        ? `${event.location_city}, ${event.location_country}`
        : event.location_city
    }
    return 'Location TBA'
  }

  const getGoogleMapsUrl = () => {
    const lat = event?.latitude || event?.location_latitude
    const lng = event?.longitude || event?.location_longitude
    if (lat && lng) {
      return `https://www.google.com/maps?q=${lat},${lng}`
    }
    if (event?.location_address) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location_address)}`
    }
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(getLocation())}`
  }

  // Uncomment when Google Maps API key is ready
  // const getEmbedMapUrl = () => {
  //   const lat = event?.latitude || event?.location_latitude
  //   const lng = event?.longitude || event?.location_longitude
  //   if (lat && lng) {
  //     return `https://www.google.com/maps/embed/v1/place?key=YOUR_API_KEY&q=${lat},${lng}`
  //   }
  //   // Fallback to search query
  //   const query = event?.location_address || getLocation()
  //   return `https://www.google.com/maps/embed/v1/place?key=YOUR_API_KEY&q=${encodeURIComponent(query)}`
  // }

  const getDaysUntilEvent = () => {
    if (!event?.start_date) return null
    const eventDate = new Date(event.start_date)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    eventDate.setHours(0, 0, 0, 0)
    
    const diffTime = eventDate.getTime() - today.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    // Only show if event is in the future
    if (diffDays > 0) {
      return diffDays
    }
    return null
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-text-secondary">Loading event details...</p>
        </div>
      </div>
    )
  }

  if (error || !event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-text-primary mb-4">Event Not Found</h1>
          <p className="text-text-secondary mb-6">{error || 'The event you are looking for does not exist.'}</p>
          <Link
            to="/"
            className="px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
          >
            Go to Home
          </Link>
        </div>
      </div>
    )
  }

  const eventImageUrl = event.image_url || event.cover_image_url

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section with Blurred Background - Extends behind header */}
      <div className="relative min-h-[300px] -mt-4 md:-mt-20 pt-16 md:pt-4 pb-2 overflow-hidden">
        {/* Background Image with Blur */}
        {eventImageUrl ? (
          <>
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url(${eventImageUrl})`,
                filter: 'blur(40px)',
                transform: 'scale(1.1)',
              }}
            />
            <div className="absolute inset-0 bg-black/30" />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-accent/20" />
        )}
        
        {/* Fade Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
        
        {/* Content */}
        <div className="relative z-10 container mx-auto px-4 sm:px-6 lg:px-8 pt-20">
          {/* Breadcrumb */}
          <nav className="mb-4">
            <div className="flex items-center space-x-2 text-sm text-white/90">
              <Link to="/" className="hover:text-white transition-colors">
                Explore
              </Link>
              <span>/</span>
              <span className="text-white">{event.title}</span>
            </div>
          </nav>

          {/* Badge */}
          {getDaysUntilEvent() !== null && (
            <div className="mb-0">
              <span className="inline-block bg-primary text-white px-4 py-2 rounded-full text-sm font-semibold">
                Upcoming in {getDaysUntilEvent()} {getDaysUntilEvent() === 1 ? 'day' : 'days'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 pt-0 pb-8 -mt-12 relative z-20">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-8 lg:gap-12">
          {/* Left Column - Image and Ticket Button */}
          <div>
            {/* Event Image - 4:4 Aspect Ratio */}
            <div className="relative w-full max-w-md mx-auto lg:mx-0 aspect-square bg-gradient-to-br from-primary/20 to-accent/20 rounded-card overflow-hidden mb-6">
              {eventImageUrl ? (
                <img
                  src={eventImageUrl}
                  alt={event.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement
                    target.style.display = 'none'
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <div className="text-6xl">🎫</div>
                </div>
              )}
            </div>

            {/* Get a Ticket Button - Same width as image */}
            <div className="max-w-md mx-auto lg:mx-0">
              <button
                onClick={() => setIsTicketModalOpen(true)}
                className="w-full px-8 py-4 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors text-lg"
              >
                Book a Ticket
              </button>
            </div>

            {/* Organized by Section */}
            {(organizer || (event && event.organizer_name)) && (
              <div className="max-w-md mx-auto lg:mx-0 mt-6">
                <h3 className="text-sm font-semibold text-text-primary mb-3">Organized by</h3>
                <div className="bg-surface rounded-card p-4 border border-border">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3 flex-1">
                      {/* Organizer Avatar */}
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center overflow-hidden border-2 border-primary flex-shrink-0">
                        {(organizer?.avatar || event?.organizer_avatar) ? (
                          <img 
                            src={organizer?.avatar || event?.organizer_avatar} 
                            alt={organizer?.name || event?.organizer_name || 'Organizer'} 
                            className="w-full h-full object-cover" 
                          />
                        ) : (
                          <span className="text-primary font-bold text-lg">
                            {(organizer?.name || event?.organizer_name || 'O').charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      
                      {/* Organizer Info */}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-text-primary truncate">
                          {organizer?.name || event?.organizer_name || 'Organizer'}
                        </p>
                        <div className="flex items-center gap-4 mt-1">
                          <span className="text-xs text-text-secondary">
                            <span className="font-medium text-text-primary">
                              {organizer?.stats?.followerCount ?? '--'}
                            </span> Followers
                          </span>
                          <span className="text-xs text-text-secondary">
                            <span className="font-medium text-text-primary">
                              {organizer?.stats?.eventCount ?? '--'}
                            </span> Events
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 ml-3">
                      {organizer?.email && (
                        <a
                          href={`mailto:${organizer.email}`}
                          className="px-3 py-1.5 text-sm font-medium text-text-primary border border-border rounded-button hover:border-primary transition-colors"
                        >
                          Contact
                        </a>
                      )}
                      {organizer && organizer.id && (
                        <button
                          onClick={handleFollowToggle}
                          className={`px-3 py-1.5 text-sm font-medium rounded-button transition-colors ${
                            organizer.isFollowing
                              ? 'bg-text-secondary text-white hover:bg-text-secondary/90'
                              : 'bg-error text-white hover:bg-error/90'
                          }`}
                        >
                          {organizer.isFollowing ? 'Following' : 'Follow'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Social Media Share Section */}
            {event && (
              <div className="max-w-md mx-auto lg:mx-0 mt-6">
                <h3 className="text-sm font-semibold text-text-primary mb-3">Share this event</h3>
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    onClick={shareToWhatsApp}
                    className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center hover:bg-green-600 transition-colors"
                    title="Share on WhatsApp"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                    </svg>
                  </button>
                  
                  <button
                    onClick={shareToTwitter}
                    className="w-10 h-10 rounded-full bg-blue-400 text-white flex items-center justify-center hover:bg-blue-500 transition-colors"
                    title="Share on Twitter"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M23.953 4.57a10 10 0 01-2.825.775 4.958 4.958 0 002.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 00-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 00-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 01-2.228-.616v.06a4.923 4.923 0 003.946 4.827 4.996 4.996 0 01-2.212.085 4.936 4.936 0 004.604 3.417 9.867 9.867 0 01-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 007.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0024 4.59z"/>
                    </svg>
                  </button>

                  <button
                    onClick={shareToLinkedIn}
                    className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center hover:bg-blue-700 transition-colors"
                    title="Share on LinkedIn"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                    </svg>
                  </button>

                  <button
                    onClick={shareToFacebook}
                    className="w-10 h-10 rounded-full bg-blue-700 text-white flex items-center justify-center hover:bg-blue-800 transition-colors"
                    title="Share on Facebook"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                    </svg>
                  </button>

                  <button
                    onClick={shareToInstagram}
                    className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white flex items-center justify-center hover:from-purple-600 hover:to-pink-600 transition-colors"
                    title="Share on Instagram"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                    </svg>
                  </button>

                  <button
                    onClick={shareToTikTok}
                    className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center hover:bg-gray-800 transition-colors"
                    title="Share on TikTok"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
                    </svg>
                  </button>

                  <button
                    onClick={copyToClipboard}
                    className="w-10 h-10 rounded-full bg-gray-600 text-white flex items-center justify-center hover:bg-gray-700 transition-colors"
                    title="Copy link"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Event Details */}
          <div>
            {/* Event Title */}
            <h1 className="text-3xl sm:text-4xl font-bold text-text-primary mb-6">
              {event.title}
            </h1>

            {/* Event Info */}
            <div className="space-y-4 mb-8">
              {/* Date */}
              <div className="flex items-start">
                <svg
                  className="w-5 h-5 mr-3 mt-1 flex-shrink-0 text-text-secondary"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span className="text-text-primary">
                  {formatDate(event.start_date)}
                </span>
              </div>

              {/* Time */}
              {event.start_time && (
                <div className="flex items-start">
                  <svg
                    className="w-5 h-5 mr-3 mt-1 flex-shrink-0 text-text-secondary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span className="text-text-primary">{getTimeRange()}</span>
                </div>
              )}

              {/* Location */}
              <div className="flex items-start">
                <svg
                  className="w-5 h-5 mr-3 mt-1 flex-shrink-0 text-text-secondary"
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
                <span className="text-text-primary">{getLocation()}</span>
              </div>
            </div>

            {/* About this event */}
            {event.description && (
              <div className="mb-8">
                <h2 className="text-xl font-bold text-text-primary mb-4">
                  About this event
                </h2>
                <p className="text-text-secondary leading-relaxed">
                  {event.description}
                </p>
              </div>
            )}

            {/* Directions */}
            <div>
              <h2 className="text-xl font-bold text-text-primary mb-4">
                Directions
              </h2>
              <div className="rounded-card overflow-hidden border border-border">
                {/* Map Embed - Note: You'll need to add your Google Maps API key */}
                <div className="w-full h-64 bg-surface flex items-center justify-center">
                  <div className="text-center p-4">
                    <p className="text-text-secondary mb-4">
                      Map view will be available with Google Maps API key
                    </p>
                    <a
                      href={getGoogleMapsUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center px-4 py-2 bg-primary text-white rounded-button hover:bg-primary/90 transition-colors"
                    >
                      <span>Open in Google Maps</span>
                      <svg
                        className="w-4 h-4 ml-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                    </a>
                  </div>
                </div>
                {/* Uncomment and add your Google Maps API key when ready */}
                {/* <iframe
                  width="100%"
                  height="256"
                  style={{ border: 0 }}
                  loading="lazy"
                  allowFullScreen
                  referrerPolicy="no-referrer-when-downgrade"
                  src={getEmbedMapUrl()}
                ></iframe> */}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recommended Events Section */}
      <RecommendedEventsSection />

      {/* Ticket Modal */}
      {event && (
        <TicketModal
          isOpen={isTicketModalOpen}
          onClose={() => setIsTicketModalOpen(false)}
          eventTitle={event.title}
          eventId={event.id}
          ticketCategories={tickets.map((ticket) => {
            // Calculate available quantity
            let availableQuantity: number | undefined = undefined
            if (ticket.quantity !== null && ticket.quantity !== undefined) {
              availableQuantity = Math.max(0, ticket.quantity - (ticket.sold_count || 0))
            }

            const basePrice = typeof ticket.price === 'string' ? parseFloat(ticket.price) : ticket.price
            const platformFee = ticket.platform_fee || 0
            const displayPrice = ticket.display_price || ticket.total_price || (basePrice + platformFee)

            return {
              id: ticket.id,
              name: ticket.type_name,
              price: basePrice, // Original ticket price (for breakdown display)
              platformFee: platformFee, // Platform fee amount
              displayPrice: displayPrice, // Total price (price + fee) for display
              type: ticket.is_group_ticket ? ('group' as const) : ('single' as const),
              available_quantity: availableQuantity,
              description: ticket.description,
            }
          })}
          loading={loadingTickets}
        />
      )}

      {/* Follow Organizer Modal */}
      {showFollowModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowFollowModal(false)}>
          <div className="bg-background rounded-lg border border-border max-w-md w-full p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-center">
              {/* Icon */}
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-primary/10 mb-4">
                <svg className="h-8 w-8 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              
              {/* Title */}
              <h3 className="text-xl font-bold text-text-primary mb-2">Follow Organizer</h3>
              
              {/* Message */}
              <p className="text-text-secondary mb-6">
                To follow this organizer and get updates on their events, please download our mobile app and create an account.
              </p>
              
              {/* App Store Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                <a
                  href="https://apps.apple.com/app/passpro"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C1.79 15.25 4.23 5.59 9.26 5.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 5.48c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                  </svg>
                  <span className="font-medium">App Store</span>
                </a>
                <a
                  href="https://play.google.com/store/apps/details?id=com.passpro.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center px-4 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M3,20.5V3.5C3,2.91 3.34,2.39 3.84,2.15L13.69,12L3.84,21.85C3.34,21.6 3,21.09 3,20.5M16.81,15.12L6.05,21.34L14.54,12.85L16.81,15.12M20.16,10.81C20.5,11.08 20.75,11.5 20.75,12C20.75,12.5 20.5,12.92 20.16,13.19L16.81,15.12L14.54,12.85L16.81,10.81L20.16,10.81M6.05,2.66L16.81,8.88L14.54,11.15L6.05,2.66Z"/>
                  </svg>
                  <span className="font-medium">Google Play</span>
                </a>
              </div>
              
              {/* Close Button */}
              <button
                onClick={() => setShowFollowModal(false)}
                className="w-full px-6 py-3 border border-border rounded-lg text-text-primary hover:bg-surface transition-colors font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default EventDetailsPage

