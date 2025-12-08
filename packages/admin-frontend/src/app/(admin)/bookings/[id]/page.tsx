'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useRouter, useParams } from 'next/navigation';
import api from '@/lib/api';
import Image from 'next/image';

interface BookingDetail {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_avatar?: string;
  user_phone?: string;
  event_id: string;
  event_title: string;
  event_description?: string;
  event_start_date: string;
  event_end_date: string;
  event_venue: string;
  event_location_address?: string;
  event_location_city?: string;
  event_cover_image?: string;
  ticket_id: string;
  ticket_type_name: string;
  ticket_price: number;
  ticket_description?: string;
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
  transaction_created_at: string | null;
  created_at: string;
  scans?: Array<{
    id: string;
    scanned_at: string;
    status: string;
    scanner_name?: string;
    scanner_email?: string;
    location_latitude?: number;
    location_longitude?: number;
    notes?: string;
  }>;
}

export default function BookingDetailPage() {
  const router = useRouter();
  const params = useParams();
  const queryClient = useQueryClient();
  const bookingId = params.id as string;
  const [showResendModal, setShowResendModal] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [useCustomRecipient, setUseCustomRecipient] = useState(false);

  const { data: booking, isLoading, error } = useQuery<BookingDetail>(
    ['booking', bookingId],
    async () => {
      const response = await api.get(`/admin/bookings/${bookingId}`);
      return response.data.data;
    }
  );

  // Resend ticket mutation
  const resendMutation = useMutation(
    async (data: { recipientEmail?: string; recipientName?: string }) => {
      const response = await api.post(`/admin/bookings/${bookingId}/resend`, data);
      return response.data;
    },
    {
      onSuccess: () => {
        setShowResendModal(false);
        setRecipientEmail('');
        setRecipientName('');
        setUseCustomRecipient(false);
        alert('Ticket sent successfully!');
      },
      onError: (error: any) => {
        alert(`Failed to send ticket: ${error.response?.data?.message || error.message}`);
      },
    }
  );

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
      month: 'long',
      day: 'numeric',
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading booking details...</p>
        </div>
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-600">Failed to load booking details. Please try again.</p>
        <button
          onClick={() => router.back()}
          className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
        >
          Go Back
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <button
            onClick={() => router.back()}
            className="text-passpro-orange-500 hover:text-passpro-orange-600 mb-2 flex items-center"
          >
            <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Bookings
          </button>
          <h1 className="text-2xl font-bold text-gray-900">Booking Details</h1>
          <p className="text-sm text-gray-600 mt-1">Booking ID: {booking.id}</p>
        </div>
        <span className={`px-4 py-2 inline-flex text-sm leading-5 font-semibold rounded-full ${getStatusBadgeColor(booking.status)}`}>
          {booking.status.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* User Information */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">User Information</h2>
            <div className="flex items-start">
              {booking.user_avatar ? (
                <Image
                  src={booking.user_avatar}
                  alt={booking.user_name}
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-full object-cover"
                  unoptimized
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center">
                  <span className="text-gray-500 font-medium text-xl">
                    {booking.user_name?.charAt(0).toUpperCase() || 'U'}
                  </span>
                </div>
              )}
              <div className="ml-4 flex-1">
                <h3 className="text-lg font-medium text-gray-900">{booking.user_name}</h3>
                <p className="text-sm text-gray-600">{booking.user_email}</p>
                {booking.user_phone && (
                  <p className="text-sm text-gray-600">{booking.user_phone}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">User ID: {booking.user_id}</p>
              </div>
            </div>
          </div>

          {/* Event Information */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Event Information</h2>
            {booking.event_cover_image && (
              <div className="mb-4">
                <Image
                  src={booking.event_cover_image}
                  alt={booking.event_title}
                  width={600}
                  height={300}
                  className="w-full h-48 object-cover rounded-lg"
                  unoptimized
                />
              </div>
            )}
            <h3 className="text-xl font-bold text-gray-900 mb-2">{booking.event_title}</h3>
            {booking.event_description && (
              <p className="text-sm text-gray-600 mb-4">{booking.event_description}</p>
            )}
            <div className="space-y-2">
              <div className="flex items-center text-sm">
                <svg className="w-5 h-5 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-gray-900">
                  {formatDate(booking.event_start_date)} - {formatDate(booking.event_end_date)}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <svg className="w-5 h-5 text-gray-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span className="text-gray-900">{booking.event_venue}</span>
              </div>
              {booking.event_location_address && (
                <div className="text-sm text-gray-600 ml-7">
                  {booking.event_location_address}
                  {booking.event_location_city && `, ${booking.event_location_city}`}
                </div>
              )}
            </div>
          </div>

          {/* Ticket Information */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Ticket Information</h2>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Ticket Type:</span>
                <span className="text-sm font-medium text-gray-900">{booking.ticket_type_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Unit Price:</span>
                <span className="text-sm font-medium text-gray-900">{formatCurrency(booking.ticket_price)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Quantity:</span>
                <span className="text-sm font-medium text-gray-900">{booking.quantity}</span>
              </div>
              <div className="border-t border-gray-200 pt-3 mt-3">
                <div className="flex justify-between">
                  <span className="text-base font-semibold text-gray-900">Total Amount:</span>
                  <span className="text-base font-bold text-gray-900">{formatCurrency(booking.total_amount)}</span>
                </div>
              </div>
              {booking.ticket_description && (
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <p className="text-sm text-gray-600">{booking.ticket_description}</p>
                </div>
              )}
            </div>
          </div>

          {/* QR Code */}
          {booking.qr_code && booking.status === 'paid' && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">QR Code</h2>
              <div className="flex flex-col items-center">
                <Image
                  src={booking.qr_code}
                  alt="Ticket QR Code"
                  width={200}
                  height={200}
                  className="border border-gray-200 rounded-lg"
                  unoptimized
                />
                {booking.qr_code_expiry && (
                  <p className="text-xs text-gray-500 mt-2">
                    Expires: {formatDate(booking.qr_code_expiry)}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Verification History */}
          {booking.scans && booking.scans.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Verification History</h2>
              <div className="space-y-3">
                {booking.scans.map((scan) => (
                  <div key={scan.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {scan.scanner_name || 'Unknown Scanner'}
                        </p>
                        <p className="text-xs text-gray-500">{scan.scanner_email}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                        scan.status === 'valid' ? 'bg-green-100 text-green-800' :
                        scan.status === 'duplicate' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {scan.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500">{formatDate(scan.scanned_at)}</p>
                    {scan.notes && (
                      <p className="text-sm text-gray-600 mt-2">{scan.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Payment Information */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment Information</h2>
            {booking.transaction_reference ? (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Transaction Reference:</span>
                  <span className="text-sm font-mono text-gray-900">{booking.transaction_reference}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Payment Provider:</span>
                  <span className="text-sm font-medium text-gray-900 capitalize">{booking.payment_provider}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Transaction Status:</span>
                  <span className={`px-2 py-1 text-xs font-semibold rounded-full ${
                    booking.transaction_status === 'success' ? 'bg-green-100 text-green-800' :
                    booking.transaction_status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                    'bg-red-100 text-red-800'
                  }`}>
                    {booking.transaction_status}
                  </span>
                </div>
                {booking.transaction_amount && (
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Amount:</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatCurrency(booking.transaction_amount)}
                    </span>
                  </div>
                )}
                {booking.transaction_created_at && (
                  <div className="flex justify-between">
                    <span className="text-sm text-gray-600">Payment Date:</span>
                    <span className="text-sm text-gray-900">{formatDate(booking.transaction_created_at)}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No payment information available</p>
            )}
          </div>

          {/* Booking Metadata */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Booking Details</h2>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Booking ID:</span>
                <span className="text-sm font-mono text-gray-900">{booking.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Created:</span>
                <span className="text-sm text-gray-900">{formatDate(booking.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">Status:</span>
                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(booking.status)}`}>
                  {booking.status}
                </span>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions</h2>
            <div className="space-y-2">
              <button
                onClick={() => router.push(`/events/${booking.event_id}`)}
                className="w-full px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
              >
                View Event
              </button>
              <button
                onClick={() => router.push(`/users/${booking.user_id}`)}
                className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                View User
              </button>
              {booking.status === 'paid' && (
                <button
                  onClick={() => setShowResendModal(true)}
                  className="w-full px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  Resend Ticket
                </button>
              )}
              <a
                href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'}/bookings/${bookingId}/download`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-center block"
              >
                Download PDF
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Resend Ticket Modal */}
      {showResendModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Resend Ticket</h2>
            
            <div className="mb-4">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={useCustomRecipient}
                  onChange={(e) => {
                    setUseCustomRecipient(e.target.checked);
                    if (!e.target.checked) {
                      setRecipientEmail('');
                      setRecipientName('');
                    } else {
                      setRecipientEmail(booking.user_email);
                      setRecipientName(booking.user_name);
                    }
                  }}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Send to different recipient</span>
              </label>
            </div>

            {useCustomRecipient && (
              <>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Recipient Name
                  </label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="Enter recipient name"
                  />
                </div>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Recipient Email
                  </label>
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="Enter recipient email"
                  />
                </div>
              </>
            )}

            {!useCustomRecipient && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  Ticket will be sent to: <strong>{booking.user_name}</strong> ({booking.user_email})
                </p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowResendModal(false);
                  setRecipientEmail('');
                  setRecipientName('');
                  setUseCustomRecipient(false);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (useCustomRecipient) {
                    if (!recipientName || !recipientEmail) {
                      alert('Please enter recipient name and email');
                      return;
                    }
                    resendMutation.mutate({ recipientEmail, recipientName });
                  } else {
                    resendMutation.mutate({});
                  }
                }}
                disabled={resendMutation.isLoading}
                className="flex-1 px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {resendMutation.isLoading ? 'Sending...' : 'Send Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


