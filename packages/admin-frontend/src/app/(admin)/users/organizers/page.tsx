'use client';

import { useState } from 'react';
import { useQuery } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Image from 'next/image';

interface Organizer {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  phone?: string;
  country?: string;
  state?: string;
  email_verified: boolean;
  is_active?: boolean;
  created_at: string;
  event_count?: number;
  total_revenue?: number;
}

export default function OrganizersPage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch organizers (users with role='organizer')
  const { data: organizersData, isLoading, error } = useQuery<{ data: Organizer[]; total: number }>(
    ['organizers', searchTerm],
    async () => {
      const params: any = { role: 'organizer' };
      if (searchTerm) params.search = searchTerm;
      
      const response = await api.get('/users', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    }
  );

  const organizers = organizersData?.data || [];
  const totalOrganizers = organizersData?.total || 0;

  const getStatusBadgeColor = (isActive: boolean | undefined) => {
    if (isActive === false) {
      return 'bg-red-100 text-red-800';
    }
    return 'bg-green-100 text-green-800';
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading organizers...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
        <div>
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Organizers</h1>
            <p className="text-sm text-gray-600 mt-1">View and manage all event organizers</p>
          </div>

          {/* Stats Card */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Organizers</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalOrganizers}</p>
              </div>
              <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <input
                type="text"
                placeholder="Search organizers by name or email..."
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

          {/* Organizers List */}
          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Failed to load organizers. Please try again.</p>
            </div>
          ) : organizers && organizers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {organizers.map((organizer) => (
                <div
                  key={organizer.id}
                  className="bg-white rounded-lg border border-gray-200 overflow-hidden transition-colors hover:border-gray-300"
                >
                  <div className="p-6">
                    {/* Organizer Avatar and Info */}
                    <div className="flex items-center space-x-4 mb-4">
                      {organizer.avatar ? (
                        <Image
                          src={organizer.avatar}
                          alt={organizer.name}
                          width={56}
                          height={56}
                          className="rounded-full"
                          unoptimized
                        />
                      ) : (
                        <div className="w-14 h-14 bg-gradient-to-br from-passpro-orange-100 to-passpro-orange-200 rounded-full flex items-center justify-center">
                          <span className="text-2xl font-semibold text-passpro-orange-600">
                            {organizer.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-gray-900 truncate">{organizer.name}</h3>
                        <p className="text-sm text-gray-600 truncate">{organizer.email}</p>
                      </div>
                    </div>

                    {/* Status Badges */}
                    <div className="flex items-center space-x-2 mb-4 flex-wrap">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(organizer.is_active)}`}>
                        {organizer.is_active === false ? 'Disabled' : 'Active'}
                      </span>
                      {organizer.email_verified && (
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 flex items-center space-x-1">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Verified</span>
                        </span>
                      )}
                    </div>

                    {/* Stats */}
                    <div className="space-y-2 mb-4 text-sm">
                      {organizer.event_count !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Events:</span>
                          <span className="font-medium text-gray-900">{organizer.event_count}</span>
                        </div>
                      )}
                      {organizer.total_revenue !== undefined && (
                        <div className="flex justify-between">
                          <span className="text-gray-600">Revenue:</span>
                          <span className="font-medium text-gray-900">{formatCurrency(organizer.total_revenue)}</span>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                      <span className="text-xs text-gray-500">Joined {formatDate(organizer.created_at)}</span>
                      <button
                        onClick={() => router.push(`/users/organizers/${organizer.id}`)}
                        className="px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="View organizer details"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
              <svg
                className="w-16 h-16 text-gray-400 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No organizers found</h3>
              <p className="text-gray-600">
                {searchTerm ? 'Try adjusting your search' : 'No organizers have been registered yet'}
              </p>
            </div>
          )}
        </div>
    </div>
  );
}
