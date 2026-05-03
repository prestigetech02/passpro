'use client';

import { useState } from 'react';
import { useQuery } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Image from 'next/image';
import Dropdown from '@/components/Dropdown';

interface Booking {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_avatar?: string;
  event_id: string;
  event_title: string;
  event_start_date: string;
  event_end_date: string;
  event_venue: string;
  event_cover_image?: string;
  ticket_id: string;
  ticket_type_name: string;
  ticket_price: number;
  quantity: number;
  total_amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  qr_code: string | null;
  qr_code_expiry: string | null;
  transaction_id: string | null;
  transaction_reference: string | null;
  transaction_status: string | null;
  transaction_amount: number | null;
  payment_provider: string | null;
  scan_count: number;
  last_scan_at: string | null;
  created_at: string;
}

interface BookingStats {
  totalBookings: number;
  bookingsByStatus: Array<{ status: string; count: number; total_revenue: number }>;
  totalRevenue: { total: number; count: number };
  topEvents: Array<{
    id: string;
    title: string;
    booking_count: number;
    total_revenue: number;
    total_tickets: number;
  }>;
  recentBookings: Array<{ date: string; count: number; revenue: number }>;
  verificationStats: {
    total_purchases: number;
    verified_purchases: number;
    total_scans: number;
  };
}

