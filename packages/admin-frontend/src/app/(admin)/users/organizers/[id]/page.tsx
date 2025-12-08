'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from 'react-query';
import api from '@/lib/api';
import Image from 'next/image';

interface Organizer {
  id: string;
  email: string;
  name: string;
  role: 'organizer';
  avatar?: string;
  email_verified: boolean;
  phone?: string;
  street?: string;
  town?: string;
  country?: string;
  state?: string;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

interface Event {
  id: string;
  title: string;
  status: string;
  start_date: string;
  cover_image_url?: string;
  attendee_count?: number;
  revenue?: number;
}

interface Ticket {
  id: string;
  type_name: string;
  price: number;
  quantity: number | null;
  sold_count?: number;
  event_id: string;
  event_title?: string;
}

interface Transaction {
  id: string;
  amount: number;
  status: string;
  type: string;
  created_at: string;
  event_title?: string;
}

type TabType = 'details' | 'events' | 'tickets' | 'payments' | 'analytics';

export default function OrganizerDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const organizerId = params.id as string;
  const [activeTab, setActiveTab] = useState<TabType>('details');

  // Fetch organizer details
  const { data: organizer, isLoading, error } = useQuery<Organizer>(
    ['organizer', organizerId],
    async () => {
      const response = await api.get(`/users/${organizerId}`);
      return response.data.data;
    },
    {
      enabled: !!organizerId,
    }
  );

  // Fetch organizer events
  const { data: events } = useQuery<Event[]>(
    ['organizer-events', organizerId],
    async () => {
      const response = await api.get(`/events`, { params: { organizer_id: organizerId, limit: 100 } });
      return response.data.data || [];
    },
    {
      enabled: !!organizerId && (activeTab === 'events' || activeTab === 'analytics' || activeTab === 'tickets'),
    }
  );

  // Fetch organizer tickets (through events)
  const { data: tickets } = useQuery<Ticket[]>(
    ['organizer-tickets', organizerId],
    async () => {
      if (!events || events.length === 0) return [];
      
      // Get tickets for all organizer events
      const allTickets: Ticket[] = [];
      for (const event of events) {
        try {
          const response = await api.get(`/tickets/event/${event.id}`);
          const eventTickets = (response.data.data || []).map((ticket: Ticket) => ({
            ...ticket,
            event_title: event.title,
          }));
          allTickets.push(...eventTickets);
        } catch (error) {
          console.error(`Failed to fetch tickets for event ${event.id}:`, error);
        }
      }
      return allTickets;
    },
    {
      enabled: !!organizerId && (activeTab === 'tickets' || activeTab === 'analytics') && !!events,
    }
  );

  // Fetch payment history
  const { data: transactions } = useQuery<Transaction[]>(
    ['organizer-transactions', organizerId],
    async () => {
      // TODO: Create backend endpoint to get organizer's transactions
      // For now, return empty array - this needs backend support
      return [];
    },
    {
      enabled: !!organizerId && activeTab === 'payments',
    }
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
  };

