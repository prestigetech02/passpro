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

interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  currency: string;
  status: 'active' | 'suspended' | 'closed';
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_email?: string;
  user_role?: string;
  user_avatar?: string;
}

interface WalletTransaction {
  id: string;
  wallet_id: string;
  user_id: string;
  type: 'credit' | 'debit';
  amount: number;
  balance_before: number;
  balance_after: number;
  transaction_type: string;
  reference_id?: string;
  description?: string;
  status: 'pending' | 'completed' | 'failed' | 'cancelled';
  payment_reference?: string;
  metadata?: any;
  created_at: string;
  user_name?: string;
  user_email?: string;
  user_avatar?: string;
}

interface WalletStats {
  totalWallets: number;
  activeWallets: number;
  totalBalance: number;
  totalTransactions: number;
  totalCredits: number;
  totalDebits: number;
}

export default function WalletManagementPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'wallets' | 'transactions'>('wallets');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [transactionTypeFilter, setTransactionTypeFilter] = useState<string>('all');
  const [transactionStatusFilter, setTransactionStatusFilter] = useState<string>('all');
  
  // Modal states
  const [isAddFundsModalOpen, setIsAddFundsModalOpen] = useState(false);
  const [isDeductFundsModalOpen, setIsDeductFundsModalOpen] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<WalletTransaction | null>(null);
  
  const queryClient = useQueryClient();

  // Form schemas
  const adjustFundsSchema = z.object({
    amount: z.number().min(0.01, 'Amount must be greater than 0'),
    description: z.string().min(1, 'Description is required').max(500),
    reference: z.string().optional(),
  });

  const refundSchema = z.object({
    amount: z.number().min(0.01, 'Amount must be greater than 0').optional().or(z.literal('')),
    description: z.string().min(1, 'Description is required').max(500),
  });

  // Fetch wallet stats
  const { data: statsData, isLoading: statsLoading } = useQuery<WalletStats>(
    'wallet-stats',
    async () => {
      const response = await api.get('/wallet/admin/stats');
      return response.data.data;
    },
    {
      refetchInterval: 60000, // Refetch every minute
    }
  );

  // Fetch wallets
  const { data: walletsData, isLoading: walletsLoading, error: walletsError } = useQuery<{
    data: Wallet[];
    total: number;
  }>(
    ['wallets', statusFilter, searchTerm],
    async () => {
      const params: any = {};
      if (statusFilter !== 'all') params.status = statusFilter;
      if (searchTerm) params.search = searchTerm;
      
      const response = await api.get('/wallet/admin/all', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    },
    {
      enabled: activeTab === 'wallets',
    }
  );

  // Fetch wallet transactions
  const { data: transactionsData, isLoading: transactionsLoading, error: transactionsError } = useQuery<{
    data: WalletTransaction[];
    total: number;
  }>(
    ['wallet-transactions', typeFilter, transactionTypeFilter, transactionStatusFilter, searchTerm],
    async () => {
      const params: any = {};
      if (typeFilter !== 'all') params.type = typeFilter;
      if (transactionTypeFilter !== 'all') params.transactionType = transactionTypeFilter;
      if (transactionStatusFilter !== 'all') params.status = transactionStatusFilter;
      if (searchTerm) params.search = searchTerm;
      
      const response = await api.get('/wallet/admin/transactions', { params });
      return {
        data: response.data.data || [],
        total: response.data.total || 0,
      };
    },
    {
      enabled: activeTab === 'transactions',
    }
  );

  const stats = statsData || {
    totalWallets: 0,
    activeWallets: 0,
    totalBalance: 0,
    totalTransactions: 0,
    totalCredits: 0,
    totalDebits: 0,
  };

  const wallets = walletsData?.data || [];
  const transactions = transactionsData?.data || [];

  // Form hooks
  const {
    register: registerAddFunds,
    handleSubmit: handleSubmitAddFunds,
    reset: resetAddFunds,
    formState: { errors: errorsAddFunds },
  } = useForm({
    resolver: zodResolver(adjustFundsSchema),
  });

  const {
    register: registerDeductFunds,
    handleSubmit: handleSubmitDeductFunds,
    reset: resetDeductFunds,
    formState: { errors: errorsDeductFunds },
  } = useForm({
    resolver: zodResolver(adjustFundsSchema),
  });

  const {
    register: registerRefund,
    handleSubmit: handleSubmitRefund,
    reset: resetRefund,
    formState: { errors: errorsRefund },
  } = useForm({
    resolver: zodResolver(refundSchema),
  });

  // Mutations
  const addFundsMutation = useMutation(
    async (data: { userId: string; amount: number; description: string; reference?: string }) => {
      const response = await api.post('/wallet/admin/adjust/add', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wallet-stats');
        queryClient.invalidateQueries(['wallets']);
        queryClient.invalidateQueries(['wallet-transactions']);
        setIsAddFundsModalOpen(false);
        resetAddFunds();
        setSelectedWallet(null);
        alert('Funds added successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to add funds');
      },
    }
  );

  const deductFundsMutation = useMutation(
    async (data: { userId: string; amount: number; description: string; reference?: string }) => {
      const response = await api.post('/wallet/admin/adjust/deduct', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wallet-stats');
        queryClient.invalidateQueries(['wallets']);
        queryClient.invalidateQueries(['wallet-transactions']);
        setIsDeductFundsModalOpen(false);
        resetDeductFunds();
        setSelectedWallet(null);
        alert('Funds deducted successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to deduct funds');
      },
    }
  );

  const refundMutation = useMutation(
    async (data: { transactionId: string; amount?: number; description: string }) => {
      const response = await api.post('/wallet/admin/refund', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('wallet-stats');
        queryClient.invalidateQueries(['wallets']);
        queryClient.invalidateQueries(['wallet-transactions']);
        setIsRefundModalOpen(false);
        resetRefund();
        setSelectedTransaction(null);
        alert('Refund processed successfully!');
      },
      onError: (error: any) => {
        alert(error.response?.data?.message || 'Failed to process refund');
      },
    }
  );

  // Handlers
  const handleAddFunds = (data: any) => {
    if (selectedWallet) {
      addFundsMutation.mutate({
        userId: selectedWallet.user_id,
        amount: data.amount,
        description: data.description,
        reference: data.reference,
      });
    }
  };

  const handleDeductFunds = (data: any) => {
    if (selectedWallet) {
      deductFundsMutation.mutate({
        userId: selectedWallet.user_id,
        amount: data.amount,
        description: data.description,
        reference: data.reference,
      });
    }
  };

  const handleRefund = (data: any) => {
    if (selectedTransaction) {
      refundMutation.mutate({
        transactionId: selectedTransaction.id,
        amount: data.amount || undefined, // Use original transaction amount if not provided
        description: data.description,
      });
    }
  };

  const openAddFundsModal = (wallet: Wallet) => {
    setSelectedWallet(wallet);
    setIsAddFundsModalOpen(true);
    resetAddFunds();
  };

  const openDeductFundsModal = (wallet: Wallet) => {
    setSelectedWallet(wallet);
    setIsDeductFundsModalOpen(true);
    resetDeductFunds();
  };

  const openRefundModal = (transaction: WalletTransaction) => {
    setSelectedTransaction(transaction);
    resetRefund({ amount: transaction.amount });
    setIsRefundModalOpen(true);
  };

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
      case 'active':
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'suspended':
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'closed':
      case 'failed':
      case 'cancelled':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getTransactionTypeLabel = (type: string) => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  if (statsLoading && activeTab === 'wallets') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading wallet data...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Wallet Management</h1>
        <p className="text-sm text-gray-600 mt-1">View and manage all user wallets and transactions</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        {/* Total Wallets */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Wallets</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.totalWallets}</p>
              <p className="text-xs text-gray-500 mt-1">{stats.activeWallets} active</p>
            </div>
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total Balance */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Balance</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{formatCurrency(stats.totalBalance)}</p>
            </div>
            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Total Transactions */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Transactions</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.totalTransactions}</p>
            </div>
            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
          </div>
        </div>

        {/* Net Flow */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Net Flow</p>
              <p className="text-[20px] font-bold text-gray-900 mt-1">
                {formatCurrency(stats.totalCredits - stats.totalDebits)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {formatCurrency(stats.totalCredits)} in / {formatCurrency(stats.totalDebits)} out
              </p>
            </div>
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('wallets')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'wallets'
                ? 'border-passpro-orange-500 text-passpro-orange-500'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Wallets ({stats.totalWallets})
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'transactions'
                ? 'border-passpro-orange-500 text-passpro-orange-500'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Transactions ({stats.totalTransactions})
          </button>
        </nav>
      </div>

      {/* Search and Filters */}
      <div className="mb-6 space-y-4">
        <div className="relative">
          <input
            type="text"
            placeholder={activeTab === 'wallets' ? 'Search wallets by user name or email...' : 'Search transactions by user, description, or reference...'}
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
          {activeTab === 'wallets' ? (
            <Dropdown
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'All Status' },
                { value: 'active', label: 'Active' },
                { value: 'suspended', label: 'Suspended' },
                { value: 'closed', label: 'Closed' },
              ]}
            />
          ) : (
            <>
              <Dropdown
                label="Type"
                value={typeFilter}
                onChange={setTypeFilter}
                options={[
                  { value: 'all', label: 'All Types' },
                  { value: 'credit', label: 'Credit' },
                  { value: 'debit', label: 'Debit' },
                ]}
              />
              <Dropdown
                label="Transaction Type"
                value={transactionTypeFilter}
                onChange={setTransactionTypeFilter}
                options={[
                  { value: 'all', label: 'All Transaction Types' },
                  { value: 'deposit', label: 'Deposit' },
                  { value: 'withdrawal', label: 'Withdrawal' },
                  { value: 'ticket_purchase', label: 'Ticket Purchase' },
                  { value: 'airtime_purchase', label: 'Airtime Purchase' },
                  { value: 'data_purchase', label: 'Data Purchase' },
                  { value: 'sms_campaign', label: 'SMS Campaign' },
                  { value: 'featured_event', label: 'Featured Event' },
                  { value: 'subscription', label: 'Subscription' },
                  { value: 'refund', label: 'Refund' },
                  { value: 'ticket_sale', label: 'Ticket Sale' },
                  { value: 'commission', label: 'Commission' },
                ]}
              />
              <Dropdown
                label="Status"
                value={transactionStatusFilter}
                onChange={setTransactionStatusFilter}
                options={[
                  { value: 'all', label: 'All Status' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'failed', label: 'Failed' },
                  { value: 'cancelled', label: 'Cancelled' },
                ]}
              />
            </>
          )}
          <div className="ml-auto flex items-center">
            <span className="text-sm text-gray-600">
              {activeTab === 'wallets'
                ? `${wallets.length} ${wallets.length === 1 ? 'wallet' : 'wallets'}`
                : `${transactions.length} ${transactions.length === 1 ? 'transaction' : 'transactions'}`}
            </span>
          </div>
        </div>
      </div>

      {/* Content */}
      {activeTab === 'wallets' ? (
        walletsLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading wallets...</p>
            </div>
          </div>
        ) : walletsError ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600">Failed to load wallets. Please try again.</p>
          </div>
        ) : wallets.length > 0 ? (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Balance
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Last Updated
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {wallets.map((wallet) => (
                    <tr key={wallet.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          {wallet.user_avatar ? (
                            <Image
                              src={wallet.user_avatar}
                              alt={wallet.user_name || 'User'}
                              width={40}
                              height={40}
                              className="h-10 w-10 rounded-full object-cover"
                              unoptimized
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-gray-500 font-medium">
                                {wallet.user_name?.charAt(0).toUpperCase() || 'U'}
                              </span>
                            </div>
                          )}
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{wallet.user_name || 'Unknown'}</div>
                            <div className="text-sm text-gray-500">{wallet.user_email}</div>
                            {wallet.user_role && (
                              <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${
                                wallet.user_role === 'admin' ? 'bg-purple-100 text-purple-800' :
                                wallet.user_role === 'organizer' ? 'bg-blue-100 text-blue-800' :
                                'bg-green-100 text-green-800'
                              }`}>
                                {wallet.user_role}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">{formatCurrency(wallet.balance)}</div>
                        <div className="text-xs text-gray-500">{wallet.currency}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(wallet.status)}`}>
                          {wallet.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(wallet.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(wallet.updated_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => openAddFundsModal(wallet)}
                            className="px-3 py-1.5 text-xs text-green-600 hover:bg-green-50 rounded-lg transition-colors border border-green-200"
                            title="Add funds"
                          >
                            Add
                          </button>
                          <button
                            onClick={() => openDeductFundsModal(wallet)}
                            className="px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-red-200"
                            title="Deduct funds"
                          >
                            Deduct
                          </button>
                        </div>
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
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No wallets found</h3>
            <p className="text-gray-600">
              {searchTerm || statusFilter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'No wallets have been created yet'}
            </p>
          </div>
        )
      ) : (
        transactionsLoading ? (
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
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Transaction Type
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Reference
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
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
                            <div className="text-sm font-medium text-gray-900">{transaction.user_name || 'Unknown'}</div>
                            <div className="text-sm text-gray-500">{transaction.user_email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          transaction.type === 'credit' 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {transaction.type === 'credit' ? 'Credit' : 'Debit'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`text-sm font-semibold ${
                          transaction.type === 'credit' ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {transaction.type === 'credit' ? '+' : '-'}{formatCurrency(transaction.amount)}
                        </div>
                        <div className="text-xs text-gray-500">
                          Balance: {formatCurrency(transaction.balance_after)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{getTransactionTypeLabel(transaction.transaction_type)}</div>
                        {transaction.description && (
                          <div className="text-xs text-gray-500 truncate max-w-xs">{transaction.description}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(transaction.status)}`}>
                          {transaction.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 font-mono">
                          {transaction.payment_reference || transaction.reference_id || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatDate(transaction.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {transaction.status === 'completed' && (
                          <button
                            onClick={() => openRefundModal(transaction)}
                            className="px-3 py-1.5 text-xs text-orange-600 hover:bg-orange-50 rounded-lg transition-colors border border-orange-200"
                            title="Process refund"
                          >
                            Refund
                          </button>
                        )}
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
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
            <p className="text-gray-600">
              {searchTerm || typeFilter !== 'all' || transactionTypeFilter !== 'all' || transactionStatusFilter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'No wallet transactions have been recorded yet'}
            </p>
          </div>
        )
      )}

      {/* Add Funds Modal */}
      {isAddFundsModalOpen && selectedWallet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Add Funds to Wallet</h2>
                <button
                  onClick={() => {
                    setIsAddFundsModalOpen(false);
                    resetAddFunds();
                    setSelectedWallet(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                User: {selectedWallet.user_name} ({selectedWallet.user_email})
              </p>
              <p className="text-sm text-gray-600">
                Current Balance: {formatCurrency(selectedWallet.balance)}
              </p>
            </div>
            <form onSubmit={handleSubmitAddFunds(handleAddFunds)} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  {...registerAddFunds('amount', { valueAsNumber: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="0.00"
                />
                {errorsAddFunds.amount && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAddFunds.amount.message || 'Invalid amount')}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  {...registerAddFunds('description')}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Reason for adding funds..."
                />
                {errorsAddFunds.description && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAddFunds.description.message || 'Invalid description')}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference (Optional)</label>
                <input
                  type="text"
                  {...registerAddFunds('reference')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Transaction reference..."
                />
                {errorsAddFunds.reference && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsAddFunds.reference.message || 'Invalid reference')}</p>
                )}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddFundsModalOpen(false);
                    resetAddFunds();
                    setSelectedWallet(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addFundsMutation.isLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {addFundsMutation.isLoading ? 'Adding...' : 'Add Funds'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deduct Funds Modal */}
      {isDeductFundsModalOpen && selectedWallet && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Deduct Funds from Wallet</h2>
                <button
                  onClick={() => {
                    setIsDeductFundsModalOpen(false);
                    resetDeductFunds();
                    setSelectedWallet(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                User: {selectedWallet.user_name} ({selectedWallet.user_email})
              </p>
              <p className="text-sm text-gray-600">
                Current Balance: {formatCurrency(selectedWallet.balance)}
              </p>
            </div>
            <form onSubmit={handleSubmitDeductFunds(handleDeductFunds)} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedWallet.balance}
                  {...registerDeductFunds('amount', { valueAsNumber: true })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="0.00"
                />
                {errorsDeductFunds.amount && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeductFunds.amount.message || 'Invalid amount')}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Maximum: {formatCurrency(selectedWallet.balance)}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  {...registerDeductFunds('description')}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Reason for deducting funds..."
                />
                {errorsDeductFunds.description && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeductFunds.description.message || 'Invalid description')}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference (Optional)</label>
                <input
                  type="text"
                  {...registerDeductFunds('reference')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Transaction reference..."
                />
                {errorsDeductFunds.reference && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsDeductFunds.reference.message || 'Invalid reference')}</p>
                )}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsDeductFundsModalOpen(false);
                    resetDeductFunds();
                    setSelectedWallet(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deductFundsMutation.isLoading}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {deductFundsMutation.isLoading ? 'Deducting...' : 'Deduct Funds'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Refund Modal */}
      {isRefundModalOpen && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">Process Refund</h2>
                <button
                  onClick={() => {
                    setIsRefundModalOpen(false);
                    resetRefund();
                    setSelectedTransaction(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                User: {selectedTransaction.user_name} ({selectedTransaction.user_email})
              </p>
              <p className="text-sm text-gray-600">
                Transaction Amount: {formatCurrency(selectedTransaction.amount)}
              </p>
              <p className="text-sm text-gray-600">
                Transaction Type: {getTransactionTypeLabel(selectedTransaction.transaction_type)}
              </p>
            </div>
            <form onSubmit={handleSubmitRefund(handleRefund)} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Refund Amount (NGN)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  {...registerRefund('amount', { 
                    valueAsNumber: true,
                    setValueAs: (v) => v === '' ? undefined : parseFloat(v)
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder={selectedTransaction.amount.toString()}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty to refund full amount ({formatCurrency(selectedTransaction.amount)}) or enter a different amount.
                </p>
                {errorsRefund.amount && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsRefund.amount.message || 'Invalid amount')}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
                <textarea
                  {...registerRefund('description')}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  placeholder="Reason for refund..."
                  defaultValue={`Refund for transaction ${selectedTransaction.id}`}
                />
                {errorsRefund.description && (
                  <p className="text-red-600 text-sm mt-1">{String(errorsRefund.description.message || 'Invalid description')}</p>
                )}
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsRefundModalOpen(false);
                    resetRefund();
                    setSelectedTransaction(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refundMutation.isLoading}
                  className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {refundMutation.isLoading ? 'Processing...' : 'Process Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
