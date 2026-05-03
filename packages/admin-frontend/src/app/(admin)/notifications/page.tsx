'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

interface Broadcast {
  id: string;
  admin_id: string;
  admin_name: string;
  admin_email: string;
  title: string;
  message: string;
  broadcast_type: 'all_users' | 'organizers' | 'event_attendees' | 'all_event_attendees' | 'custom';
  target_event_id?: string | null;
  event_title?: string | null;
  target_user_ids?: string[] | null;
  status: 'pending' | 'sending' | 'completed' | 'failed';
  total_recipients: number;
  success_count: number;
  failure_count: number;
  sent_at?: string | null;
  created_at: string;
}

interface Notification {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_role?: string;
  type: string;
  title: string;
  message: string;
  data?: Record<string, any> | null;
  read: boolean;
  created_at: string;
}

interface NotificationStats {
  totalNotifications: number;
  unreadNotifications: number;
  totalBroadcasts: number;
  completedBroadcasts: number;
  totalBroadcastRecipients: number;
}

const broadcastSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(255, 'Title must be less than 255 characters'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
  broadcast_type: z.enum(['all_users', 'organizers', 'event_attendees', 'all_event_attendees', 'custom']),
  event_id: z.string().optional(),
  event_ids: z.array(z.string()).optional(),
  user_ids: z.array(z.string()).optional(),
  notification_type: z.string().optional(),
});

type BroadcastFormData = z.infer<typeof broadcastSchema>;

type TabType = 'send' | 'history' | 'all';

