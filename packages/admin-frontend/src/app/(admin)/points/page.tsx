'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import Image from 'next/image';
import Dropdown from '@/components/Dropdown';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

interface PointsTransaction {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_avatar?: string;
  user_current_balance?: number;
  points: number;
  transaction_type: 'earned' | 'spent' | 'expired' | 'refunded';
  source_type: string;
  source_id?: string;
  description?: string;
  expires_at?: string;
  created_at: string;
}

interface PointsStats {
  totalPoints: number;
  usersWithPoints: number;
  pointsByType: Array<{ transaction_type: string; count: number; total_earned: number; total_spent: number }>;
  pointsBySource: Array<{ source_type: string; count: number; total_earned: number }>;
  recentTransactions: Array<{ date: string; count: number; earned: number; spent: number }>;
  expiringPoints: { transactions_count: number; total_points: number };
  topUsers: Array<{
    user_id: string;
    user_name: string;
    user_email: string;
    balance: number;
    lifetime_points: number;
  }>;
}

const adjustPointsSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  points: z.number().min(1, 'Points must be greater than 0'),
  description: z.string().min(1, 'Description is required').max(500),
  expiresInMonths: z.number().min(0).max(60).optional(),
});

export default function PointsManagementPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'transactions' | 'stats' | 'adjust'>('transactions');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const transactionsPerPage = 20;

  // Modal states
  const [isAwardModalOpen, setIsAwardModalOpen] = useState(false);
  const [isDeductModalOpen, setIsDeductModalOpen] = useState(false);

  const queryClient = useQueryClient();

  // Form hooks
  const {
    register: registerAward,
    handleSubmit: handleSubmitAward,
    reset: resetAward,
    formState: { errors: errorsAward },
  } = useForm({
    resolver: zodResolver(adjustPointsSchema),
  });

  const {
    register: registerDeduct,
    handleSubmit: handleSubmitDeduct,
    reset: resetDeduct,
    formState: { errors: errorsDeduct },
  } = useForm({
    resolver: zodResolver(adjustPointsSchema),
  });

  // Fetch points stats
  const { data: stats, isLoading: statsLoading } = useQuery<PointsStats>(
    ['points-stats', startDate, endDate],
    async () => {
      const params: any = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/admin/points/stats', { params });
      return response.data.data;
    },
    {
      refetchInterval: 60000,
    }
  );

  // Fetch transactions
  const { data: transactionsData, isLoading: transactionsLoading, error: transactionsError } = useQuery<{
    data: PointsTransaction[];
    total: number;
  }>(
    ['points-transactions', typeFilter, sourceFilter, searchTerm, startDate, endDate, currentPage],
    async () => {
      const params: any = {
        limit: transactionsPerPage,
        offset: (currentPage - 1) * transactionsPerPage,
      };
      if (typeFilter !== 'all') params.transactionType = typeFilter;
      if (sourceFilter !== 'all') params.sourceType = sourceFilter;
      if (searchTerm) params.search = searchTerm;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const response = await api.get('/admin/points/transactions', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    },
    {
      enabled: activeTab === 'transactions',
    }
  );

  const transactions = transactionsData?.data || [];
  const totalTransactions = transactionsData?.total || 0;
  const totalPages = Math.ceil(totalTransactions / transactionsPerPage);

  // Mutations
  const awardMutation = useMutation(
    async (data: { userId: string; points: number; description: string; expiresInMonths?: number }) => {
      const response = await api.post('/admin/points/award', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('points-stats');
        queryClient.invalidateQueries('points-transactions');
        setIsAwardModalOpen(false);
        resetAward();
        alert('Points awarded successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to award points');
      },
    }
  );

  const deductMutation = useMutation(
    async (data: { userId: string; points: number; description: string }) => {
      const response = await api.post('/admin/points/deduct', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('points-stats');
        queryClient.invalidateQueries('points-transactions');
        setIsDeductModalOpen(false);
        resetDeduct();
        alert('Points deducted successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to deduct points');
      },
    }
  );

  const handleAward = (data: any) => {
    awardMutation.mutate({
      userId: data.userId,
      points: data.points,
      description: data.description,
      expiresInMonths: data.expiresInMonths || undefined,
    });
  };

  const handleDeduct = (data: any) => {
    deductMutation.mutate({
      userId: data.userId,
      points: data.points,
      description: data.description,
    });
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

  const getTransactionTypeColor = (type: string) => {
    switch (type) {
      case 'earned':
        return 'bg-green-100 text-green-800';
      case 'spent':
        return 'bg-red-100 text-red-800';
      case 'expired':
        return 'bg-gray-100 text-gray-800';
      case 'refunded':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSourceTypeLabel = (type: string) => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const statsData = stats || {
    totalPoints: 0,
    usersWithPoints: 0,
    pointsByType: [],
    pointsBySource: [],
    recentTransactions: [],
    expiringPoints: { transactions_count: 0, total_points: 0 },
    topUsers: [],
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Points Management</h1>
        <p className="text-sm text-gray-600 mt-1">View and manage all PassPoints transactions</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Points</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {statsData.totalPoints.toLocaleString()}
              </p>
            </div>
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Users with Points</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{statsData.usersWithPoints}</p>
            </div>
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Expiring Soon</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {statsData.expiringPoints.total_points?.toLocaleString() || 0}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {statsData.expiringPoints.transactions_count || 0} transactions
              </p>
            </div>
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Transactions</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{totalTransactions}</p>
            </div>
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('transactions')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'transactions'
                ? 'border-passpro-orange-500 text-passpro-orange-500'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Transactions ({totalTransactions})
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'stats'
                ? 'border-passpro-orange-500 text-passpro-orange-500'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Statistics
          </button>
          <button
            onClick={() => setActiveTab('adjust')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'adjust'
                ? 'border-passpro-orange-500 text-passpro-orange-500'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Adjust Points
          </button>
        </nav>
      </div>

      {/* Content */}
      {activeTab === 'transactions' && (
        <>
          {/* Filters */}
          <div className="mb-6 space-y-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by user name, email, description, or source type..."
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
              <Dropdown
                label="Transaction Type"
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'earned', label: 'Earned' },
                  { value: 'spent', label: 'Spent' },
                  { value: 'expired', label: 'Expired' },
                  { value: 'refunded', label: 'Refunded' },
                ]}
              />
              <Dropdown
                label="Source Type"
                value={sourceFilter}
                onChange={setSourceFilter}
                options={[
                  { value: 'all', label: 'All Sources' },
                  { value: 'ticket_purchase', label: 'Ticket Purchase' },
                  { value: 'event_attendance', label: 'Event Attendance' },
                  { value: 'referral', label: 'Referral' },
                  { value: 'admin_adjustment', label: 'Admin Adjustment' },
                  { value: 'redemption', label: 'Redemption' },
                ]}
              />
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">Start Date:</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">End Date:</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          {transactionsLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading transactions...</p>
              </div>
            </div>
          ) : transactionsError ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Failed to load transactions. Please try again.</p>
            </div>
          ) : transactions.length > 0 ? (
            <>
              <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          User
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Points
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Source
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Description
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Expires
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {transactions.map((transaction) => (
                        <tr key={transaction.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              {transaction.user_avatar ? (
                                <Image
                                  src={transaction.user_avatar}
                                  alt={transaction.user_name || 'User'}
                                  width={40}
                                  height={40}
                                  className="h-10 w-10 rounded-full object-cover"
                                  unoptimized
                                />
                              ) : (
                                <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                                  <span className="text-gray-500 font-medium">
                                    {transaction.user_name?.charAt(0).toUpperCase() || 'U'}
                                  </span>
                                </div>
                              )}
                              <div className="ml-4">
                                <div className="text-sm font-medium text-gray-900">
                                  {transaction.user_name || 'Unknown'}
                                </div>
                                <div className="text-sm text-gray-500">{transaction.user_email}</div>
                                {transaction.user_current_balance !== undefined && (
                                  <div className="text-xs text-gray-400">
                                    Balance: {transaction.user_current_balance.toLocaleString()}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className={`text-sm font-semibold ${
                              transaction.points > 0 ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {transaction.points > 0 ? '+' : ''}{transaction.points.toLocaleString()}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getTransactionTypeColor(transaction.transaction_type)}`}>
                              {transaction.transaction_type}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-900">
                              {getSourceTypeLabel(transaction.source_type)}
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-900 max-w-xs truncate">
                              {transaction.description || '-'}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {transaction.expires_at ? (
                              <div className="text-sm text-gray-900">
                                {formatDate(transaction.expires_at)}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-400">Never</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {formatDate(transaction.created_at)}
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
                    Showing {(currentPage - 1) * transactionsPerPage + 1} to {Math.min(currentPage * transactionsPerPage, totalTransactions)} of {totalTransactions} transactions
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
              <p className="text-gray-600">
                {searchTerm || typeFilter !== 'all' || sourceFilter !== 'all' || startDate || endDate
                  ? 'Try adjusting your search or filters'
                  : 'No points transactions have been recorded yet'}
              </p>
            </div>
          )}
        </>
      )}

      {activeTab === 'stats' && (
        <div className="space-y-6">
          {statsLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading statistics...</p>
              </div>
            </div>
          ) : (
            <>
              {/* Points by Type */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Points by Transaction Type</h2>
                <div className="space-y-3">
                  {statsData.pointsByType.map((item) => (
                    <div key={item.transaction_type} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="text-sm font-medium text-gray-900 capitalize">{item.transaction_type}</p>
                        <p className="text-xs text-gray-500">{item.count} transactions</p>
                      </div>
                      <div className="text-right">
                        {item.total_earned > 0 && (
                          <p className="text-sm font-semibold text-green-600">
                            +{item.total_earned.toLocaleString()} earned
                          </p>
                        )}
                        {item.total_spent > 0 && (
                          <p className="text-sm font-semibold text-red-600">
                            -{item.total_spent.toLocaleString()} spent
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top Users */}
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Top Users by Points</h2>
                <div className="space-y-3">
                  {statsData.topUsers.map((user, index) => (
                    <div key={user.user_id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center">
                        <span className="text-lg font-bold text-passpro-orange-500 mr-3">#{index + 1}</span>
                        <div>
                          <p className="text-sm font-medium text-gray-900">{user.user_name}</p>
                          <p className="text-xs text-gray-500">{user.user_email}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">
                          {user.balance.toLocaleString()} points
                        </p>
                        <p className="text-xs text-gray-500">
                          {user.lifetime_points.toLocaleString()} lifetime
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'adjust' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Award Points */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Award Points</h2>
            <form onSubmit={handleSubmitAward(handleAward)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User ID *</label>
                <input
                  type="text"
                  {...registerAward('userId')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Enter user ID"
                />
                {errorsAward.userId && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAward.userId.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Points *</label>
                <input
                  type="number"
                  {...registerAward('points', { valueAsNumber: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Enter points amount"
                />
                {errorsAward.points && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAward.points.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  {...registerAward('description')}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Reason for awarding points..."
                />
                {errorsAward.description && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAward.description.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Expires In (Months, Optional)</label>
                <input
                  type="number"
                  {...registerAward('expiresInMonths', { valueAsNumber: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Leave empty for no expiration"
                />
              </div>

              <button
                type="submit"
                disabled={awardMutation.isLoading}
                className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {awardMutation.isLoading ? 'Awarding...' : 'Award Points'}
              </button>
            </form>
          </div>

          {/* Deduct Points */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Deduct Points</h2>
            <form onSubmit={handleSubmitDeduct(handleDeduct)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">User ID *</label>
                <input
                  type="text"
                  {...registerDeduct('userId')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Enter user ID"
                />
                {errorsDeduct.userId && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeduct.userId.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Points *</label>
                <input
                  type="number"
                  {...registerDeduct('points', { valueAsNumber: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Enter points amount"
                />
                {errorsDeduct.points && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeduct.points.message)}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  {...registerDeduct('description')}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Reason for deducting points..."
                />
                {errorsDeduct.description && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeduct.description.message)}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={deductMutation.isLoading}
                className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {deductMutation.isLoading ? 'Deducting...' : 'Deduct Points'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


