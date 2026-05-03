'use client';

import { useState } from 'react';
import { useQuery } from 'react-query';
import api from '@/lib/api';
import Dropdown from '@/components/Dropdown';

interface Transaction {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  type: 'airtime' | 'data';
  phone_number: string;
  amount: number;
  network: 'MTN' | 'AIRTEL' | 'GLO' | 'ETISALAT';
  data_plan?: string | null;
  transaction_id?: string | null;
  status: 'pending' | 'success' | 'failed' | 'processing';
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export default function AirtimeDataPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'airtime' | 'data'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'success' | 'failed' | 'processing'>('all');
  const [networkFilter, setNetworkFilter] = useState<'all' | 'MTN' | 'AIRTEL' | 'GLO' | 'ETISALAT'>('all');

  // Fetch transactions
  const { data: transactionsData, isLoading, error, refetch } = useQuery<{ data: { transactions: Transaction[]; total: number } }>(
    ['airtime-data-transactions', typeFilter, statusFilter, networkFilter],
    async () => {
      const params: any = { limit: 100 };
      if (typeFilter !== 'all') {
        params.type = typeFilter;
      }
      const response = await api.get('/airtime-data/transactions', { params });
      return response.data;
    }
  );

  const transactions = transactionsData?.data?.transactions || [];
  const totalTransactions = transactionsData?.data?.total || 0;

  // Filter transactions
  const filteredTransactions = transactions.filter((transaction) => {
    const matchesSearch =
      !searchTerm ||
      transaction.phone_number.includes(searchTerm) ||
      transaction.user_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.user_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.transaction_id?.includes(searchTerm);

    const matchesStatus = statusFilter === 'all' || transaction.status === statusFilter;
    const matchesNetwork = networkFilter === 'all' || transaction.network === networkFilter;

    return matchesSearch && matchesStatus && matchesNetwork;
  });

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

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'success':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'processing':
        return 'bg-yellow-100 text-yellow-800';
      case 'pending':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getNetworkColor = (network: string) => {
    switch (network) {
      case 'MTN':
        return 'bg-yellow-100 text-yellow-800';
      case 'AIRTEL':
        return 'bg-red-100 text-red-800';
      case 'GLO':
        return 'bg-green-100 text-green-800';
      case 'ETISALAT':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  // Calculate stats
  const stats = {
    total: transactions.length,
    airtime: transactions.filter((t) => t.type === 'airtime').length,
    data: transactions.filter((t) => t.type === 'data').length,
    success: transactions.filter((t) => t.status === 'success').length,
    failed: transactions.filter((t) => t.status === 'failed').length,
    pending: transactions.filter((t) => t.status === 'pending' || t.status === 'processing').length,
    totalAmount: transactions.filter((t) => t.status === 'success').reduce((sum, t) => sum + parseFloat(t.amount.toString()), 0),
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transactions...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
        <div>
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Airtime & Data Transactions</h1>
            <p className="text-sm text-gray-600 mt-1">View and manage all airtime recharge and data purchase transactions</p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Transactions</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.total}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Airtime</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.airtime}</p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Data Purchases</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.data}</p>
                </div>
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{formatCurrency(stats.totalAmount)}</p>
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
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* Search */}
              <div className="md:col-span-2">
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search by phone, user, or transaction ID..."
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

              <Dropdown
                value={typeFilter}
                onChange={(value) => setTypeFilter(value as any)}
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'airtime', label: 'Airtime' },
                  { value: 'data', label: 'Data' },
                ]}
                fullWidth
              />

              <Dropdown
                value={statusFilter}
                onChange={(value) => setStatusFilter(value as any)}
                options={[
                  { value: 'all', label: 'All Status' },
                  { value: 'success', label: 'Success' },
                  { value: 'failed', label: 'Failed' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'processing', label: 'Processing' },
                ]}
                fullWidth
              />
            </div>

            {/* Network Filter */}
            <div className="mt-4">
              <div className="flex items-center space-x-2 flex-wrap">
                <span className="text-sm font-medium text-gray-700">Network:</span>
                <button
                  onClick={() => setNetworkFilter('all')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    networkFilter === 'all'
                      ? 'bg-passpro-orange-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setNetworkFilter('MTN')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    networkFilter === 'MTN'
                      ? 'bg-yellow-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  MTN
                </button>
                <button
                  onClick={() => setNetworkFilter('AIRTEL')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    networkFilter === 'AIRTEL'
                      ? 'bg-red-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Airtel
                </button>
                <button
                  onClick={() => setNetworkFilter('GLO')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    networkFilter === 'GLO'
                      ? 'bg-green-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Glo
                </button>
                <button
                  onClick={() => setNetworkFilter('ETISALAT')}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    networkFilter === 'ETISALAT'
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  9mobile
                </button>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Failed to load transactions. Please try again.</p>
            </div>
          ) : filteredTransactions.length > 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Date</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">User</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Type</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Network</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Phone</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Amount</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Status</th>
                      <th className="text-left py-3 px-6 text-sm font-semibold text-gray-900">Transaction ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredTransactions.map((transaction) => (
                      <tr key={transaction.id} className="hover:bg-gray-50">
                        <td className="py-4 px-6 text-sm text-gray-900">{formatDate(transaction.created_at)}</td>
                        <td className="py-4 px-6 text-sm text-gray-900">
                          <div>
                            <p className="font-medium">{transaction.user_name || 'N/A'}</p>
                            <p className="text-gray-500 text-xs">{transaction.user_email || ''}</p>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-sm">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              transaction.type === 'airtime'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}
                          >
                            {transaction.type === 'airtime' ? 'Airtime' : 'Data'}
                            {transaction.data_plan && ` (${transaction.data_plan})`}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getNetworkColor(transaction.network)}`}>
                            {transaction.network === 'ETISALAT' ? '9mobile' : transaction.network}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-900">{transaction.phone_number}</td>
                        <td className="py-4 px-6 text-sm font-medium text-gray-900">{formatCurrency(transaction.amount)}</td>
                        <td className="py-4 px-6 text-sm">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(transaction.status)}`}>
                            {transaction.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500 font-mono text-xs">
                          {transaction.transaction_id || 'N/A'}
                        </td>
                      </tr>
                    ))}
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
              <p className="text-gray-600">
                {searchTerm || typeFilter !== 'all' || statusFilter !== 'all' || networkFilter !== 'all'
                  ? 'Try adjusting your filters'
                  : 'No transactions have been made yet'}
              </p>
            </div>
          )}
        </div>
    </div>
  );
}


