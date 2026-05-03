import { useState, useEffect, ReactNode, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { logout, getCurrentUser } from '../../services/authApi'
import NotificationsDropdown from './NotificationsDropdown'
import { API_BASE_URL } from '../../utils/apiConfig'

interface DashboardLayoutProps {
  children: ReactNode
}

interface SearchResult {
  type: 'event' | 'ticket'
  id: string
  title: string
  subtitle?: string
  path: string
}

function DashboardLayout({ children }: DashboardLayoutProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isEventsExpanded, setIsEventsExpanded] = useState(location.pathname.includes('/events'))
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false)
  const [showLogoutModal, setShowLogoutModal] = useState(false)
  const searchRef = useRef<HTMLDivElement>(null)
  const mobileSearchRef = useRef<HTMLDivElement>(null)
  const user = getCurrentUser()

  // Fetch unread count
  useEffect(() => {
    const fetchUnreadCount = async () => {
      try {
        const token = localStorage.getItem('accessToken')
        if (!token) return


        const response = await fetch(`${API_BASE_URL}/notifications/unread-count`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })

        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data) {
            setUnreadCount(data.data.count || 0)
          }
        }
      } catch (error) {
        console.error('Error fetching unread count:', error)
      }
    }

    fetchUnreadCount()
    // Refresh unread count every 30 seconds
    const interval = setInterval(fetchUnreadCount, 30000)
    return () => clearInterval(interval)
  }, [])

  const handleLogout = () => {
    setShowLogoutModal(true)
  }

  const confirmLogout = () => {
    logout()
    navigate('/login')
  }

  const cancelLogout = () => {
    setShowLogoutModal(false)
  }

  const isActive = (path: string) => location.pathname === path
  const isEventsActive = location.pathname.includes('/events')

  // Handle search
  useEffect(() => {
    const performSearch = async () => {
      if (!searchQuery.trim()) {
        setSearchResults([])
        setIsSearchOpen(false)
        return
      }

      setIsSearching(true)
      setIsSearchOpen(true)

      try {
        const token = localStorage.getItem('accessToken')
        const results: SearchResult[] = []

        // Search events
        const eventsResponse = await fetch(
          `${API_BASE_URL}/events/search?q=${encodeURIComponent(searchQuery)}&limit=5`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        )

        if (eventsResponse.ok) {
          const eventsData = await eventsResponse.json()
          if (eventsData.success && eventsData.data) {
            // Filter to only show organizer's own events
            const myEvents = eventsData.data.filter((event: any) => 
              event.organizer_id === user?.id
            )
            
            myEvents.forEach((event: any) => {
              results.push({
                type: 'event',
                id: event.id,
                title: event.title,
                subtitle: event.venue || event.location_city,
                path: `/dashboard/events/${event.id}`,
              })
            })
          }
        }

        // Search tickets (search through organizer's events' tickets)
        if (results.length < 10) {
          try {
            const myEventsResponse = await fetch(`${API_BASE_URL}/events/my-events`, {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            })

            if (myEventsResponse.ok) {
              const myEventsData = await myEventsResponse.json()
              if (myEventsData.success && myEventsData.data) {
                for (const event of myEventsData.data.slice(0, 5)) {
                  const ticketsResponse = await fetch(
                    `${API_BASE_URL}/events/${event.id}/tickets`,
                    {
                      headers: {
                        Authorization: `Bearer ${token}`,
                      },
                    }
                  )

                  if (ticketsResponse.ok) {
                    const ticketsData = await ticketsResponse.json()
                    if (ticketsData.success && ticketsData.data) {
                      const matchingTickets = ticketsData.data.filter((ticket: any) =>
                        ticket.type_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        ticket.description?.toLowerCase().includes(searchQuery.toLowerCase())
                      )

                      matchingTickets.slice(0, 3).forEach((ticket: any) => {
                        results.push({
                          type: 'ticket',
                          id: ticket.id,
                          title: ticket.type_name,
                          subtitle: `${event.title} - ${ticket.price ? `₦${ticket.price}` : 'Free'}`,
                          path: `/dashboard/events/${event.id}`,
                        })
                      })
                    }
                  }
                }
              }
            }
          } catch (error) {
            console.error('Error searching tickets:', error)
          }
        }

        setSearchResults(results.slice(0, 10))
      } catch (error) {
        console.error('Search error:', error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }

    const debounceTimer = setTimeout(() => {
      performSearch()
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [searchQuery, user?.id])

  // Close search when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false)
      }
    }

    if (isSearchOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isSearchOpen])

  const menuItems = [
    {
      name: 'Dashboard',
      path: '/dashboard',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      name: 'Events',
      path: '/dashboard/events',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      subItems: [
        { name: 'Create Event', path: '/dashboard/events/create' },
        { name: 'Manage Events', path: '/dashboard/events' },
      ],
    },
    {
      name: 'Withdrawals',
      path: '/dashboard/withdrawals',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      name: 'Transactions',
      path: '/dashboard/transactions',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      name: 'Support Tickets',
      path: '/dashboard/support',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
  ]

  return (
    <div className="h-screen bg-surface flex overflow-hidden">
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-primary text-white transform transition-transform duration-300 ease-in-out flex-shrink-0 ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-primary/20">
            <Link to="/" className="flex items-center space-x-2">
              <img
                src="/images/logo-fullwhite.png"
                alt="Passpro Logo"
                className="h-8 w-auto"
              />
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto p-4 space-y-2">
            {menuItems.map((item) => {
              if (item.subItems) {
                return (
                  <div key={item.name}>
                    <button
                      onClick={() => setIsEventsExpanded(!isEventsExpanded)}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-button transition-colors ${
                        isEventsActive
                          ? 'bg-primary/80 text-white'
                          : 'text-white/90 hover:bg-primary/80'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        {item.icon}
                        <span className="font-medium">{item.name}</span>
                      </div>
                      <svg
                        className={`w-4 h-4 transition-transform ${
                          isEventsExpanded ? 'rotate-90' : ''
                        }`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                    {isEventsExpanded && (
                      <div className="ml-4 mt-2 space-y-1">
                        {item.subItems.map((subItem) => (
                          <Link
                            key={subItem.path}
                            to={subItem.path}
                            onClick={() => setIsSidebarOpen(false)}
                            className={`block px-4 py-2 rounded-button transition-colors ${
                              isActive(subItem.path)
                                ? 'bg-primary/90 text-white font-semibold'
                                : 'text-white/80 hover:bg-primary/70'
                            }`}
                          >
                            {subItem.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )
              }

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsSidebarOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-button transition-colors ${
                    isActive(item.path)
                      ? 'bg-primary/80 text-white'
                      : 'text-white/90 hover:bg-primary/80'
                  }`}
                >
                  {item.icon}
                  <span className="font-medium">{item.name}</span>
                </Link>
              )
            })}
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-primary/20">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-3 px-4 py-3 rounded-button text-white/90 hover:bg-primary/80 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span className="font-medium">Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-background border-b border-border flex-shrink-0 z-30">
          <div className="px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center justify-between">
              {/* Mobile Menu Button */}
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="lg:hidden p-2 text-text-secondary hover:text-primary transition-colors"
                aria-label="Toggle menu"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {/* Search Bar - Desktop Only */}
              <div className="hidden md:flex flex-1 max-w-md mx-4" ref={searchRef}>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => {
                      if (searchQuery.trim() && searchResults.length > 0) {
                        setIsSearchOpen(true)
                      }
                    }}
                    placeholder="Search Events, Tickets And Organizers"
                    className="w-full pl-10 pr-4 py-2 border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  />
                  
                  {/* Search Results Dropdown */}
                  {isSearchOpen && (searchQuery.trim() || searchResults.length > 0) && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-background border border-border rounded-button shadow-lg z-50 max-h-96 overflow-y-auto">
                      {isSearching ? (
                        <div className="p-4 text-center text-text-secondary">
                          <svg className="animate-spin h-5 w-5 mx-auto" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <p className="mt-2 text-sm">Searching...</p>
                        </div>
                      ) : searchResults.length > 0 ? (
                        <div className="py-2">
                          {searchResults.map((result) => (
                            <button
                              key={`${result.type}-${result.id}`}
                              onClick={() => {
                                navigate(result.path)
                                setSearchQuery('')
                                setIsSearchOpen(false)
                              }}
                              className="w-full text-left px-4 py-3 hover:bg-surface transition-colors border-b border-border last:border-b-0"
                            >
                              <div className="flex items-start space-x-3">
                                <div className={`mt-1 p-1.5 rounded-button ${
                                  result.type === 'event' 
                                    ? 'bg-primary/10 text-primary' 
                                    : 'bg-accent/10 text-accent'
                                }`}>
                                  {result.type === 'event' ? (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                  ) : (
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                                    </svg>
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-text-primary truncate">{result.title}</p>
                                  {result.subtitle && (
                                    <p className="text-xs text-text-secondary truncate mt-0.5">{result.subtitle}</p>
                                  )}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      ) : searchQuery.trim() ? (
                        <div className="p-4 text-center text-text-secondary">
                          <p className="text-sm">No results found</p>
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Side Actions */}
              <div className="flex items-center space-x-4">
                {/* Mobile Search Icon */}
                <button
                  onClick={() => setIsMobileSearchOpen(true)}
                  className="md:hidden p-2 text-text-secondary hover:text-primary transition-colors"
                  aria-label="Search"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </button>

                {/* Language Selector - Desktop Only */}
                <div className="hidden md:block relative">
                  <button className="flex items-center space-x-1 px-3 py-2 border border-border rounded-button hover:border-primary transition-colors">
                    <span className="text-sm font-medium text-text-primary">EN</span>
                    <svg className="w-4 h-4 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>

                {/* Notifications */}
                <div className="relative">
                  <button
                    onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
                    className="p-2 text-text-secondary hover:text-primary transition-colors relative"
                    aria-label="Notifications"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                    </svg>
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 min-w-[18px] h-[18px] bg-primary text-white text-xs font-semibold rounded-full flex items-center justify-center px-1">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </button>
                  <NotificationsDropdown
                    isOpen={isNotificationsOpen}
                    onClose={() => setIsNotificationsOpen(false)}
                    onUnreadCountChange={setUnreadCount}
                  />
                </div>

                {/* User Info (Desktop) */}
                <div className="hidden md:flex items-center space-x-3">
                  <div className="text-right">
                    <p className="text-sm font-medium text-text-primary">{user?.name || 'Organizer'}</p>
                    <p className="text-xs text-text-secondary">{user?.email || ''}</p>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-primary font-semibold">
                      {(user?.name || 'O').charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto bg-surface">
          <div className="h-full overflow-y-auto">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Search Overlay */}
      {isMobileSearchOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 md:hidden" onClick={() => setIsMobileSearchOpen(false)}>
          <div 
            className="bg-background w-full p-4 shadow-lg"
            onClick={(e) => e.stopPropagation()}
            ref={mobileSearchRef}
          >
            <div className="flex items-center space-x-3 mb-4">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => {
                    if (searchQuery.trim() && searchResults.length > 0) {
                      setIsSearchOpen(true)
                    }
                  }}
                  placeholder="Search Events, Tickets And Organizers"
                  className="w-full pl-10 pr-4 py-2 border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  autoFocus
                />
              </div>
              <button
                onClick={() => setIsMobileSearchOpen(false)}
                className="p-2 text-text-secondary hover:text-primary transition-colors"
                aria-label="Close search"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Search Results */}
            {isSearchOpen && (searchQuery.trim() || searchResults.length > 0) && (
              <div className="bg-background border border-border rounded-button shadow-lg max-h-96 overflow-y-auto">
                {isSearching ? (
                  <div className="p-4 text-center text-text-secondary">
                    <svg className="animate-spin h-5 w-5 mx-auto" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="mt-2 text-sm">Searching...</p>
                  </div>
                ) : searchResults.length > 0 ? (
                  <div className="py-2">
                    {searchResults.map((result) => (
                      <button
                        key={`${result.type}-${result.id}`}
                        onClick={() => {
                          navigate(result.path)
                          setSearchQuery('')
                          setIsSearchOpen(false)
                          setIsMobileSearchOpen(false)
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-surface transition-colors border-b border-border last:border-b-0"
                      >
                        <div className="flex items-start space-x-3">
                          <div className={`mt-1 p-1.5 rounded-button ${
                            result.type === 'event' 
                              ? 'bg-primary/10 text-primary' 
                              : 'bg-accent/10 text-accent'
                          }`}>
                            {result.type === 'event' ? (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                              </svg>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-text-primary truncate">{result.title}</p>
                            {result.subtitle && (
                              <p className="text-xs text-text-secondary truncate mt-0.5">{result.subtitle}</p>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : searchQuery.trim() ? (
                  <div className="p-4 text-center text-text-secondary">
                    <p className="text-sm">No results found</p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={cancelLogout}>
          <div className="bg-background rounded-lg border border-border max-w-md w-full p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-center">
              {/* Warning Icon */}
              <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-red-100 mb-4">
                <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </div>
              
              {/* Title */}
              <h3 className="text-xl font-bold text-text-primary mb-2">Confirm Logout</h3>
              
              {/* Message */}
              <p className="text-text-secondary mb-6">
                Are you sure you want to logout? You will need to login again to access your dashboard.
              </p>
              
              {/* Buttons */}
              <div className="flex space-x-3">
                <button
                  onClick={cancelLogout}
                  className="flex-1 px-6 py-3 border border-border rounded-lg text-text-primary hover:bg-surface transition-colors font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmLogout}
                  className="flex-1 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default DashboardLayout