export default function BookingsPage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const bookingsPerPage = 20;

  // Fetch booking stats
  const { data: stats, isLoading: statsLoading } = useQuery<BookingStats>(
    ['booking-stats', startDate, endDate],
    async () => {
      const params: any = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/admin/bookings/stats', { params });
      return response.data.data;
    },
    {
      refetchInterval: 60000, // Refetch every minute
    }
  );

  // Fetch bookings
  const { data: bookingsData, isLoading: bookingsLoading, error: bookingsError } = useQuery<{
    data: Booking[];
    total: number;
  }>(
    ['bookings', statusFilter, eventFilter, searchTerm, startDate, endDate, currentPage],
    async () => {
      const params: any = {
        limit: bookingsPerPage,
        offset: (currentPage - 1) * bookingsPerPage,
      };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (eventFilter !== 'all') params.eventId = eventFilter;
      if (searchTerm) params.search = searchTerm;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/admin/bookings', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    }
  );

  const bookings = bookingsData?.data || [];
  const totalBookings = bookingsData?.total || 0;
  const totalPages = Math.ceil(totalBookings / bookingsPerPage);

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
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDateOnly = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatTimeOnly = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      case 'refunded':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleBookingClick = (bookingId: string) => {
    router.push(`/bookings/${bookingId}`);
  };

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading booking data...</p>
        </div>
      </div>
    );
  }

  const statsData = stats || {
    totalBookings: 0,
    bookingsByStatus: [],
    totalRevenue: { total: 0, count: 0 },
    topEvents: [],
    recentBookings: [],
    verificationStats: { total_purchases: 0, verified_purchases: 0, total_scans: 0 },
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Bookings Management</h1>
        <p className="text-sm text-gray-600 mt-1">View and manage all ticket bookings</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        {/* Total Bookings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Bookings</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{statsData.totalBookings}</p>
            </div>
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 012-2h10a2 2 0 012 2v16a2 2 0 01-2 2H7a2 2 0 01-2-2V5z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Revenue</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {formatCurrency(statsData.totalRevenue.total || 0)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{statsData.totalRevenue.count || 0} paid bookings</p>
            </div>
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Paid Bookings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Paid Bookings</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {statsData.bookingsByStatus.find((s) => s.status === 'paid')?.count || 0}
              </p>
            </div>
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Verified Tickets */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Verified Tickets</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {statsData.verificationStats.verified_purchases || 0}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {statsData.verificationStats.total_scans || 0} total scans
              </p>
            </div>
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 space-y-4">
        <div className="relative">
          <input
            type="text"
            placeholder="Search by user name, email, event title, ticket type, or transaction reference..."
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

        <div className="flex flex-wrap gap-3 items-end">
          <div className="w-48">
            <Dropdown
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'pending', label: 'Pending' },
                { value: 'paid', label: 'Paid' },
                { value: 'cancelled', label: 'Cancelled' },
                { value: 'refunded', label: 'Refunded' },
              ]}
            />
          </div>
          <div className="w-48">
            <label className="text-sm font-medium text-gray-700 mb-1 block">Start Date:</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="w-48">
            <label className="text-sm font-medium text-gray-700 mb-1 block">End Date:</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="ml-auto flex items-center">
            <span className="text-sm text-gray-600">
              {totalBookings} {totalBookings === 1 ? 'booking' : 'bookings'}
            </span>
          </div>
        </div>
      </div>

      {/* Bookings Table */}
      {bookingsLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading bookings...</p>
          </div>
        </div>
      ) : bookingsError ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">Failed to load bookings. Please try again.</p>
        </div>
      ) : bookings.length > 0 ? (
        <>
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[300px]">
                      Event
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider" style={{ width: 'calc(12rem - 4px)' }}>
                      Ticket
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-16">
                      Qtty
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Verification
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-44">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {bookings.map((booking) => (
                    <tr
                      key={booking.id}
                      className="hover:bg-gray-50 cursor-pointer"
                      onClick={() => handleBookingClick(booking.id)}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          {booking.user_avatar ? (
                            <Image
                              src={booking.user_avatar}
                              alt={booking.user_name}
                              width={40}
                              height={40}
                              className="h-10 w-10 rounded-full object-cover"
                              unoptimized
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-gray-500 font-medium">
                                {booking.user_name?.charAt(0).toUpperCase() || 'U'}
                              </span>
                            </div>
                          )}
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{booking.user_name}</div>
                            <div className="text-sm text-gray-500">{booking.user_email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">{booking.event_title}</div>
                        <div className="text-sm text-gray-500">{booking.event_venue}</div>
                        <div className="text-xs text-gray-400">{formatDate(booking.event_start_date)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap" style={{ width: 'calc(12rem - 4px)' }}>
                        <div className="text-sm text-gray-900 truncate">{booking.ticket_type_name}</div>
                        <div className="text-xs text-gray-500">{formatCurrency(booking.ticket_price)}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{booking.quantity}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">
                          {formatCurrency(booking.total_amount)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(booking.status)}`}>
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {booking.transaction_reference ? (
                          <div>
                            <div className="text-sm text-gray-900 font-mono text-xs">
                              {booking.transaction_reference.substring(0, 12)}...
                            </div>
                            <div className="text-xs text-gray-500">{booking.payment_provider}</div>
                            {booking.transaction_status && (
                              <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium mt-1 ${
                                booking.transaction_status === 'success' ? 'bg-green-100 text-green-800' :
                                booking.transaction_status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-red-100 text-red-800'
                              }`}>
                                {booking.transaction_status}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">No payment</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {booking.status === 'paid' ? (
                          <div>
                            <div className="text-sm text-gray-900">
                              {booking.scan_count || 0} {booking.scan_count === 1 ? 'scan' : 'scans'}
                            </div>
                            {booking.last_scan_at && (
                              <div className="text-xs text-gray-500">
                                Last: {formatDate(booking.last_scan_at)}
                              </div>
                            )}
                            {booking.qr_code ? (
                              <span className="inline-flex px-1.5 py-0.5 rounded text-xs font-medium mt-1 bg-green-100 text-green-800">
                                QR Active
                              </span>
                            ) : (
                              <span className="inline-flex px-1.5 py-0.5 rounded text-xs font-medium mt-1 bg-gray-100 text-gray-800">
                                No QR
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500 w-44">
                        <div className="whitespace-nowrap">{formatDateOnly(booking.created_at)}</div>
                        <div className="text-xs text-gray-400 whitespace-nowrap">{formatTimeOnly(booking.created_at)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing {(currentPage - 1) * bookingsPerPage + 1} to {Math.min(currentPage * bookingsPerPage, totalBookings)} of {totalBookings} bookings
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
          <svg
            className="w-16 h-16 text-gray-400 mx-auto mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 012-2h10a2 2 0 012 2v16a2 2 0 01-2 2H7a2 2 0 01-2-2V5z" />
          </svg>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No bookings found</h3>
          <p className="text-gray-600">
            {searchTerm || statusFilter !== 'all' || startDate || endDate
              ? 'Try adjusting your search or filters'
              : 'No bookings have been made yet'}
          </p>
        </div>
      )}
    </div>
  );
}
