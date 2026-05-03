import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAuthenticated } from '../services/authApi'
import CustomDropdown from '../components/ui/CustomDropdown'
import { API_BASE_URL } from '../utils/apiConfig'

interface TicketPurchase {
  id: string
  quantity: number
  total_amount: number
  status: string
  created_at: string
  event: {
    id: string
    title: string
    venue: string
    start_date: string
    city: string
  }
  ticket: {
    id: string
    type_name: string
    price: number
  }
  user: {
    id: string
    name: string
    email: string
    avatar: string | null
  }
  payment: {
    reference: string | null
    provider: string | null
    status: string | null
  }
}

function TicketPurchasesPage() {
  const navigate = useNavigate()
  const [purchases, setPurchases] = useState<TicketPurchase[]>([])
  const [loading, setLoading] = useState(true)
  const [eventFilter, setEventFilter] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalResults, setTotalResults] = useState(0)
  const [events, setEvents] = useState<Array<{ id: string; title: string }>>([])
  const itemsPerPage = 15

  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login')
      return
    }

    fetchPurchases()
    fetchEvents()
  }, [navigate, eventFilter, statusFilter, currentPage])

  const fetchEvents = async () => {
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
          setEvents(data.data.map((e: any) => ({ id: e.id, title: e.title })))
        }
      }
    } catch (error) {
      console.error('Error fetching events:', error)
    }
  }

  const fetchPurchases = async () => {
    setLoading(true)
    try {
      const token = localStorage.getItem('accessToken')
      const params = new URLSearchParams({
        limit: itemsPerPage.toString(),
        offset: ((currentPage - 1) * itemsPerPage).toString(),
      })

      if (eventFilter) {
        params.append('event_id', eventFilter)
      }

      if (statusFilter) {
        params.append('status', statusFilter)
      }

      const response = await fetch(`${API_BASE_URL}/organizers/ticket-purchases?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        if (data.success && data.data) {
          setPurchases(data.data)
          setTotalResults(data.pagination?.total || 0)
        }
      } else {
        console.error('Failed to fetch purchases:', response.statusText)
      }
    } catch (error) {
      console.error('Error fetching purchases:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatCurrency = (amount: number) => {
    return `₦${amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  }

  const paginatedPurchases = purchases
  const totalPages = Math.ceil(totalResults / itemsPerPage)

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Breadcrumbs */}
      <nav className="mb-6">
        <ol className="flex items-center space-x-2 text-sm text-text-secondary">
          <li>
            <button onClick={() => navigate('/dashboard')} className="hover:text-primary transition-colors">
              Home
            </button>
          </li>
          <li>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </li>
          <li className="text-text-primary font-medium">Ticket Purchases</li>
        </ol>
      </nav>

      {/* Page Title */}
      <h1 className="text-3xl font-bold text-text-primary mb-8">Ticket Purchases</h1>

      {/* Filters */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Event Filter */}
          <div className="flex-1">
            <CustomDropdown
              options={[
                { value: '', label: 'All Events' },
                ...events.map((event) => ({
                  value: event.id,
                  label: event.title,
                })),
              ]}
              value={eventFilter}
              onChange={(value) => {
                setEventFilter(value)
                setCurrentPage(1)
              }}
              placeholder="All Events"
            />
          </div>

          {/* Status Filter */}
          <div className="flex-1">
            <CustomDropdown
              options={[
                { value: '', label: 'All Status' },
                { value: 'paid', label: 'Paid' },
                { value: 'pending', label: 'Pending' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
              value={statusFilter}
              onChange={(value) => {
                setStatusFilter(value)
                setCurrentPage(1)
              }}
              placeholder="All Status"
            />
          </div>
        </div>
      </div>

      {/* Purchases Table */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-text-secondary">Loading purchases...</p>
        </div>
      ) : paginatedPurchases.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-text-secondary">No purchases found</p>
        </div>
      ) : (
        <>
          <div className="bg-surface border border-border rounded-button overflow-hidden mb-6">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-primary/10">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">User</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Event</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Ticket</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Qty</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Amount</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPurchases.map((purchase) => (
                    <tr key={purchase.id} className="border-t border-border hover:bg-surface/50 transition-colors">
                      <td className="px-4 py-4">
                        <div className="flex items-center space-x-3">
                          {purchase.user.avatar ? (
                            <img
                              src={purchase.user.avatar}
                              alt={purchase.user.name}
                              className="w-10 h-10 rounded-full object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-primary font-semibold">
                                {purchase.user.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                          <div>
                            <div className="font-medium text-text-primary">{purchase.user.name}</div>
                            <div className="text-sm text-text-secondary">{purchase.user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-text-primary">{purchase.event.title}</div>
                        <div className="text-sm text-text-secondary">{purchase.event.venue}</div>
                        <div className="text-xs text-text-secondary">{formatDate(purchase.event.start_date)}</div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-text-primary">{purchase.ticket.type_name}</div>
                        <div className="text-sm text-text-secondary">{formatCurrency(purchase.ticket.price)}</div>
                      </td>
                      <td className="px-4 py-4 text-text-primary">{purchase.quantity}</td>
                      <td className="px-4 py-4 text-text-primary font-medium">{formatCurrency(purchase.total_amount)}</td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                            purchase.status === 'paid'
                              ? 'bg-green-100 text-green-800'
                              : purchase.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {purchase.status}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm text-text-primary">
                          {purchase.payment.reference && (
                            <div className="font-mono text-xs">{purchase.payment.reference}</div>
                          )}
                          {purchase.payment.provider && (
                            <div className="text-text-secondary capitalize">{purchase.payment.provider}</div>
                          )}
                          {purchase.payment.status && (
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mt-1 ${
                                purchase.payment.status === 'success'
                                  ? 'bg-green-100 text-green-800'
                                  : purchase.payment.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {purchase.payment.status}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-border">
              {paginatedPurchases.map((purchase) => (
                <div key={purchase.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3 flex-1">
                      {purchase.user.avatar ? (
                        <img
                          src={purchase.user.avatar}
                          alt={purchase.user.name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <span className="text-primary font-semibold">
                            {purchase.user.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="flex-1">
                        <div className="font-medium text-text-primary">{purchase.user.name}</div>
                        <div className="text-sm text-text-secondary">{purchase.user.email}</div>
                      </div>
                    </div>
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                        purchase.status === 'paid'
                          ? 'bg-green-100 text-green-800'
                          : purchase.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {purchase.status}
                    </span>
                  </div>
                  <div>
                    <div className="font-medium text-text-primary mb-1">{purchase.event.title}</div>
                    <div className="text-sm text-text-secondary">{purchase.event.venue}</div>
                    <div className="text-xs text-text-secondary">{formatDate(purchase.event.start_date)}</div>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <div>
                      <span className="text-text-secondary">Ticket: </span>
                      <span className="text-text-primary">{purchase.ticket.type_name}</span>
                    </div>
                    <div>
                      <span className="text-text-secondary">Qty: </span>
                      <span className="text-text-primary">{purchase.quantity}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm text-text-secondary">Amount</div>
                      <div className="font-medium text-text-primary">{formatCurrency(purchase.total_amount)}</div>
                    </div>
                    {purchase.payment.status && (
                      <span
                        className={`inline-block px-2 py-1 rounded-full text-xs font-medium ${
                          purchase.payment.status === 'success'
                            ? 'bg-green-100 text-green-800'
                            : purchase.payment.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {purchase.payment.status}
                      </span>
                    )}
                  </div>
                  {purchase.payment.reference && (
                    <div className="text-xs text-text-secondary font-mono">
                      Ref: {purchase.payment.reference}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-text-secondary">
                Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, totalResults)} of {totalResults} purchases
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="px-4 py-2 border border-border rounded-button disabled:opacity-50 disabled:cursor-not-allowed hover:bg-surface transition-colors"
                >
                  Previous
                </button>
                <span className="text-sm text-text-secondary">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 border border-border rounded-button disabled:opacity-50 disabled:cursor-not-allowed hover:bg-surface transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default TicketPurchasesPage

