'use client';

import { useState } from 'react';
import { useQuery } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Image from 'next/image';
import Dropdown from '@/components/Dropdown';

interface Community {
  id: string;
  event_id: string;
  name: string;
  type: 'public' | 'private';
  created_by: string;
  created_at: string;
  updated_at: string;
  event_title?: string;
  event_status?: string;
  event_start_date?: string;
  event_cover_image?: string;
  organizer_name?: string;
  organizer_email?: string;
  organizer_avatar?: string;
  member_count: number;
}

export default function CommunitiesPage() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'public' | 'private'>('all');

  // Fetch communities
  const { data: communitiesData, isLoading, error } = useQuery<{ data: Community[]; total: number }>(
    ['communities', searchTerm, typeFilter],
    async () => {
      const params: any = { limit: 100 };
      if (searchTerm) params.search = searchTerm;
      if (typeFilter !== 'all') params.type = typeFilter;
      
      const response = await api.get('/communities', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    }
  );

  const communities = communitiesData?.data || [];
  const totalCommunities = communitiesData?.total || 0;

  // Filter communities
  const filteredCommunities = communities.filter((community) => {
    const matchesSearch =
      !searchTerm ||
      community.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      community.event_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      community.organizer_name?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesType = typeFilter === 'all' || community.type === typeFilter;

    return matchesSearch && matchesType;
  });

  // Calculate stats
  const stats = {
    total: communities.length,
    public: communities.filter((c) => c.type === 'public').length,
    private: communities.filter((c) => c.type === 'private').length,
    totalMembers: communities.reduce((sum, c) => sum + (c.member_count || 0), 0),
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    const year = date.getFullYear();
    return `${month}. ${day}, ${year}`;
  };

  const getEventStatusBadgeColor = (status?: string) => {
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading communities...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Community Management</h1>
        <p className="text-sm text-gray-600 mt-1">View and manage all event communities</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Communities</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.total}</p>
            </div>
            <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Public Communities</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.public}</p>
            </div>
            <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Private Communities</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.private}</p>
            </div>
            <div className="w-16 h-16 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Members</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalMembers}</p>
            </div>
            <div className="w-16 h-16 bg-passpro-orange-100 rounded-lg flex items-center justify-center">
              <svg className="w-8 h-8 text-passpro-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="mb-6 space-y-4">
        {/* Search Bar */}
        <div className="relative">
          <input
            type="text"
            placeholder="Search communities by name, event title, or organizer..."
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

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-3">
          <Dropdown
            label="Type"
            value={typeFilter}
            onChange={(value) => setTypeFilter(value as any)}
            options={[
              { value: 'all', label: 'All Types' },
              { value: 'public', label: 'Public' },
              { value: 'private', label: 'Private' },
            ]}
          />

          <div className="ml-auto flex items-center">
            <span className="text-sm text-gray-600">
              {filteredCommunities.length} {filteredCommunities.length === 1 ? 'community' : 'communities'}
            </span>
          </div>
        </div>
      </div>

      {/* Communities List */}
      {error ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-600">Failed to load communities. Please try again.</p>
        </div>
      ) : filteredCommunities && filteredCommunities.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCommunities.map((community) => (
            <div
              key={community.id}
              className="bg-white rounded-lg border border-gray-200 overflow-hidden transition-colors hover:border-gray-300"
            >
              {/* Event Image */}
              {community.event_cover_image ? (
                <div className="h-48 bg-gray-200 overflow-hidden relative">
                  <Image
                    src={community.event_cover_image}
                    alt={community.event_title || 'Event'}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
              ) : (
                <div className="h-48 bg-gradient-to-br from-passpro-orange-100 to-passpro-orange-200 flex items-center justify-center">
                  <svg className="w-16 h-16 text-passpro-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              )}

              <div className="p-6">
                {/* Community Name */}
                <div className="mb-3">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1 line-clamp-2">{community.name}</h3>
                  {community.event_title && (
                    <p className="text-sm text-gray-600 line-clamp-1">{community.event_title}</p>
                  )}
                </div>

                {/* Community Details */}
                <div className="space-y-2 mb-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Type</span>
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium ${
                        community.type === 'public'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      {community.type}
                    </span>
                  </div>

                  {community.event_status && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">Event Status</span>
                      <span
                        className={`px-2 py-1 rounded-full text-xs font-medium ${getEventStatusBadgeColor(
                          community.event_status
                        )}`}
                      >
                        {community.event_status}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-500">Members</span>
                    <span className="text-sm font-medium text-gray-900">{community.member_count || 0}</span>
                  </div>

                  {community.organizer_name && (
                    <div className="flex items-center space-x-2">
                      {community.organizer_avatar ? (
                        <Image
                          src={community.organizer_avatar}
                          alt={community.organizer_name}
                          width={24}
                          height={24}
                          className="rounded-full"
                          unoptimized
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-200 rounded-full flex items-center justify-center">
                          <span className="text-xs text-gray-600">
                            {community.organizer_name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <span className="text-xs text-gray-600 truncate">{community.organizer_name}</span>
                    </div>
                  )}

                  {community.event_start_date && (
                    <div className="flex items-center text-xs text-gray-500">
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span>{formatDate(community.event_start_date)}</span>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                  <span className="text-xs text-gray-500">Created {formatDate(community.created_at)}</span>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => router.push(`/events/${community.event_id}`)}
                      className="px-3 py-1.5 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="View event"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                    </button>
                  </div>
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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
          </svg>
          <h3 className="text-lg font-medium text-gray-900 mb-2">No communities found</h3>
          <p className="text-gray-600">
            {searchTerm || typeFilter !== 'all'
              ? 'Try adjusting your search or filters'
              : 'No communities have been created yet'}
          </p>
        </div>
      )}
    </div>
  );
}