export default function NotificationsPage() {
  const [activeTab, setActiveTab] = useState<TabType>('send');
  const [searchTerm, setSearchTerm] = useState('');
  const [broadcastTypeFilter, setBroadcastTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [currentNotificationPage, setCurrentNotificationPage] = useState(1);
  const notificationsPerPage = 10;
  const [eventSearchTerm, setEventSearchTerm] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<Array<{ id: string; title: string }>>([]);
  const [isEventDropdownOpen, setIsEventDropdownOpen] = useState(false);
  const queryClient = useQueryClient();

  const {
    register: registerBroadcast,
    handleSubmit: handleSubmitBroadcast,
    reset: resetBroadcast,
    watch: watchBroadcast,
    formState: { errors: errorsBroadcast },
  } = useForm<BroadcastFormData>({
    resolver: zodResolver(broadcastSchema),
    defaultValues: {
      broadcast_type: 'all_users',
      notification_type: 'admin_broadcast',
    },
  });

  const watchedBroadcastType = watchBroadcast('broadcast_type');

  // Fetch stats
  const { data: stats, isLoading: statsLoading } = useQuery<NotificationStats>(
    'notification-stats',
    async () => {
      const response = await api.get('/admin/notifications/stats');
      return response.data.data;
    }
  );

  // Fetch broadcasts (history)
  const { data: broadcastsData, isLoading: broadcastsLoading } = useQuery<{ data: Broadcast[]; pagination: any }>(
    'admin-broadcasts',
    async () => {
      const response = await api.get('/admin/notifications/broadcasts');
      return response.data;
    }
  );

  const broadcasts = Array.isArray(broadcastsData?.data) ? broadcastsData.data : [];

  // Fetch events for dropdown (when event_attendees is selected)
  const { data: eventsData, isLoading: eventsLoading } = useQuery<{ data: any[]; count: number }>(
    'events-list',
    async () => {
      const response = await api.get('/events', {
        params: { limit: 100 },
      });
      return response.data;
    },
    {
      enabled: watchedBroadcastType === 'event_attendees' && isBroadcastModalOpen,
    }
  );

  const events = Array.isArray(eventsData?.data) ? eventsData.data : [];
  const filteredEvents = events.filter((event: any) => {
    // Filter by search term
    const matchesSearch =
      !eventSearchTerm ||
      event.title?.toLowerCase().includes(eventSearchTerm.toLowerCase()) ||
      event.id?.toLowerCase().includes(eventSearchTerm.toLowerCase());
    
    // Exclude already selected events
    const notAlreadySelected = !selectedEvents.some((se) => se.id === event.id);
    
    return matchesSearch && notAlreadySelected;
  }).slice(0, 20); // Limit to 20 results for better UX

  // Fetch all notifications
  const { data: notificationsData, isLoading: notificationsLoading } = useQuery<{ data: Notification[]; pagination: any }>(
    ['admin-notifications-all', searchTerm],
    async () => {
      const response = await api.get('/admin/notifications/all', {
        params: { limit: 100 },
      });
      return response.data;
    }
  );

  const notifications = Array.isArray(notificationsData?.data) ? notificationsData.data : [];

  // Filter broadcasts
  const filteredBroadcasts = broadcasts.filter((broadcast) => {
    const matchesSearch =
      broadcast.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      broadcast.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      broadcast.admin_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = broadcastTypeFilter === 'all' || broadcast.broadcast_type === broadcastTypeFilter;
    const matchesStatus = statusFilter === 'all' || broadcast.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  // Filter notifications
  const filteredNotifications = notifications.filter((notification) => {
    return (
      notification.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notification.message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notification.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notification.user_email?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Pagination for notifications
  const totalNotificationPages = Math.ceil(filteredNotifications.length / notificationsPerPage);
  const startNotificationIndex = (currentNotificationPage - 1) * notificationsPerPage;
  const endNotificationIndex = startNotificationIndex + notificationsPerPage;
  const paginatedNotifications = filteredNotifications.slice(startNotificationIndex, endNotificationIndex);

  // Reset to page 1 when search term changes
  useEffect(() => {
    setCurrentNotificationPage(1);
  }, [searchTerm]);

  // Close event dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isEventDropdownOpen && !target.closest('.event-dropdown-container')) {
        setIsEventDropdownOpen(false);
      }
    };

    if (isEventDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isEventDropdownOpen]);

  // Broadcast mutations
  const broadcastToAllMutation = useMutation(
    async (data: BroadcastFormData) => {
      const response = await api.post('/admin/notifications/broadcast/all-users', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('admin-broadcasts');
        queryClient.invalidateQueries('notification-stats');
        setIsBroadcastModalOpen(false);
        resetBroadcast();
        alert('Broadcast sent successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to send broadcast');
      },
    }
  );

  const broadcastToOrganizersMutation = useMutation(
    async (data: BroadcastFormData) => {
      const response = await api.post('/admin/notifications/broadcast/organizers', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('admin-broadcasts');
        queryClient.invalidateQueries('notification-stats');
        setIsBroadcastModalOpen(false);
        resetBroadcast();
        alert('Broadcast sent to organizers successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to send broadcast');
      },
    }
  );

  const broadcastToEventAttendeesMutation = useMutation(
    async (data: BroadcastFormData & { event_id?: string; event_ids?: string[] }) => {
      const response = await api.post('/admin/notifications/broadcast/event-attendees', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('admin-broadcasts');
        queryClient.invalidateQueries('notification-stats');
        setIsBroadcastModalOpen(false);
        resetBroadcast();
        setSelectedEvents([]);
        setEventSearchTerm('');
        setIsEventDropdownOpen(false);
        alert('Broadcast sent to event attendees successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to send broadcast');
      },
    }
  );

  const broadcastToAllEventAttendeesMutation = useMutation(
    async (data: BroadcastFormData) => {
      const response = await api.post('/admin/notifications/broadcast/all-event-attendees', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('admin-broadcasts');
        queryClient.invalidateQueries('notification-stats');
        setIsBroadcastModalOpen(false);
        resetBroadcast();
        alert('Broadcast sent to all event attendees successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to send broadcast');
      },
    }
  );

  const handleBroadcast = (data: BroadcastFormData) => {
    switch (data.broadcast_type) {
      case 'all_users':
        broadcastToAllMutation.mutate(data);
        break;
      case 'organizers':
        broadcastToOrganizersMutation.mutate(data);
        break;
      case 'event_attendees':
        if (selectedEvents.length > 0) {
          const eventIds = selectedEvents.map((e) => e.id);
          broadcastToEventAttendeesMutation.mutate({ 
            ...data, 
            event_ids: eventIds,
            event_id: eventIds[0] // For backward compatibility
          });
        } else {
          alert('Please select at least one event');
        }
        break;
      case 'all_event_attendees':
        broadcastToAllEventAttendeesMutation.mutate(data);
        break;
      default:
        alert('Invalid broadcast type');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getBroadcastTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      all_users: 'All Users',
      organizers: 'Organizers',
      event_attendees: 'Event Attendees',
      all_event_attendees: 'All Event Attendees',
      custom: 'Custom Users',
    };
    return labels[type] || type;
  };

  const getStatusBadgeColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-800',
      sending: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      failed: 'bg-red-100 text-red-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div>
      <div>
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Notification Management</h1>
          <p className="text-sm text-gray-600 mt-1">Send broadcast notifications and manage notification history</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <p className="text-sm font-medium text-gray-600">Total Notifications</p>
            <p className="text-[20px] font-bold text-gray-900 mt-1">
              {statsLoading ? (
                <span className="text-gray-400">Loading...</span>
              ) : (
                (stats?.totalNotifications || 0).toLocaleString()
              )}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <p className="text-sm font-medium text-gray-600">Unread</p>
            <p className="text-[20px] font-bold text-gray-900 mt-1">
              {statsLoading ? (
                <span className="text-gray-400">Loading...</span>
              ) : (
                (stats?.unreadNotifications || 0).toLocaleString()
              )}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <p className="text-sm font-medium text-gray-600">Total Broadcasts</p>
            <p className="text-[20px] font-bold text-gray-900 mt-1">
              {statsLoading ? (
                <span className="text-gray-400">Loading...</span>
              ) : (
                stats?.totalBroadcasts || 0
              )}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <p className="text-sm font-medium text-gray-600">Completed</p>
            <p className="text-[20px] font-bold text-gray-900 mt-1">
              {statsLoading ? (
                <span className="text-gray-400">Loading...</span>
              ) : (
                stats?.completedBroadcasts || 0
              )}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <p className="text-sm font-medium text-gray-600">Total Recipients</p>
            <p className="text-[20px] font-bold text-gray-900 mt-1">
              {statsLoading ? (
                <span className="text-gray-400">Loading...</span>
              ) : (
                (stats?.totalBroadcastRecipients || 0).toLocaleString()
              )}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('send')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'send'
                  ? 'border-passpro-orange-500 text-passpro-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Send Notification
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'history'
                  ? 'border-passpro-orange-500 text-passpro-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Broadcast History
            </button>
            <button
              onClick={() => setActiveTab('all')}
              className={`py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'all'
                  ? 'border-passpro-orange-500 text-passpro-orange-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              All Notifications
            </button>
          </nav>
        </div>

        {/* Send Notification Tab */}
        {activeTab === 'send' && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Send Broadcast Notification</h2>
              <button
                onClick={() => setIsBroadcastModalOpen(true)}
                className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
              >
                Compose Notification
              </button>
            </div>
            <div className="text-gray-600">
              <p className="mb-4">Send push notifications to users based on different segments:</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li><strong>All Users:</strong> Broadcast to every user in the platform</li>
                <li><strong>Organizers:</strong> Send only to users with organizer role</li>
                <li><strong>Event Attendees:</strong> Target users who bought tickets for a specific event</li>
                <li><strong>All Event Attendees:</strong> Send to all users who have purchased tickets for any event</li>
              </ul>
            </div>
          </div>
        )}

        {/* Broadcast History Tab */}
        {activeTab === 'history' && (
          <div>
            {/* Filters */}
            <div className="mb-6 space-y-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search broadcasts..."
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
              <div className="flex flex-wrap gap-3">
                <select
                  value={broadcastTypeFilter}
                  onChange={(e) => setBroadcastTypeFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                >
                  <option value="all">All Types</option>
                  <option value="all_users">All Users</option>
                  <option value="organizers">Organizers</option>
                  <option value="event_attendees">Event Attendees</option>
                  <option value="all_event_attendees">All Event Attendees</option>
                  <option value="custom">Custom</option>
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="sending">Sending</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>
            </div>

            {/* Broadcasts Table */}
            {broadcastsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading broadcasts...</p>
              </div>
            ) : filteredBroadcasts.length > 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Title
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Recipients
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Sent By
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredBroadcasts.map((broadcast) => (
                        <tr key={broadcast.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">{broadcast.title}</div>
                            <div className="text-sm text-gray-500 line-clamp-2">{broadcast.message.substring(0, 60)}...</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                              {getBroadcastTypeLabel(broadcast.broadcast_type)}
                            </span>
                            {broadcast.event_title && (
                              <div className="text-xs text-gray-500 mt-1">{broadcast.event_title}</div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadgeColor(broadcast.status)}`}>
                              {broadcast.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            <div>Total: {broadcast.total_recipients}</div>
                            {broadcast.status === 'completed' && (
                              <div className="text-xs text-gray-500">
                                Success: {broadcast.success_count} | Failed: {broadcast.failure_count}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            <div>{broadcast.admin_name || broadcast.admin_email}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {broadcast.sent_at ? formatDate(broadcast.sent_at) : formatDate(broadcast.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <p className="text-gray-600">No broadcasts found</p>
              </div>
            )}
          </div>
        )}

        {/* All Notifications Tab */}
        {activeTab === 'all' && (
          <div>
            {/* Search */}
            <div className="mb-6">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search notifications..."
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

            {/* Notifications List */}
            {notificationsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading notifications...</p>
              </div>
            ) : filteredNotifications.length > 0 ? (
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          User
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Title
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Message
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {paginatedNotifications.map((notification) => (
                        <tr key={notification.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">
                              {notification.user_name || notification.user_email}
                            </div>
                            <div className="text-xs text-gray-500">{notification.user_role}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm font-medium text-gray-900">{notification.title}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-500 line-clamp-2">{notification.message.substring(0, 80)}...</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-gray-100 text-gray-800">
                              {notification.type}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`px-2 py-1 text-xs font-medium rounded-full ${
                                notification.read ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                              }`}
                            >
                              {notification.read ? 'Read' : 'Unread'}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(notification.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                <p className="text-gray-600">No notifications found</p>
              </div>
            )}

            {/* Pagination Controls */}
            {filteredNotifications.length > 0 && (
              <div className="mt-6 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing{' '}
                  <span className="font-medium">
                    {filteredNotifications.length === 0
                      ? 0
                      : startNotificationIndex + 1}
                  </span>{' '}
                  to{' '}
                  <span className="font-medium">
                    {Math.min(endNotificationIndex, filteredNotifications.length)}
                  </span>{' '}
                  of <span className="font-medium">{filteredNotifications.length}</span> notifications
                </div>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setCurrentNotificationPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentNotificationPage === 1}
                    className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <div className="flex items-center space-x-1">
                    {Array.from({ length: totalNotificationPages }, (_, i) => i + 1)
                      .filter((page) => {
                        // Always show first and last page
                        if (page === 1 || page === totalNotificationPages) return true;
                        // Show pages around current page
                        if (Math.abs(page - currentNotificationPage) <= 1) return true;
                        // Show ellipsis indicators
                        return false;
                      })
                      .map((page, idx, array) => {
                        const prevPage = array[idx - 1];
                        const showEllipsisBefore = prevPage && page - prevPage > 1;

                        return (
                          <React.Fragment key={page}>
                            {showEllipsisBefore && (
                              <span className="px-3 py-2 text-sm text-gray-500">...</span>
                            )}
                            <button
                              onClick={() => setCurrentNotificationPage(page)}
                              className={`px-3 py-2 text-sm font-medium rounded-lg ${
                                currentNotificationPage === page
                                  ? 'bg-passpro-orange-500 text-white'
                                  : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                              }`}
                            >
                              {page}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>
                  <button
                    onClick={() =>
                      setCurrentNotificationPage((prev) => Math.min(totalNotificationPages, prev + 1))
                    }
                    disabled={currentNotificationPage === totalNotificationPages}
                    className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Broadcast Modal */}
        {isBroadcastModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Compose Broadcast Notification</h2>
                  <button
                    onClick={() => {
                      setIsBroadcastModalOpen(false);
                      resetBroadcast();
                      setSelectedEvents([]);
                      setEventSearchTerm('');
                      setIsEventDropdownOpen(false);
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              <form onSubmit={handleSubmitBroadcast(handleBroadcast)} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Broadcast To *</label>
                  <select
                    {...registerBroadcast('broadcast_type')}
                    onChange={(e) => {
                      registerBroadcast('broadcast_type').onChange(e);
                      // Reset event selection when changing broadcast type
                      if (e.target.value !== 'event_attendees') {
                        setSelectedEvents([]);
                        setEventSearchTerm('');
                        setIsEventDropdownOpen(false);
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  >
                    <option value="all_users">All Users</option>
                    <option value="organizers">Organizers Only</option>
                    <option value="event_attendees">Event Attendees (Specific Event)</option>
                    <option value="all_event_attendees">All Event Attendees</option>
                  </select>
                  {errorsBroadcast.broadcast_type && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsBroadcast.broadcast_type.message)}</p>
                  )}
                </div>

                {watchedBroadcastType === 'event_attendees' && (
                  <div className="relative event-dropdown-container">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Select Events *</label>
                    
                    {/* Selected Events Chips */}
                    {selectedEvents.length > 0 && (
                      <div className="mb-2 flex flex-wrap gap-2">
                        {selectedEvents.map((event) => (
                          <span
                            key={event.id}
                            className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-passpro-orange-100 text-passpro-orange-800"
                          >
                            {event.title}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedEvents(selectedEvents.filter((e) => e.id !== event.id));
                              }}
                              className="ml-2 text-passpro-orange-600 hover:text-passpro-orange-800"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <input
                        type="text"
                        value={eventSearchTerm}
                        onChange={(e) => {
                          setEventSearchTerm(e.target.value);
                          setIsEventDropdownOpen(true);
                        }}
                        onFocus={() => setIsEventDropdownOpen(true)}
                        className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        placeholder="Search events by name..."
                      />
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      {eventSearchTerm && (
                        <button
                          type="button"
                          onClick={() => {
                            setEventSearchTerm('');
                            setIsEventDropdownOpen(false);
                          }}
                          className="absolute right-10 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      )}
                      {isEventDropdownOpen && (
                        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                          {eventsLoading ? (
                            <div className="p-4 text-center text-gray-500">
                              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-passpro-orange-500 mx-auto mb-2"></div>
                              Loading events...
                            </div>
                          ) : filteredEvents.length > 0 ? (
                            filteredEvents.map((event: any) => (
                                <button
                                  key={event.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedEvents([...selectedEvents, { id: event.id, title: event.title }]);
                                    setEventSearchTerm('');
                                    setIsEventDropdownOpen(false);
                                  }}
                                  className="w-full text-left px-4 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none border-b border-gray-200 last:border-b-0"
                                >
                                  <div className="font-medium text-gray-900">{event.title}</div>
                                  {event.location_city && (
                                    <div className="text-sm text-gray-500">{event.location_city}</div>
                                  )}
                                </button>
                              ))
                          ) : (
                            <div className="p-4 text-center text-gray-500">No events found</div>
                          )}
                        </div>
                      )}
                    </div>
                    
                    <input
                      type="hidden"
                      {...registerBroadcast('event_id', { 
                        required: watchedBroadcastType === 'event_attendees' && selectedEvents.length === 0 ? 'At least one event selection is required' : false 
                      })}
                      value={selectedEvents.map((e) => e.id).join(',')}
                    />
                    
                    {selectedEvents.length > 0 && (
                      <p className="text-xs text-green-600 mt-1">
                        {selectedEvents.length} event{selectedEvents.length > 1 ? 's' : ''} selected
                      </p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      Search and select one or more events to send notifications to users who purchased tickets for those events
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
                  <input
                    type="text"
                    {...registerBroadcast('title')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="Notification title"
                  />
                  {errorsBroadcast.title && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsBroadcast.title.message)}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
                  <textarea
                    {...registerBroadcast('message')}
                    rows={6}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="Notification message"
                  />
                  {errorsBroadcast.message && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsBroadcast.message.message)}</p>
                  )}
                </div>

                <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsBroadcastModalOpen(false);
                      resetBroadcast();
                      setSelectedEvents([]);
                      setEventSearchTerm('');
                      setIsEventDropdownOpen(false);
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      broadcastToAllMutation.isLoading ||
                      broadcastToOrganizersMutation.isLoading ||
                      broadcastToEventAttendeesMutation.isLoading ||
                      broadcastToAllEventAttendeesMutation.isLoading
                    }
                    className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {broadcastToAllMutation.isLoading ||
                    broadcastToOrganizersMutation.isLoading ||
                    broadcastToEventAttendeesMutation.isLoading ||
                    broadcastToAllEventAttendeesMutation.isLoading
                      ? 'Sending...'
                      : 'Send Broadcast'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

