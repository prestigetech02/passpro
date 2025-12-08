'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import Image from 'next/image';
import Dropdown from '@/components/Dropdown';

interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_email?: string;
  user_avatar?: string;
  assigned_to_name?: string;
  assigned_to_email?: string;
  replies?: SupportTicketReply[];
}

interface SupportTicketReply {
  id: string;
  ticket_id: string;
  user_id: string;
  message: string;
  is_admin_reply: boolean;
  created_at: string;
  user_name?: string;
  user_email?: string;
  user_avatar?: string;
  user_role?: string;
}

export default function SupportTicketDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const ticketId = params.id as string;
  const [replyMessage, setReplyMessage] = useState('');
  const [status, setStatus] = useState<string>('');
  const [priority, setPriority] = useState<string>('');

  // Fetch ticket details
  const { data: ticket, isLoading, error, refetch } = useQuery<SupportTicket>(
    ['support-ticket', ticketId],
    async () => {
      const response = await api.get(`/support-tickets/${ticketId}`);
      return response.data.data;
    },
    {
      enabled: !!ticketId,
      onSuccess: (data) => {
        setStatus(data.status);
        setPriority(data.priority);
      },
    }
  );

  // Update ticket mutation
  const updateMutation = useMutation(
    async (data: { status?: string; priority?: string; assigned_to?: string | null }) => {
      const response = await api.put(`/support-tickets/${ticketId}`, data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['support-ticket', ticketId]);
        queryClient.invalidateQueries('support-tickets');
      },
    }
  );

  // Add reply mutation
  const replyMutation = useMutation(
    async (message: string) => {
      const response = await api.post(`/support-tickets/${ticketId}/replies`, { message });
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['support-ticket', ticketId]);
        setReplyMessage('');
      },
    }
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    const year = date.getFullYear();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    return `${month}. ${day}, ${year} at ${displayHours}:${minutes.toString().padStart(2, '0')} ${ampm}`;
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-blue-100 text-blue-800';
      case 'in_progress':
        return 'bg-yellow-100 text-yellow-800';
      case 'resolved':
        return 'bg-green-100 text-green-800';
      case 'closed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityBadgeColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    updateMutation.mutate({ status: newStatus });
  };

  const handlePriorityChange = (newPriority: string) => {
    setPriority(newPriority);
    updateMutation.mutate({ priority: newPriority });
  };

  const handleReply = () => {
    if (!replyMessage.trim()) return;
    replyMutation.mutate(replyMessage);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading ticket details...</p>
        </div>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-red-900 mb-2">Ticket Not Found</h2>
        <p className="text-red-600 mb-4">The ticket you're looking for doesn't exist or has been removed.</p>
        <button
          onClick={() => router.push('/support-tickets')}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
        >
          Back to Tickets
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Back Button */}
      <button
        onClick={() => router.push('/support-tickets')}
        className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        <span>Back to Support Tickets</span>
      </button>

      {/* Ticket Header */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{ticket.subject}</h1>
            <div className="flex items-center space-x-3">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeColor(ticket.status)}`}>
                {ticket.status.replace('_', ' ')}
              </span>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${getPriorityBadgeColor(ticket.priority)}`}>
                {ticket.priority}
              </span>
            </div>
          </div>
        </div>

        {/* User Info */}
        <div className="flex items-center space-x-4 mb-4 pb-4 border-b border-gray-200">
          {ticket.user_avatar ? (
            <Image
              src={ticket.user_avatar}
              alt={ticket.user_name || 'User'}
              width={48}
              height={48}
              className="rounded-full"
              unoptimized
            />
          ) : (
            <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center">
              <span className="text-lg text-gray-600">{ticket.user_name?.charAt(0).toUpperCase() || 'U'}</span>
            </div>
          )}
          <div>
            <p className="text-sm font-medium text-gray-900">{ticket.user_name || 'Unknown User'}</p>
            <p className="text-xs text-gray-500">{ticket.user_email}</p>
            <p className="text-xs text-gray-500 mt-1">Created {formatDate(ticket.created_at)}</p>
          </div>
        </div>

        {/* Ticket Message */}
        <div className="mb-4">
          <h3 className="text-sm font-medium text-gray-700 mb-2">Message</h3>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-900 whitespace-pre-wrap">{ticket.message}</p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Dropdown
            label="Status"
            value={status}
            onChange={handleStatusChange}
            options={[
              { value: 'open', label: 'Open' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'closed', label: 'Closed' },
            ]}
            fullWidth
            size="lg"
          />
          <Dropdown
            label="Priority"
            value={priority}
            onChange={handlePriorityChange}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'urgent', label: 'Urgent' },
            ]}
            fullWidth
            size="lg"
          />
        </div>
      </div>

      {/* Replies Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Replies ({ticket.replies?.length || 0})
        </h2>

        {ticket.replies && ticket.replies.length > 0 ? (
          <div className="space-y-4">
            {ticket.replies.map((reply) => (
              <div
                key={reply.id}
                className={`p-4 rounded-lg ${
                  reply.is_admin_reply ? 'bg-passpro-orange-50 border border-passpro-orange-200' : 'bg-gray-50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  {reply.user_avatar ? (
                    <Image
                      src={reply.user_avatar}
                      alt={reply.user_name || 'User'}
                      width={32}
                      height={32}
                      className="rounded-full"
                      unoptimized
                    />
                  ) : (
                    <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                      <span className="text-xs text-gray-600">
                        {reply.user_name?.charAt(0).toUpperCase() || 'U'}
                      </span>
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <p className="text-sm font-medium text-gray-900">{reply.user_name || 'Unknown'}</p>
                      {reply.is_admin_reply && (
                        <span className="px-2 py-0.5 rounded text-xs font-medium bg-passpro-orange-100 text-passpro-orange-800">
                          Admin
                        </span>
                      )}
                      <span className="text-xs text-gray-500">{formatDate(reply.created_at)}</span>
                    </div>
                    <p className="text-sm text-gray-900 whitespace-pre-wrap">{reply.message}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-500 text-center py-4">No replies yet</p>
        )}
      </div>

      {/* Add Reply Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Add Reply</h3>
        <div className="space-y-4">
          <textarea
            value={replyMessage}
            onChange={(e) => setReplyMessage(e.target.value)}
            placeholder="Type your reply here..."
            rows={6}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none resize-none"
          />
          <div className="flex items-center justify-end space-x-3">
            <button
              onClick={() => setReplyMessage('')}
              className="px-4 py-2 text-sm text-gray-700 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              Clear
            </button>
            <button
              onClick={handleReply}
              disabled={!replyMessage.trim() || replyMutation.isLoading}
              className="px-4 py-2 text-sm bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {replyMutation.isLoading ? 'Sending...' : 'Send Reply'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

