import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { isAuthenticated } from '../services/authApi'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../utils/apiConfig'

interface DashboardStats {
  totalEvents: number
  totalTickets: number
  totalRevenue: number
  upcomingEvents: number
}

interface RecentActivity {
  id: string
  quantity: number
  total_amount: number
  status: string
  created_at: string
  user_name: string
  user_email: string
  user_avatar?: string
  event_title: string
  ticket_type: string
}

function DashboardPage() {
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats>({
    totalEvents: 0,
    totalTickets: 0,
    totalRevenue: 0,
    upcomingEvents: 0,
  })
  const [recentActivities, setRecentActivities] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login')
      return
    }

    // Fetch dashboard stats
    const fetchStats = async () => {
      try {
        const token = localStorage.getItem('accessToken')
        
        // Fetch events for total count and upcoming events
        const eventsResponse = await fetch(`${API_BASE_URL}/events/my-events`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })

        // Fetch ticket purchases for accurate count and revenue
        const purchasesResponse = await fetch(`${API_BASE_URL}/organizers/ticket-purchases?status=paid&limit=1000`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })

        // Fetch recent activities (last 10 ticket purchases)
        const recentActivitiesResponse = await fetch(`${API_BASE_URL}/organizers/ticket-purchases?status=paid&limit=10`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })

        if (eventsResponse.ok) {
          const eventsData = await eventsResponse.json()
          if (eventsData.success && eventsData.data) {
            const events = eventsData.data
            const now = new Date()
            
            // Calculate stats from ticket purchases (more accurate)
            let totalTickets = 0
            let totalRevenue = 0

            if (purchasesResponse.ok) {
              const purchasesData = await purchasesResponse.json()
              if (purchasesData.success && purchasesData.data) {
                // Sum up quantity and total_amount from all paid purchases
                purchasesData.data.forEach((purchase: any) => {
                  totalTickets += purchase.quantity || 0
                  totalRevenue += parseFloat(purchase.total_amount) || 0
                })
              }
            }
            
            setStats({
              totalEvents: events.length,
              totalTickets,
              totalRevenue,
              upcomingEvents: events.filter((event: any) => {
                const eventDate = new Date(event.start_date)
                return eventDate > now
              }).length,
            })

            // Set recent activities
            if (recentActivitiesResponse.ok) {
              const activitiesData = await recentActivitiesResponse.json()
              if (activitiesData.success && activitiesData.data) {
                setRecentActivities(activitiesData.data.slice(0, 10))
              }
            }
          }
        }
      } catch (error) {
        console.error('Error fetching dashboard stats:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [navigate])

  // Get time ago string
  const getTimeAgo = (date: Date): string => {
    const now = new Date()
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)
    
    if (diffInSeconds < 60) {
      return 'Just now'
    }
    
    const diffInMinutes = Math.floor(diffInSeconds / 60)
    if (diffInMinutes < 60) {
      return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`
    }
    
    const diffInHours = Math.floor(diffInMinutes / 60)
    if (diffInHours < 24) {
      return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`
    }
    
    const diffInDays = Math.floor(diffInHours / 24)
    if (diffInDays < 7) {
      return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`
    }
    
    const diffInWeeks = Math.floor(diffInDays / 7)
    if (diffInWeeks < 4) {
      return `${diffInWeeks} week${diffInWeeks > 1 ? 's' : ''} ago`
    }
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined })
  }

  // Format currency with proper formatting
  const formatCurrency = (amount: number): string => {
    // Ensure amount is a valid number
    const numAmount = typeof amount === 'number' ? amount : parseFloat(String(amount).replace(/[^\d.-]/g, '')) || 0
    
    if (isNaN(numAmount) || numAmount === 0) {
      return '₦0.00'
    }
    
    if (numAmount >= 1000000000) {
      return `₦${(numAmount / 1000000000).toFixed(2)}B`
    }
    if (numAmount >= 1000000) {
      return `₦${(numAmount / 1000000).toFixed(2)}M`
    }
    if (numAmount >= 1000) {
      return `₦${(numAmount / 1000).toFixed(2)}K`
    }
    return `₦${numAmount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const statCards = [
    {
      title: 'Total Events',
      value: stats.totalEvents,
      displayValue: stats.totalEvents.toLocaleString(),
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      color: 'bg-primary/10 text-primary',
    },
    {
      title: 'Total Tickets Sold',
      value: stats.totalTickets,
      displayValue: stats.totalTickets.toLocaleString(),
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
        </svg>
      ),
      color: 'bg-success/10 text-success',
    },
    {
      title: 'Total Revenue',
      value: stats.totalRevenue,
      displayValue: formatCurrency(stats.totalRevenue),
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      color: 'bg-accent/10 text-accent',
    },
    {
      title: 'Upcoming Events',
      value: stats.upcomingEvents,
      displayValue: stats.upcomingEvents.toLocaleString(),
      icon: (
        <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
        </svg>
      ),
      color: 'bg-warning/10 text-warning',
    },
  ]

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Breadcrumbs */}
      <nav className="mb-6">
        <ol className="flex items-center space-x-2 text-sm text-text-secondary">
          <li>
            <Link to="/" className="hover:text-primary transition-colors">
              Home
            </Link>
          </li>
          <li>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </li>
          <li className="text-text-primary font-medium">Dashboard</li>
        </ol>
      </nav>

      {/* Page Title */}
      <h1 className="text-3xl font-bold text-text-primary mb-8">Dashboard</h1>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      ) : (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {statCards.map((stat, index) => (
              <div
                key={index}
                className="bg-background rounded-card p-6 border border-border hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-button flex-shrink-0 ${stat.color}`}>
                    {stat.icon}
                  </div>
                </div>
                <h3 className="text-sm font-medium text-text-secondary mb-2 truncate">{stat.title}</h3>
                <p 
                  className="text-2xl font-bold text-text-primary break-words"
                  title={typeof stat.value === 'number' ? stat.value.toLocaleString() : String(stat.value)}
                >
                  {stat.displayValue}
                </p>
                {/* Show full value on hover for very large numbers */}
                {stat.value > 999999 && (
                  <p className="text-xs text-text-disabled mt-1 truncate" title={stat.value.toLocaleString()}>
                    {stat.value.toLocaleString()}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div className="bg-background rounded-card p-6 border border-border mb-8">
            <h2 className="text-xl font-bold text-text-primary mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Link
                to="/dashboard/events/create"
                className="flex items-center space-x-3 p-4 border border-border rounded-button hover:border-primary hover:bg-primary/5 transition-colors"
              >
                <div className="p-2 bg-primary/10 rounded-button">
                  <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-text-primary">Create Event</p>
                  <p className="text-sm text-text-secondary">Start a new event</p>
                </div>
              </Link>

              <Link
                to="/dashboard/events"
                className="flex items-center space-x-3 p-4 border border-border rounded-button hover:border-primary hover:bg-primary/5 transition-colors"
              >
                <div className="p-2 bg-accent/10 rounded-button">
                  <svg className="w-6 h-6 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-text-primary">Manage Events</p>
                  <p className="text-sm text-text-secondary">View all your events</p>
                </div>
              </Link>

              <Link
                to="/dashboard/withdrawals"
                className="flex items-center space-x-3 p-4 border border-border rounded-button hover:border-primary hover:bg-primary/5 transition-colors"
              >
                <div className="p-2 bg-success/10 rounded-button">
                  <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-text-primary">Withdraw Funds</p>
                  <p className="text-sm text-text-secondary">Request a withdrawal</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="bg-background rounded-card p-6 border border-border">
            <h2 className="text-xl font-bold text-text-primary mb-4">Recent Activity</h2>
            {recentActivities.length === 0 ? (
              <div className="text-center py-12 text-text-secondary">
                <p>No recent activity to display</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentActivities.map((activity) => {
                  const activityDate = new Date(activity.created_at)
                  const timeAgo = getTimeAgo(activityDate)
                  
                  return (
                    <div
                      key={activity.id}
                      className="flex items-start space-x-4 p-4 border border-border rounded-lg hover:bg-surface transition-colors"
                    >
                      <div className="flex-shrink-0">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          {activity.user_avatar ? (
                            <img
                              src={activity.user_avatar}
                              alt={activity.user_name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-primary font-semibold text-sm">
                              {activity.user_name?.charAt(0).toUpperCase() || 'U'}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-text-primary">
                              <span className="font-semibold">{activity.user_name || activity.user_email}</span>
                              {' purchased '}
                              <span className="font-semibold">{activity.quantity}</span>
                              {activity.quantity === 1 ? ' ticket' : ' tickets'}
                              {' for '}
                              <span className="font-semibold text-primary">{activity.event_title}</span>
                            </p>
                            <p className="text-xs text-text-secondary mt-1">
                              {activity.ticket_type} • {formatCurrency(activity.total_amount)}
                            </p>
                          </div>
                          <div className="ml-4 text-right flex-shrink-0">
                            <p className="text-xs text-text-secondary">{timeAgo}</p>
                            <span className={`inline-block mt-1 px-2 py-1 rounded-full text-xs font-medium ${
                              activity.status === 'paid'
                                ? 'bg-green-100 text-green-800'
                                : activity.status === 'pending'
                                ? 'bg-yellow-100 text-yellow-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {activity.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export default DashboardPage