  const tabs: { id: TabType; label: string; icon: React.ReactNode }[] = [
    {
      id: 'details',
      label: 'Details',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
    },
    {
      id: 'events',
      label: 'Events',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      id: 'tickets',
      label: 'Tickets',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
        </svg>
      ),
    },
    {
      id: 'payments',
      label: 'Payments',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading organizer details...</p>
        </div>
      </div>
    );
  }

  if (error || !organizer) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-red-900 mb-2">Organizer Not Found</h2>
        <p className="text-red-600 mb-4">The organizer you're looking for doesn't exist or has been removed.</p>
        <button
          onClick={() => router.push('/users/organizers')}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
        >
          Back to Organizers
        </button>
      </div>
    );
  }

  const isActive = organizer.is_active !== false;

  // Calculate analytics
  const analytics = {
    totalEvents: events?.length || 0,
    publishedEvents: events?.filter((e) => e.status === 'published').length || 0,
    totalTickets: tickets?.length || 0,
    totalSold: tickets?.reduce((sum, t) => sum + (t.sold_count || 0), 0) || 0,
    totalRevenue: transactions?.filter((t) => t.status === 'success').reduce((sum, t) => sum + t.amount, 0) || 0,
  };

  return (
    <div>
        <div>
          {/* Back Button */}
          <button
            onClick={() => router.push('/users/organizers')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Organizers</span>
          </button>

          {/* Organizer Header */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="p-6">
              <div className="flex items-center space-x-6">
                {/* Avatar */}
                {organizer.avatar ? (
                  <Image
                    src={organizer.avatar}
                    alt={organizer.name}
                    width={120}
                    height={120}
                    className="rounded-full"
                    unoptimized
                  />
                ) : (
                  <div className="w-30 h-30 bg-gradient-to-br from-passpro-orange-100 to-passpro-orange-200 rounded-full flex items-center justify-center">
                    <span className="text-5xl font-semibold text-passpro-orange-600">
                      {organizer.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}

                {/* Info */}
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h1 className="text-3xl font-bold text-gray-900">{organizer.name}</h1>
                    {!isActive && (
                      <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                        Disabled
                      </span>
                    )}
                  </div>
                  <p className="text-lg text-gray-600 mb-3">{organizer.email}</p>
                  <div className="flex items-center space-x-2">
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                      Organizer
                    </span>
                    {organizer.email_verified && (
                      <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 flex items-center space-x-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>Verified</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="bg-white rounded-lg border border-gray-200 mb-6">
            <div className="border-b border-gray-200">
              <nav className="flex -mb-px">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center space-x-2 px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.id
                        ? 'border-passpro-orange-500 text-passpro-orange-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            <div className="p-6">
              {/* Details Tab */}
              {activeTab === 'details' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Account Information</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Email</label>
                        <p className="text-gray-900 mt-1">{organizer.email}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Account Status</label>
                        <p className="mt-1">
                          {isActive ? (
                            <span className="px-2 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                              Active
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                              Disabled
                            </span>
                          )}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Email Verified</label>
                        <p className="mt-1">
                          {organizer.email_verified ? (
                            <span className="text-green-600 font-medium">Yes</span>
                          ) : (
                            <span className="text-red-600 font-medium">No</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
                    <div className="space-y-4">
                      {organizer.phone ? (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Phone</label>
                          <p className="text-gray-900 mt-1">{organizer.phone}</p>
                        </div>
                      ) : (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Phone</label>
                          <p className="text-gray-500 mt-1 italic">Not provided</p>
                        </div>
                      )}
                      {(organizer.street || organizer.town || organizer.state || organizer.country) && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Address</label>
                          <p className="text-gray-900 mt-1">
                            {[organizer.street, organizer.town, organizer.state, organizer.country].filter(Boolean).join(', ') || 'Not provided'}
                          </p>
                        </div>
                      )}
                      <div>
                        <label className="text-sm font-medium text-gray-600">Member Since</label>
                        <p className="text-gray-900 mt-1">{formatDate(organizer.created_at)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Events Tab */}
              {activeTab === 'events' && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900">Events</h3>
                    <span className="text-sm text-gray-600">{events?.length || 0} events</span>
                  </div>
                  {events && events.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {events.map((event) => (
                        <div
                          key={event.id}
                          className="bg-white border border-gray-200 rounded-lg overflow-hidden hover:border-gray-300 transition-colors cursor-pointer"
                          onClick={() => router.push(`/events/${event.id}`)}
                        >
                          {event.cover_image_url && (
                            <div className="h-48 bg-gray-200 overflow-hidden relative">
                              <Image
                                src={event.cover_image_url}
                                alt={event.title}
                                fill
                                className="object-cover"
                                unoptimized
                              />
                            </div>
                          )}
                          <div className="p-4">
                            <h4 className="font-semibold text-gray-900 mb-2 line-clamp-2">{event.title}</h4>
                            <div className="flex items-center justify-between text-sm text-gray-600">
                              <span>{formatDate(event.start_date)}</span>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                event.status === 'published' ? 'bg-green-100 text-green-800' :
                                event.status === 'draft' ? 'bg-gray-100 text-gray-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {event.status}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <p className="text-gray-600">No events found</p>
                    </div>
                  )}
                </div>
              )}

              {/* Tickets Tab */}
              {activeTab === 'tickets' && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900">Tickets</h3>
                    <span className="text-sm text-gray-600">{tickets?.length || 0} ticket types</span>
                  </div>
                  {tickets && tickets.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Event</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Type</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Price</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Available</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Sold</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tickets.map((ticket) => (
                            <tr key={ticket.id} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="py-4 px-4 text-sm text-gray-900">{ticket.event_title || 'N/A'}</td>
                              <td className="py-4 px-4 text-sm text-gray-900">{ticket.type_name}</td>
                              <td className="py-4 px-4 text-sm text-gray-900">
                                {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                              </td>
                              <td className="py-4 px-4 text-sm text-gray-700">
                                {ticket.quantity === null ? 'Unlimited' : ticket.quantity}
                              </td>
                              <td className="py-4 px-4 text-sm text-gray-700">{ticket.sold_count || 0}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <p className="text-gray-600">No tickets found</p>
                    </div>
                  )}
                </div>
              )}

              {/* Payments Tab */}
              {activeTab === 'payments' && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900">Payment History</h3>
                    <span className="text-sm text-gray-600">{transactions?.length || 0} transactions</span>
                  </div>
                  {transactions && transactions.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Date</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Type</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Amount</th>
                            <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {transactions.map((transaction) => (
                            <tr key={transaction.id} className="border-b border-gray-100 hover:bg-gray-50">
                              <td className="py-4 px-4 text-sm text-gray-900">{formatDate(transaction.created_at)}</td>
                              <td className="py-4 px-4 text-sm text-gray-900 capitalize">{transaction.type}</td>
                              <td className="py-4 px-4 text-sm font-medium text-gray-900">
                                {formatCurrency(transaction.amount)}
                              </td>
                              <td className="py-4 px-4">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  transaction.status === 'success' ? 'bg-green-100 text-green-800' :
                                  transaction.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                  'bg-red-100 text-red-800'
                                }`}>
                                  {transaction.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <p className="text-gray-600">No transactions found</p>
                    </div>
                  )}
                </div>
              )}

              {/* Analytics Tab */}
              {activeTab === 'analytics' && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-6">Analytics Overview</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <div className="bg-gray-50 rounded-lg p-6">
                      <p className="text-sm font-medium text-gray-600 mb-2">Total Events</p>
                      <p className="text-3xl font-bold text-gray-900">{analytics.totalEvents}</p>
                      <p className="text-xs text-gray-500 mt-1">{analytics.publishedEvents} published</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-6">
                      <p className="text-sm font-medium text-gray-600 mb-2">Ticket Types</p>
                      <p className="text-3xl font-bold text-gray-900">{analytics.totalTickets}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-6">
                      <p className="text-sm font-medium text-gray-600 mb-2">Tickets Sold</p>
                      <p className="text-3xl font-bold text-gray-900">{analytics.totalSold}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-6">
                      <p className="text-sm font-medium text-gray-600 mb-2">Total Revenue</p>
                      <p className="text-3xl font-bold text-gray-900">{formatCurrency(analytics.totalRevenue)}</p>
                    </div>
                  </div>

                  {/* Additional Analytics */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
                    {/* Events Breakdown */}
                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                      <h4 className="text-md font-semibold text-gray-900 mb-4">Events Breakdown</h4>
                      {events && events.length > 0 ? (
                        <div className="space-y-3">
                          {events.slice(0, 5).map((event) => {
                            // Calculate tickets for this event from tickets array
                            const eventTickets = tickets?.filter(t => t.event_id === event.id) || [];
                            const eventSold = eventTickets.reduce((sum, t) => sum + (t.sold_count || 0), 0);
                            
                            return (
                              <div key={event.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-gray-900">{event.title}</p>
                                  <p className="text-xs text-gray-500 capitalize">{event.status}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-sm font-medium text-gray-900">
                                    {eventTickets.length} tickets
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    {eventSold} sold
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                          {events.length > 5 && (
                            <p className="text-xs text-gray-500 text-center pt-2">
                              +{events.length - 5} more events
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500 text-center py-4">No events found</p>
                      )}
                    </div>

                    {/* Revenue Summary */}
                    <div className="bg-white rounded-lg border border-gray-200 p-6">
                      <h4 className="text-md font-semibold text-gray-900 mb-4">Revenue Summary</h4>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Total Revenue</span>
                          <span className="text-lg font-semibold text-gray-900">
                            {formatCurrency(analytics.totalRevenue)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Total Tickets Sold</span>
                          <span className="text-lg font-semibold text-gray-900">
                            {analytics.totalSold}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">Average per Ticket</span>
                          <span className="text-lg font-semibold text-gray-900">
                            {analytics.totalSold > 0
                              ? formatCurrency(analytics.totalRevenue / analytics.totalSold)
                              : formatCurrency(0)}
                          </span>
                        </div>
                        <div className="pt-4 border-t border-gray-200">
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-gray-600">Published Events</span>
                            <span className="text-sm font-medium text-gray-900">
                              {analytics.publishedEvents} / {analytics.totalEvents}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
    </div>
  );
}

