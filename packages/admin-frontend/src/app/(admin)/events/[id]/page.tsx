'use client';

import { useParams, useRouter } from 'next/navigation';
import { useQuery } from 'react-query';
import api from '@/lib/api';
import Image from 'next/image';

interface Event {
  id: string;
  title: string;
  description: string;
  venue: string;
  location_latitude: number;
  location_longitude: number;
  location_address: string;
  location_city: string;
  location_state: string;
  location_country: string;
  start_date: string;
  end_date: string;
  cover_image_url?: string;
  category_id: string;
  category_name?: string;
  organizer_id: string;
  organizer_name?: string;
  organizer_avatar?: string;
  organizer_email?: string;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  is_featured: boolean;
  tags?: string[];
  attendee_count?: number;
  attendee_avatars?: string[];
  created_at: string;
  updated_at: string;
}

interface Ticket {
  id: string;
  event_id: string;
  type_name: string;
  price: number;
  quantity: number | null;
  available: number | null;
  is_group_ticket: boolean;
  group_size: number | null;
  description?: string;
  sale_start_date: string;
  sale_end_date: string;
  sold_count?: number;
  created_at: string;
  updated_at: string;
}

export default function EventDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const eventId = params.id as string;

  // Fetch event details
  const { data: event, isLoading: eventLoading, error: eventError } = useQuery<Event>(
    ['event', eventId],
    async () => {
      const response = await api.get(`/events/${eventId}`);
      return response.data.data;
    },
    {
      enabled: !!eventId,
    }
  );

  // Fetch event tickets
  const { data: tickets, isLoading: ticketsLoading } = useQuery<Ticket[]>(
    ['event-tickets', eventId],
    async () => {
      const response = await api.get(`/tickets/event/${eventId}`);
      return response.data.data || [];
    },
    {
      enabled: !!eventId,
    }
  );

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'published':
        return 'bg-green-100 text-green-800';
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'completed':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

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

  if (eventLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading event details...</p>
        </div>
      </div>
    );
  }

  if (eventError || !event) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-red-900 mb-2">Event Not Found</h2>
        <p className="text-red-600 mb-4">The event you're looking for doesn't exist or has been removed.</p>
        <button
          onClick={() => router.push('/events')}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
        >
          Back to Events
        </button>
      </div>
    );
  }

  return (
    <div>
        <div>
          {/* Header Actions */}
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => router.push('/events')}
              className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Back to Events</span>
            </button>
            <button
              onClick={() => router.push(`/events/${eventId}/edit`)}
              className="px-4 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 transition-colors flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
              Edit Event & Tickets
            </button>
          </div>

          {/* Event Header */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            {/* Cover Image */}
            {event.cover_image_url ? (
              <div className="h-64 bg-gray-200 overflow-hidden relative">
                <Image
                  src={event.cover_image_url}
                  alt={event.title}
                  fill
                  className="object-cover"
                  unoptimized
                />
                {/* Status Badges Overlay */}
                <div className="absolute top-4 right-4 flex flex-col items-end space-y-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeColor(event.status)}`}>
                    {event.status}
                  </span>
                  {event.is_featured && (
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-passpro-orange-100 text-passpro-orange-800">
                      Featured
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="h-64 bg-gradient-to-br from-passpro-orange-100 to-passpro-orange-200 flex items-center justify-center relative">
                <svg className="w-24 h-24 text-passpro-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {/* Status Badges Overlay */}
                <div className="absolute top-4 right-4 flex flex-col items-end space-y-2">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeColor(event.status)}`}>
                    {event.status}
                  </span>
                  {event.is_featured && (
                    <span className="px-3 py-1 rounded-full text-sm font-medium bg-passpro-orange-100 text-passpro-orange-800">
                      Featured
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Event Info */}
            <div className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">{event.title}</h1>
                  {event.category_name && (
                    <span className="inline-block px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm font-medium">
                      {event.category_name}
                    </span>
                  )}
                </div>
              </div>

              {/* Event Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 mb-1">Attendees</p>
                  <p className="text-2xl font-bold text-gray-900">{event.attendee_count || 0}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 mb-1">Tickets</p>
                  <p className="text-2xl font-bold text-gray-900">{tickets?.length || 0}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-600 mb-1">Status</p>
                  <p className="text-lg font-semibold text-gray-900 capitalize">{event.status}</p>
                </div>
              </div>

              {/* Description */}
              {event.description && (
                <div className="mb-6">
                  <h2 className="text-lg font-semibold text-gray-900 mb-2">Description</h2>
                  <p className="text-gray-700 whitespace-pre-wrap">{event.description}</p>
                </div>
              )}

              {/* Event Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                {/* Date & Time */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Date & Time
                  </h3>
                  <div className="space-y-2 text-gray-700">
                    <p>
                      <span className="font-medium">Start:</span> {formatDate(event.start_date)}
                    </p>
                    <p>
                      <span className="font-medium">End:</span> {formatDate(event.end_date)}
                    </p>
                  </div>
                </div>

                {/* Location */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Location
                  </h3>
                  <div className="space-y-1 text-gray-700">
                    <p className="font-medium">{event.venue}</p>
                    <p>{event.location_address}</p>
                    <p>
                      {event.location_city}, {event.location_state}, {event.location_country}
                    </p>
                  </div>
                </div>

                {/* Organizer */}
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                    <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    Organizer
                  </h3>
                  <div className="flex items-center space-x-3">
                    {event.organizer_avatar && (
                      <Image
                        src={event.organizer_avatar}
                        alt={event.organizer_name || 'Organizer'}
                        width={40}
                        height={40}
                        className="rounded-full"
                        unoptimized
                      />
                    )}
                    <div>
                      <p className="font-medium text-gray-900">{event.organizer_name}</p>
                      {event.organizer_email && (
                        <p className="text-sm text-gray-600">{event.organizer_email}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Tags */}
                {event.tags && event.tags.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
                      <svg className="w-5 h-5 mr-2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                      </svg>
                      Tags
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {event.tags.map((tag, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tickets Section */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">Event Tickets</h2>
              <span className="text-sm text-gray-600">{tickets?.length || 0} ticket types</span>
            </div>

            {ticketsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-passpro-orange-500"></div>
              </div>
            ) : tickets && tickets.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Type</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Price</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Available</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Sold</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Type</th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-900">Sale Period</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((ticket) => (
                      <tr key={ticket.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="py-4 px-4">
                          <div>
                            <p className="font-medium text-gray-900">{ticket.type_name}</p>
                            {ticket.description && (
                              <p className="text-sm text-gray-600 mt-1">{ticket.description}</p>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-semibold text-gray-900">
                            {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="text-gray-700">
                            {ticket.available === null ? 'Unlimited' : ticket.available}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          <span className="text-gray-700">{ticket.sold_count || 0}</span>
                        </td>
                        <td className="py-4 px-4">
                          {ticket.is_group_ticket ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              Group ({ticket.group_size || 'N/A'} people)
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              Individual
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          <div className="text-sm text-gray-600">
                            <p>{formatDate(ticket.sale_start_date)}</p>
                            <p className="text-gray-500">to</p>
                            <p>{formatDate(ticket.sale_end_date)}</p>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-12">
                <svg
                  className="w-16 h-16 text-gray-400 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Tickets Available</h3>
                <p className="text-gray-600">This event doesn't have any tickets configured yet.</p>
              </div>
            )}
          </div>
        </div>
    </div>
  );
}



