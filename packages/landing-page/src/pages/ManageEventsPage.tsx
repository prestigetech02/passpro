import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAuthenticated } from '../services/authApi'
import { API_BASE_URL } from '../utils/apiConfig'

interface Event {
  id: string
  title: string
  description: string
  venue: string
  location_country: string
  is_featured: boolean
  start_date: string
  status: 'draft' | 'published' | 'cancelled' | 'completed'
  organizer_name?: string
  organizer_id?: string
  created_at: string
  tickets_sold?: number
  total_tickets_sold?: number
}

function ManageEventsPage() {
  const navigate = useNavigate()
  const [events, setEvents] = useState<Event[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalResults, setTotalResults] = useState(0)
  const itemsPerPage = 15

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login')
      return
    }

    fetchEvents()
  }, [navigate, statusFilter, currentPage])

  const fetchEvents = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('accessToken')
      const response = await fetch(`${API_BASE_URL}/events/my-events`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.data) {
          let filteredEvents = data.data

          // Filter by status (map 'published' to 'approved', 'draft' to 'pending')
          if (statusFilter !== 'all') {
            if (statusFilter === 'approved') {
              filteredEvents = filteredEvents.filter((e: Event) => e.status === 'published')
            } else if (statusFilter === 'pending') {
              filteredEvents = filteredEvents.filter((e: Event) => e.status === 'draft')
            } else if (statusFilter === 'rejected') {
              filteredEvents = filteredEvents.filter((e: Event) => e.status === 'cancelled')
            }
          }

          // Filter by search term
          if (searchTerm) {
            filteredEvents = filteredEvents.filter((e: Event) =>
              e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
              e.venue?.toLowerCase().includes(searchTerm.toLowerCase())
            )
          }

          // Fetch tickets sold for each event
          const eventsWithTicketsSold = await Promise.all(
            filteredEvents.map(async (event: Event) => {
              try {
                const ticketsResponse = await fetch(`${API_BASE_URL}/events/${event.id}/tickets`, {
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                })
                
                if (ticketsResponse.ok) {
                  const ticketsData = await ticketsResponse.json()
                  if (ticketsData.success && ticketsData.data) {
                    // Calculate total tickets sold from all tickets
                    const totalSold = ticketsData.data.reduce((sum: number, ticket: any) => {
                      return sum + (ticket.sold_count || 0)
                    }, 0)
                    return { ...event, tickets_sold: totalSold }
                  }
                }
              } catch (error) {
                console.error(`Error fetching tickets for event ${event.id}:`, error)
              }
              return { ...event, tickets_sold: 0 }
            })
          )

          setTotalResults(eventsWithTicketsSold.length)
          setEvents(eventsWithTicketsSold)
        }
      } else {
        console.error('Failed to fetch events:', response.statusText)
      }
    } catch (error) {
      console.error('Error fetching events:', error)
    } finally {
      setLoading(false)
    }
  }

  // Re-fetch when search term changes (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchTerm || statusFilter !== 'all') {
        setCurrentPage(1)
        fetchEvents()
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchTerm])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setCurrentPage(1)
    // fetchEvents will be called by the useEffect
  }

  const handleFeatureToggle = async (eventId: string, isFeatured: boolean) => {
    try {
      const token = localStorage.getItem('accessToken')
      const response = await fetch(`${API_BASE_URL}/events/${eventId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          is_featured: !isFeatured,
        }),
      })

      if (response.ok) {
        // Refresh events
        fetchEvents()
      }
    } catch (error) {
      console.error('Error toggling feature status:', error)
      alert('Failed to update feature status')
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    const formattedDate = date.toLocaleString('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })

    return {
      formatted: formattedDate,
      relative: diffDays === 1 ? '1 Day Ago' : `${diffDays} Days Ago`,
    }
  }

  const getCountryCode = (country: string) => {
    const countryMap: Record<string, string> = {
      Nigeria: 'NG',
      Ghana: 'GH',
      Kenya: 'KE',
      'South Africa': 'ZA',
    }
    return countryMap[country] || country.substring(0, 2).toUpperCase()
  }

  // Pagination
  const totalPages = Math.ceil(totalResults / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedEvents = events.slice(startIndex, endIndex)

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    const maxVisible = 7

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i)
      }
    } else {
      pages.push(1)
      if (currentPage > 3) {
        pages.push('...')
      }
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i)
      }
      if (currentPage < totalPages - 2) {
        pages.push('...')
      }
      pages.push(totalPages)
    }

    return pages
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-text-primary mb-2">Manage Events</h1>
      </div>

      {/* Filters and Search */}
      <div className="mb-6 space-y-4">
        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
            <button
              key={status}
              onClick={() => {
                setStatusFilter(status)
                setCurrentPage(1)
              }}
              className={`px-4 py-2 rounded-button font-medium transition-colors ${
                statusFilter === status
                  ? 'bg-primary text-white'
                  : 'bg-surface border border-border text-text-secondary hover:bg-surface/80'
              }`}
            >
              {status === 'all' ? 'All Events' : status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 relative">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Events"
              className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary pr-12"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-primary text-white rounded-button hover:bg-primary/90 transition-colors flex items-center justify-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span className="hidden sm:inline">Search</span>
          </button>
        </form>
      </div>

      {/* Events Table */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-text-secondary">Loading events...</p>
        </div>
      ) : paginatedEvents.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-text-secondary">No events found</p>
        </div>
      ) : (
        <>
          <div className="bg-surface border border-border rounded-button overflow-hidden mb-6">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-primary/10">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Event Title</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Tickets Sold</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Country</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Featured</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Event Date</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedEvents.map((event) => {
                    const dateInfo = formatDate(event.start_date)
                    return (
                      <tr key={event.id} className="border-t border-border hover:bg-surface/50 transition-colors">
                        <td className="px-4 py-4">
                          <div className="font-medium text-text-primary">{event.title}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-text-primary font-medium">{event.tickets_sold || 0}</div>
                        </td>
                        <td className="px-4 py-4 text-text-primary">
                          {getCountryCode(event.location_country || '')}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                              event.is_featured
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {event.is_featured ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="text-text-primary">{dateInfo.formatted}</div>
                          <div className="text-sm text-text-secondary">{dateInfo.relative}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => handleFeatureToggle(event.id, event.is_featured)}
                              className="px-3 py-1 border border-primary text-primary rounded-button text-sm hover:bg-primary hover:text-white transition-colors"
                            >
                              {event.is_featured ? 'Unfeature' : 'Feature'}
                            </button>
                            <button
                              onClick={() => navigate(`/dashboard/events/${event.id}`)}
                              className="px-3 py-1 border border-primary text-primary rounded-button text-sm hover:bg-primary hover:text-white transition-colors"
                            >
                              Details
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border">
              {paginatedEvents.map((event) => {
                const dateInfo = formatDate(event.start_date)
                return (
                  <div key={event.id} className="p-4 space-y-3">
                    <div>
                      <h3 className="font-medium text-text-primary mb-1">{event.title}</h3>
                      <div className="text-sm text-text-secondary">
                        Tickets Sold: {event.tickets_sold || 0} • {getCountryCode(event.location_country || '')}
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm text-text-primary">{dateInfo.formatted}</div>
                        <div className="text-xs text-text-secondary">{dateInfo.relative}</div>
                      </div>
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                          event.is_featured
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {event.is_featured ? 'Yes' : 'No'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-2">
                      <button
                        onClick={() => handleFeatureToggle(event.id, event.is_featured)}
                        className="flex-1 px-3 py-2 border border-primary text-primary rounded-button text-sm hover:bg-primary hover:text-white transition-colors"
                      >
                        {event.is_featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button
                        onClick={() => navigate(`/dashboard/events/${event.id}`)}
                        className="flex-1 px-3 py-2 border border-primary text-primary rounded-button text-sm hover:bg-primary hover:text-white transition-colors"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-text-secondary">
                Showing {startIndex + 1} To {Math.min(endIndex, totalResults)} Of {totalResults} Results
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="p-2 border border-border rounded-button hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                {getPageNumbers().map((page, index) => (
                  <button
                    key={index}
                    onClick={() => typeof page === 'number' && setCurrentPage(page)}
                    disabled={page === '...'}
                    className={`px-4 py-2 rounded-button text-sm font-medium transition-colors ${
                      page === currentPage
                        ? 'bg-primary text-white'
                        : page === '...'
                        ? 'text-text-secondary cursor-default'
                        : 'border border-border text-text-primary hover:bg-surface'
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="p-2 border border-border rounded-button hover:bg-surface disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default ManageEventsPage

