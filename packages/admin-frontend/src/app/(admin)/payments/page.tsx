'use client';

import { useState, useEffect } from 'react';
import { useQuery } from 'react-query';
import api from '@/lib/api';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface PaymentStats {
  dateRange: {
    start: string;
    end: string;
  };
  summary: {
    totalRevenue: number;
    totalExpenses: number;
    netRevenue: number;
  };
  revenueStreams: {
    commission: { total: number; count: number };
    ticketSales: { total: number; count: number };
    promotions: { total: number; count: number };
    subscriptions: { total: number; count: number };
    smsCampaigns: { total: number; count: number };
    airtimeData: { total: number; count: number };
  };
  revenueByType: Array<{ type: string; total: number; count: number }>;
  dailyRevenueTrend: Array<{ date: string; revenue: number }>;
  transactionsByStatus: Array<{ status: string; count: number; total: number }>;
}

interface Transaction {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  user_role?: string;
  amount: number;
  transaction_type: string;
  description?: string | null;
  status: string;
  created_at: string;
}

const COLORS = ['#FF6B35', '#F7931E', '#FFD23F', '#06FFA5', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7'];

const getTransactionTypeLabel = (type: string) => {
  const labels: Record<string, string> = {
    commission: 'Commission',
    ticket_purchase: 'Ticket Purchase',
    ticket_sale: 'Ticket Sale',
    featured_event: 'Promoted Event',
    subscription: 'Subscription',
    sms_campaign: 'SMS Campaign',
    airtime_purchase: 'Airtime',
    data_purchase: 'Data',
    deposit: 'Deposit',
    withdrawal: 'Withdrawal',
    refund: 'Refund',
  };
  return labels[type] || type.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
};

export default function PaymentsPage() {
  const [dateRange, setDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  });
  const [transactionTypeFilter, setTransactionTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const transactionsPerPage = 20;

  // Fetch payment stats
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery<PaymentStats>(
    ['payment-stats', dateRange.startDate, dateRange.endDate],
    async () => {
      const response = await api.get('/admin/payments/stats', {
        params: {
          startDate: dateRange.startDate,
          endDate: dateRange.endDate,
        },
      });
      return response.data.data;
    }
  );

  // Fetch transactions
  const { data: transactionsData, isLoading: transactionsLoading } = useQuery<{
    data: Transaction[];
    pagination: { total: number; limit: number; offset: number };
  }>(
    ['revenue-transactions', transactionTypeFilter, statusFilter, dateRange, currentPage],
    async () => {
      const params: any = {
        limit: transactionsPerPage,
        offset: (currentPage - 1) * transactionsPerPage,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      };
      if (transactionTypeFilter !== 'all') params.transaction_type = transactionTypeFilter;
      if (statusFilter !== 'all') params.status = statusFilter;

      const response = await api.get('/admin/payments/transactions', { params });
      return response.data;
    }
  );

  const transactions = Array.isArray(transactionsData?.data) ? transactionsData.data : [];
  const totalPages = transactionsData?.pagination?.total
    ? Math.ceil(transactionsData.pagination.total / transactionsPerPage)
    : 0;

  // Update stats when date range changes
  useEffect(() => {
    refetchStats();
  }, [dateRange, refetchStats]);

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

  // Prepare chart data
  const revenueStreamData = stats
    ? [
        { name: 'Commission', value: stats.revenueStreams.commission.total, count: stats.revenueStreams.commission.count },
        { name: 'Ticket Sales', value: stats.revenueStreams.ticketSales.total, count: stats.revenueStreams.ticketSales.count },
        { name: 'Promotions', value: stats.revenueStreams.promotions.total, count: stats.revenueStreams.promotions.count },
        { name: 'Subscriptions', value: stats.revenueStreams.subscriptions.total, count: stats.revenueStreams.subscriptions.count },
        { name: 'SMS Campaigns', value: stats.revenueStreams.smsCampaigns.total, count: stats.revenueStreams.smsCampaigns.count },
        { name: 'Airtime/Data', value: stats.revenueStreams.airtimeData.total, count: stats.revenueStreams.airtimeData.count },
      ].filter((item) => item.value > 0)
    : [];

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading payment analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div>
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Payment Management</h1>
          <p className="text-sm text-gray-600 mt-1">Comprehensive payment analytics and revenue insights</p>
        </div>

        {/* Date Range Selector */}
        <div className="mb-6 flex items-center space-x-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
            <input
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
            <input
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
          </div>
        </div>

        {/* Summary Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Revenue</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">
                    {formatCurrency(stats.summary.totalRevenue)}
                  </p>
                </div>
                <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Expenses</p>
                  <p className="text-3xl font-bold text-gray-900 mt-1">
                    {formatCurrency(stats.summary.totalExpenses)}
                  </p>
                </div>
                <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center">
                  <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Net Revenue</p>
                  <p className={`text-3xl font-bold mt-1 ${stats.summary.netRevenue >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(stats.summary.netRevenue)}
                  </p>
                </div>
                <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Revenue Streams Stats */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">Commission Revenue</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.commission.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.commission.count} transactions</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">Ticket Sales</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.ticketSales.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.ticketSales.count} transactions</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">Promotions</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.promotions.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.promotions.count} transactions</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">Subscriptions</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.subscriptions.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.subscriptions.count} transactions</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">SMS Campaigns</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.smsCampaigns.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.smsCampaigns.count} transactions</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <p className="text-sm font-medium text-gray-600">Airtime/Data</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {formatCurrency(stats.revenueStreams.airtimeData.total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">{stats.revenueStreams.airtimeData.count} transactions</p>
            </div>
          </div>
        )}

        {/* Charts Section */}
        {stats && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Daily Revenue Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Daily Revenue Trend</h3>
              {stats.dailyRevenueTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={stats.dailyRevenueTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis tickFormatter={(value) => `₦${(value / 1000).toFixed(0)}k`} />
                    <Tooltip 
                      formatter={(value: any) => formatCurrency(value)}
                      labelFormatter={(date) => new Date(date).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'long', 
                        day: 'numeric' 
                      })}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="#FF6B35" 
                      strokeWidth={2}
                      name="Revenue"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">
                  No revenue data for the selected period
                </div>
              )}
            </div>

            {/* Revenue by Type */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Type</h3>
              {stats.revenueByType.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={stats.revenueByType}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="type" 
                      tickFormatter={(type) => getTransactionTypeLabel(type).split(' ')[0]}
                      angle={-45}
                      textAnchor="end"
                      height={80}
                    />
                    <YAxis tickFormatter={(value) => `₦${(value / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: any) => formatCurrency(value)} />
                    <Legend />
                    <Bar dataKey="total" fill="#FF6B35" name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">
                  No revenue data for the selected period
                </div>
              )}
            </div>
          </div>
        )}

        {/* Revenue Distribution Pie Chart */}
        {stats && revenueStreamData.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Distribution</h3>
            <ResponsiveContainer width="100%" height={400}>
              <PieChart>
                <Pie
                  data={revenueStreamData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={120}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {revenueStreamData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: any) => formatCurrency(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Transactions Table */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-900">Revenue Transactions</h3>
            <div className="flex items-center space-x-3">
              <select
                value={transactionTypeFilter}
                onChange={(e) => {
                  setTransactionTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="all">All Types</option>
                <option value="commission">Commission</option>
                <option value="ticket_purchase">Ticket Purchase</option>
                <option value="ticket_sale">Ticket Sale</option>
                <option value="featured_event">Promoted Event</option>
                <option value="subscription">Subscription</option>
                <option value="sms_campaign">SMS Campaign</option>
                <option value="airtime_purchase">Airtime</option>
                <option value="data_purchase">Data</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="all">All Status</option>
                <option value="completed">Completed</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {transactionsLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading transactions...</p>
            </div>
          ) : transactions.length > 0 ? (
            <>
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
                        Status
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
                          <div className="text-sm font-medium text-gray-900">
                            {transaction.user_name || transaction.user_email || 'N/A'}
                          </div>
                          <div className="text-xs text-gray-500">{transaction.user_role}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                            {getTransactionTypeLabel(transaction.transaction_type)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-semibold text-green-600">
                            {formatCurrency(transaction.amount)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-1 text-xs font-medium rounded-full ${
                              transaction.status === 'completed'
                                ? 'bg-green-100 text-green-800'
                                : transaction.status === 'pending'
                                ? 'bg-yellow-100 text-yellow-800'
                                : transaction.status === 'failed'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {transaction.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(transaction.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-between">
                  <div className="text-sm text-gray-700">
                    Page {currentPage} of {totalPages}
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-600">No transactions found for the selected filters</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

