'use client';

import { useState } from 'react';
import { useQuery } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Dropdown from '@/components/Dropdown';

interface Campaign {
  id: string;
  event_id: string;
  organizer_id: string;
  organizer_name?: string;
  organizer_email?: string;
  name: string;
  message: string;
  event_title?: string;
  recipient_type: 'all' | 'purchased' | 'bookmarked' | 'custom';
  status: 'draft' | 'scheduled' | 'sending' | 'completed' | 'failed' | 'cancelled';
  total_recipients: number;
  sent_count: number;
  failed_count: number;
  delivery_count: number;
  cost: number;
  scheduled_at?: string | null;
  created_at: string;
  updated_at: string;
}

interface Message {
  id: string;
  campaign_id: string;
  campaign_name?: string;
  recipient_id: string;
  recipient_name?: string;
  recipient_email?: string;
  phone_number: string;
  message: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'undelivered';
  provider_message_id?: string | null;
  cost: number;
  sent_at?: string | null;
  delivered_at?: string | null;
  error_message?: string | null;
  created_at: string;
}

type ViewType = 'campaigns' | 'messages';

export default function BulkSMSPage() {
  const router = useRouter();
  const [viewType, setViewType] = useState<ViewType>('campaigns');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Fetch campaigns
  const { data: campaignsData, isLoading: campaignsLoading } = useQuery<{ data: { campaigns: Campaign[]; total: number } }>(
    ['sms-campaigns', statusFilter],
    async () => {
      const params: any = { limit: 100 };
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      const response = await api.get('/sms/campaigns', { params });
      return response.data;
    },
    {
      enabled: viewType === 'campaigns',
    }
  );

  // Fetch messages
  const { data: messagesData, isLoading: messagesLoading } = useQuery<{ data: { messages: Message[]; total: number } }>(
    ['sms-messages', statusFilter],
    async () => {
      const params: any = { limit: 200 };
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      const response = await api.get('/sms/messages', { params });
      return response.data;
    },
    {
      enabled: viewType === 'messages',
    }
  );

  const campaigns = campaignsData?.data?.campaigns || [];
  const messages = messagesData?.data?.messages || [];

  // Filter campaigns
  const filteredCampaigns = campaigns.filter((campaign) => {
    const matchesSearch =
      !searchTerm ||
      campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      campaign.event_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      campaign.organizer_name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // Filter messages
  const filteredMessages = messages.filter((message) => {
    const matchesSearch =
      !searchTerm ||
      message.phone_number.includes(searchTerm) ||
      message.recipient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      message.campaign_name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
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

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'completed':
      case 'delivered':
        return 'bg-green-100 text-green-800';
      case 'failed':
      case 'undelivered':
        return 'bg-red-100 text-red-800';
      case 'sending':
      case 'sent':
        return 'bg-blue-100 text-blue-800';
      case 'scheduled':
        return 'bg-yellow-100 text-yellow-800';
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'cancelled':
        return 'bg-gray-100 text-gray-600';
      case 'pending':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Calculate stats
  const stats = {
    totalCampaigns: campaigns.length,
    activeCampaigns: campaigns.filter((c) => c.status === 'sending' || c.status === 'scheduled').length,
    completedCampaigns: campaigns.filter((c) => c.status === 'completed').length,
    totalMessages: messages.length,
    deliveredMessages: messages.filter((m) => m.status === 'delivered').length,
    failedMessages: messages.filter((m) => m.status === 'failed' || m.status === 'undelivered').length,
    totalCost: campaigns.reduce((sum, c) => sum + parseFloat(c.cost.toString()), 0),
  };

  const isLoading = viewType === 'campaigns' ? campaignsLoading : messagesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading SMS data...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
        <div>
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Bulk SMS Management</h1>
            <p className="text-sm text-gray-600 mt-1">View and manage SMS campaigns and messages</p>
          </div>

          {/* View Toggle */}
          <div className="bg-white rounded-lg border border-gray-200 p-2 mb-6 inline-flex">
            <button
              onClick={() => setViewType('campaigns')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewType === 'campaigns'
                  ? 'bg-passpro-orange-500 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              Campaigns
            </button>
            <button
              onClick={() => setViewType('messages')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewType === 'messages'
                  ? 'bg-passpro-orange-500 text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`}
            >
              Messages
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            {viewType === 'campaigns' ? (
              <>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Campaigns</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalCampaigns}</p>
                    </div>
                    <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Active</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.activeCampaigns}</p>
                    </div>
                    <div className="w-16 h-16 bg-yellow-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Completed</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.completedCampaigns}</p>
                    </div>
                    <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Cost</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{formatCurrency(stats.totalCost)}</p>
                    </div>
                    <div className="w-16 h-16 bg-passpro-orange-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-passpro-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Messages</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalMessages}</p>
                    </div>
                    <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Delivered</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.deliveredMessages}</p>
                    </div>
                    <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Failed</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">{stats.failedMessages}</p>
                    </div>
                    <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
                <div className="bg-white rounded-lg border border-gray-200 p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Success Rate</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">
                        {stats.totalMessages > 0
                          ? Math.round((stats.deliveredMessages / stats.totalMessages) * 100)
                          : 0}
                        %
                      </p>
                    </div>
                    <div className="w-16 h-16 bg-purple-100 rounded-lg flex items-center justify-center">
                      <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Filters */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Search */}
              <div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder={
                      viewType === 'campaigns'
                        ? 'Search campaigns by name, event, or organizer...'
                        : 'Search messages by phone, recipient, or campaign...'
                    }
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

              {/* Status Filter */}
              <div>
                <Dropdown
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'all', label: 'All Status' },
                    ...(viewType === 'campaigns'
                      ? [
                          { value: 'draft', label: 'Draft' },
                          { value: 'scheduled', label: 'Scheduled' },
                          { value: 'sending', label: 'Sending' },
                          { value: 'completed', label: 'Completed' },
                          { value: 'failed', label: 'Failed' },
                          { value: 'cancelled', label: 'Cancelled' },
                        ]
                      : [
                          { value: 'pending', label: 'Pending' },
                          { value: 'sent', label: 'Sent' },
                          { value: 'delivered', label: 'Delivered' },
                          { value: 'failed', label: 'Failed' },
                          { value: 'undelivered', label: 'Undelivered' },
                        ]),
                  ]}
                  fullWidth
                />
              </div>
            </div>
          </div>

          {/* Campaigns View */}
          {viewType === 'campaigns' && (
            <div>
              {filteredCampaigns.length > 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Campaign</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Event</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Organizer</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Recipients</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Status</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Cost</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {filteredCampaigns.map((campaign) => (
                          <tr key={campaign.id} className="hover:bg-gray-50">
                            <td className="py-4 px-6 text-sm">
                              <div>
                                <p className="font-medium text-gray-900">{campaign.name}</p>
                                <p className="text-gray-500 text-xs mt-1 line-clamp-2">{campaign.message}</p>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-sm text-gray-900">{campaign.event_title || 'N/A'}</td>
                            <td className="py-4 px-6 text-sm text-gray-900">
                              <div>
                                <p className="font-medium">{campaign.organizer_name || 'N/A'}</p>
                                <p className="text-gray-500 text-xs">{campaign.organizer_email || ''}</p>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-sm text-gray-900">
                              <div>
                                <p className="font-medium">{campaign.sent_count} / {campaign.total_recipients}</p>
                                <p className="text-gray-500 text-xs">
                                  {campaign.delivery_count} delivered, {campaign.failed_count} failed
                                </p>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-sm">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(campaign.status)}`}>
                                {campaign.status}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-sm font-medium text-gray-900">{formatCurrency(campaign.cost)}</td>
                            <td className="py-4 px-6 text-sm text-gray-500">{formatDate(campaign.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                  <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No campaigns found</h3>
                  <p className="text-gray-600">
                    {searchTerm || statusFilter !== 'all' ? 'Try adjusting your filters' : 'No SMS campaigns have been created yet'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Messages View */}
          {viewType === 'messages' && (
            <div>
              {filteredMessages.length > 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Campaign</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Recipient</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Phone</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Message</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Status</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Cost</th>
                          <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Sent</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {filteredMessages.map((message) => (
                          <tr key={message.id} className="hover:bg-gray-50">
                            <td className="py-4 px-6 text-sm text-gray-900">{message.campaign_name || 'N/A'}</td>
                            <td className="py-4 px-6 text-sm text-gray-900">
                              <div>
                                <p className="font-medium">{message.recipient_name || 'N/A'}</p>
                                <p className="text-gray-500 text-xs">{message.recipient_email || ''}</p>
                              </div>
                            </td>
                            <td className="py-4 px-6 text-sm text-gray-900 font-mono">{message.phone_number}</td>
                            <td className="py-4 px-6 text-sm text-gray-900">
                              <p className="line-clamp-2 max-w-xs">{message.message}</p>
                            </td>
                            <td className="py-4 px-6 text-sm">
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(message.status)}`}>
                                {message.status}
                              </span>
                            </td>
                            <td className="py-4 px-6 text-sm font-medium text-gray-900">{formatCurrency(message.cost)}</td>
                            <td className="py-4 px-6 text-sm text-gray-500">
                              {message.sent_at ? formatDate(message.sent_at) : formatDate(message.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                  <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No messages found</h3>
                  <p className="text-gray-600">
                    {searchTerm || statusFilter !== 'all' ? 'Try adjusting your filters' : 'No SMS messages have been sent yet'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
    </div>
  );
}


