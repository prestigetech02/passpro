'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import DeleteModal from '@/components/DeleteModal';
import Dropdown from '@/components/Dropdown';

interface Ticket {
  id: string;
  event_id: string;
  event_title?: string;
  organizer_id?: string;
  organizer_name?: string;
  organizer_email?: string;
  type_name: string;
  price: number;
  quantity: number | null;
  available: number | null;
  is_group_ticket: boolean;
  group_size: number | null;
  description?: string | null;
  sale_start_date: string;
  sale_end_date: string;
  sold_count?: number;
  created_at: string;
  updated_at: string;
}

export default function TicketsPage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const queryClient = useQueryClient();

  // Fetch tickets
  const { data: ticketsData, isLoading, error } = useQuery<{ data: { tickets: Ticket[]; total: number } }>(
    ['tickets', eventFilter],
    async () => {
      const params: any = { limit: 200 };
      if (eventFilter !== 'all') {
        params.eventId = eventFilter;
      }
      const response = await api.get('/tickets', { params });
      return response.data;
    }
  );

  // Fetch events for filter
  const { data: eventsData } = useQuery(
    'events-for-filter',
    async () => {
      const response = await api.get('/events', { params: { limit: 1000 } });
      return response.data.data || [];
    }
  );

  const tickets = ticketsData?.data?.tickets || [];
  const events = eventsData || [];

  // Filter tickets
  const filteredTickets = tickets.filter((ticket) => {
    const matchesSearch =
      !searchTerm ||
      ticket.type_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.event_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ticket.organizer_name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // Delete mutation
  const deleteMutation = useMutation(
    async (id: string) => {
      const response = await api.delete(`/tickets/${id}`);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('tickets');
        setIsDeleteModalOpen(false);
        setSelectedTicket(null);
      },
    }
  );

  const handleDelete = () => {
    if (selectedTicket) {
      deleteMutation.mutate(selectedTicket.id);
    }
  };

  const openDeleteModal = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    setIsDeleteModalOpen(true);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isOnSale = (ticket: Ticket) => {
    const now = new Date();
    const startDate = new Date(ticket.sale_start_date);
    const endDate = new Date(ticket.sale_end_date);
    return now >= startDate && now <= endDate;
  };

  const isSaleEnded = (ticket: Ticket) => {
    const now = new Date();
    const endDate = new Date(ticket.sale_end_date);
    return now > endDate;
  };

  const isSaleUpcoming = (ticket: Ticket) => {
    const now = new Date();
    const startDate = new Date(ticket.sale_start_date);
    return now < startDate;
  };

  // Calculate stats
  const stats = {
    total: tickets.length,
    onSale: tickets.filter((t) => isOnSale(t)).length,
    soldOut: tickets.filter((t) => t.available === 0).length,
    unlimited: tickets.filter((t) => t.available === null).length,
    groupTickets: tickets.filter((t) => t.is_group_ticket).length,
    totalSold: tickets.reduce((sum, t) => sum + (t.sold_count || 0), 0),
    totalRevenue: tickets.reduce((sum, t) => sum + (t.sold_count || 0) * t.price, 0),
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading tickets...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
        <div>
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Ticket Management</h1>
            <p className="text-sm text-gray-600 mt-1">View and manage all event tickets</p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Tickets</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.total}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">On Sale</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.onSale}</p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Sold</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.totalSold}</p>
                </div>
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{formatCurrency(stats.totalRevenue)}</p>
                </div>
                <div className="w-10 h-10 bg-passpro-orange-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-passpro-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Search */}
              <div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by ticket type, event, or organizer..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  <svg
                    className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 transform -translate-y-1/2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
              </div>

              {/* Event Filter */}
              <div>
                <Dropdown
                  value={eventFilter}
                  onChange={setEventFilter}
                  options={[
                    { value: 'all', label: 'All Events' },
                    ...(events?.map((event: any) => ({
                      value: event.id,
                      label: event.title,
                    })) || []),
                  ]}
                  fullWidth
                />
              </div>
            </div>
          </div>

          {/* Tickets Table */}
          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Failed to load tickets. Please try again.</p>
            </div>
          ) : filteredTickets.length > 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Ticket Type</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Event</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Organizer</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Price</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Availability</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Sale Period</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Status</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredTickets.map((ticket) => {
                      const saleStatus = isSaleEnded(ticket)
                        ? 'ended'
                        : isSaleUpcoming(ticket)
                        ? 'upcoming'
                        : isOnSale(ticket)
                        ? 'on-sale'
                        : 'unknown';
                      const availableCount = ticket.available === null ? 'Unlimited' : ticket.available;
                      const totalCount = ticket.quantity === null ? 'Unlimited' : ticket.quantity;

                      return (
                        <tr key={ticket.id} className="hover:bg-gray-50">
                          <td className="py-4 px-6 text-sm">
                            <div>
                              <p className="font-medium text-gray-900">{ticket.type_name}</p>
                              {ticket.is_group_ticket && (
                                <p className="text-gray-500 text-xs mt-1">
                                  Group ticket ({ticket.group_size} people)
                                </p>
                              )}
                              {ticket.description && (
                                <p className="text-gray-500 text-xs mt-1 line-clamp-1">{ticket.description}</p>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm">
                            <button
                              onClick={() => router.push(`/events/${ticket.event_id}`)}
                              className="text-blue-600 hover:text-blue-800 hover:underline"
                            >
                              {ticket.event_title || 'N/A'}
                            </button>
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-900">
                            <div>
                              <p className="font-medium">{ticket.organizer_name || 'N/A'}</p>
                              <p className="text-gray-500 text-xs">{ticket.organizer_email || ''}</p>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm font-medium text-gray-900">
                            {ticket.price === 0 ? (
                              <span className="text-green-600">Free</span>
                            ) : (
                              formatCurrency(ticket.price)
                            )}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-900">
                            <div>
                              <p className="font-medium">
                                {availableCount} / {totalCount}
                              </p>
                              <p className="text-gray-500 text-xs">
                                {ticket.sold_count || 0} sold
                              </p>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-900">
                            <div>
                              <p className="text-xs">{formatDate(ticket.sale_start_date)}</p>
                              <p className="text-xs text-gray-500">to {formatDate(ticket.sale_end_date)}</p>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-sm">
                            <span
                              className={`px-2 py-1 rounded-full text-xs font-medium ${
                                saleStatus === 'on-sale'
                                  ? 'bg-green-100 text-green-800'
                                  : saleStatus === 'ended'
                                  ? 'bg-red-100 text-red-800'
                                  : saleStatus === 'upcoming'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : 'bg-gray-100 text-gray-800'
                              }`}
                            >
                              {saleStatus === 'on-sale' ? 'On Sale' : saleStatus === 'ended' ? 'Sale Ended' : saleStatus === 'upcoming' ? 'Upcoming' : 'Unknown'}
                            </span>
                            {ticket.available === 0 && ticket.available !== null && (
                              <span className="ml-2 px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                                Sold Out
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-sm">
                            <div className="flex items-center space-x-2">
                              <button
                                onClick={() => router.push(`/events/${ticket.event_id}`)}
                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                title="View event"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                </svg>
                              </button>
                              <button
                                onClick={() => openDeleteModal(ticket)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                title="Delete ticket"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              <svg
                className="w-16 h-16 text-gray-400 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No tickets found</h3>
              <p className="text-gray-600">
                {searchTerm || eventFilter !== 'all' ? 'Try adjusting your filters' : 'No tickets have been created yet'}
              </p>
            </div>
          )}

          {/* Delete Modal */}
          <DeleteModal
            isOpen={isDeleteModalOpen}
            onClose={() => {
              setIsDeleteModalOpen(false);
              setSelectedTicket(null);
            }}
            onConfirm={handleDelete}
            title="Delete Ticket"
            description="Are you sure you want to delete this ticket? This action cannot be undone and will affect all associated purchases."
            itemName={selectedTicket?.type_name || ''}
            isLoading={deleteMutation.isLoading}
          />
        </div>
    </div>
  );
}
