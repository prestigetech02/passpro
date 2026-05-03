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

interface AdminAnalytics {
  dateRange: { start: string | null; end: string | null };
  overview: any;
  revenue: any;
  users: any;
  events: any;
  engagement: any;
  geography: any;
  conversion: any;
  comparison: any;
}

const COLORS = ['#FF6B35', '#F7931E', '#FFD23F', '#06FFA5', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA15E', '#BC6C25'];

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState<{ startDate: string | null; endDate: string | null }>({
    startDate: null,
    endDate: null,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch analytics data
  const { data: analytics, isLoading, refetch } = useQuery<AdminAnalytics>(
    ['admin-analytics', dateRange.startDate, dateRange.endDate],
    async () => {
      const params: any = {};
      if (dateRange.startDate) params.startDate = dateRange.startDate;
      if (dateRange.endDate) params.endDate = dateRange.endDate;
      
      const response = await api.get('/admin/analytics', { params });
      return response.data.data;
    },
    {
      enabled: true,
      refetchOnWindowFocus: false,
    }
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat('en-NG').format(num);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-600">No analytics data available</p>
      </div>
    );
  }

  return (
    <div>
      <div>
        {/* Header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Platform Analytics</h1>
            <p className="text-sm text-gray-600 mt-1">Comprehensive insights into platform performance and user engagement</p>
          </div>
          <div className="flex items-center space-x-4">
            {/* Date Range Selector */}
            <div className="flex items-center space-x-2">
              <input
                type="date"
                value={dateRange.startDate || ''}
                onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value || null })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="Start Date"
              />
              <span className="text-gray-500">to</span>
              <input
                type="date"
                value={dateRange.endDate || ''}
                onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value || null })}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="End Date"
              />
              {(dateRange.startDate || dateRange.endDate) && (
                <button
                  onClick={() => setDateRange({ startDate: null, endDate: null })}
                  className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900"
                >
                  Clear
                </button>
              )}
            </div>
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 flex items-center space-x-2"
            >
              <svg
                className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        {/* Period Indicator */}
        <div className="mb-6">
          <p className="text-sm text-gray-600">
            Showing analytics: <span className="font-medium">{dateRange.startDate && dateRange.endDate ? `${dateRange.startDate} to ${dateRange.endDate}` : 'All Time'}</span>
          </p>
        </div>

        {/* 1. OVERVIEW STATS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Overview Statistics</h2>
          
          {/* User Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.users.total)}</p>
              <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                <span>Attendees: {formatNumber(analytics.overview.users.attendees)}</span>
                <span>Organizers: {formatNumber(analytics.overview.users.organizers)}</span>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">New Users</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.users.newThisMonth)}</p>
              <p className="text-xs text-gray-500 mt-1">This month</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Active Users</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.users.activeThisWeek)}</p>
              <p className="text-xs text-gray-500 mt-1">This week</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Total Events</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.events.total)}</p>
              <div className="mt-2 flex items-center space-x-4 text-xs text-gray-500">
                <span>Published: {formatNumber(analytics.overview.events.published)}</span>
                <span>Upcoming: {formatNumber(analytics.overview.events.upcoming)}</span>
              </div>
            </div>
          </div>

          {/* Engagement Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Total Event Views</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.engagement.totalEventViews)}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Total Bookings</p>
              <p className="text-2xl font-bold text-gray-900">{formatNumber(analytics.overview.engagement.totalBookings)}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Total Revenue</p>
              <p className="text-2xl font-bold text-green-600">{formatCurrency(analytics.overview.engagement.totalRevenue)}</p>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <p className="text-sm text-gray-600">Conversion Rate</p>
              <p className="text-2xl font-bold text-gray-900">{analytics.overview.engagement.conversionRate.toFixed(2)}%</p>
            </div>
          </div>
        </div>

        {/* 2. REVENUE ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Revenue Analytics</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Revenue Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue Trend</h3>
              {analytics.revenue.trend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.revenue.trend}>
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
                    <Line type="monotone" dataKey="revenue" stroke="#FF6B35" strokeWidth={2} name="Revenue" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No revenue data</div>
              )}
            </div>

            {/* Revenue by Category */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Category</h3>
              {analytics.revenue.byCategory.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.revenue.byCategory.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="category" 
                      angle={-45}
                      textAnchor="end"
                      height={100}
                      tick={{ fontSize: 12 }}
                    />
                    <YAxis tickFormatter={(value) => `₦${(value / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(value: any) => formatCurrency(value)} />
                    <Legend />
                    <Bar dataKey="revenue" fill="#FF6B35" name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No category data</div>
              )}
            </div>
          </div>

          {/* Revenue by Location */}
          {analytics.revenue.byLocation.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Revenue by Location</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analytics.revenue.byLocation.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="city" 
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis tickFormatter={(value) => `₦${(value / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value: any) => formatCurrency(value)} />
                  <Legend />
                  <Bar dataKey="revenue" fill="#F7931E" name="Revenue" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 3. USER ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">User Analytics</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* User Growth Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">User Growth Trend</h3>
              {analytics.users.growthTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.users.growthTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="newUsers" stroke="#4ECDC4" strokeWidth={2} name="New Users" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No user growth data</div>
              )}
            </div>

            {/* User Distribution by Role */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">User Distribution</h3>
              {analytics.users.distribution.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.users.distribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ role, percent }) => `${role}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={120}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {analytics.users.distribution.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No user distribution data</div>
              )}
            </div>
          </div>

          {/* User Activity Trend */}
          {analytics.users.activityTrend.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">User Activity Trend</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analytics.users.activityTrend.slice().reverse().slice(0, 90)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="date" 
                    tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  />
                  <YAxis />
                  <Tooltip 
                    labelFormatter={(date) => new Date(date).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="activeUsers" stroke="#45B7D1" strokeWidth={2} name="Active Users" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 4. EVENT ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Event Analytics</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Events Created Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Events Created Over Time</h3>
              {analytics.events.createdTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.events.createdTrend}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="eventsCreated" fill="#06FFA5" name="Events Created" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No events data</div>
              )}
            </div>

            {/* Event Status Distribution */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Event Status Distribution</h3>
              {analytics.events.statusDistribution.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.events.statusDistribution}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ status, percent }) => `${status}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={120}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {analytics.events.statusDistribution.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No status data</div>
              )}
            </div>
          </div>

          {/* Category Popularity */}
          {analytics.events.byCategory.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Events by Category</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analytics.events.byCategory}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="category" 
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="eventCount" fill="#96CEB4" name="Event Count" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 5. ENGAGEMENT ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Engagement Analytics</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Event Views Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Event Views Trend</h3>
              {analytics.engagement.viewsTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.engagement.viewsTrend.slice().reverse().slice(0, 90)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="views" stroke="#FFD23F" strokeWidth={2} name="Views" />
                    <Line type="monotone" dataKey="uniqueViews" stroke="#DDA15E" strokeWidth={2} name="Unique Views" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No views data</div>
              )}
            </div>

            {/* Bookings Trend */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Bookings Trend</h3>
              {analytics.engagement.bookingsTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={analytics.engagement.bookingsTrend.slice().reverse().slice(0, 90)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(date) => new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="bookings" stroke="#FF6B35" strokeWidth={2} name="Bookings" />
                    <Line type="monotone" dataKey="ticketsSold" stroke="#F7931E" strokeWidth={2} name="Tickets Sold" />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No bookings data</div>
              )}
            </div>
          </div>
        </div>

        {/* 6. GEOGRAPHIC ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Geographic Analytics</h2>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Events by Location */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Events by Location</h3>
              {analytics.geography.eventsByLocation.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.geography.eventsByLocation.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="city" 
                      angle={-45}
                      textAnchor="end"
                      height={100}
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="eventCount" fill="#4ECDC4" name="Event Count" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No location data</div>
              )}
            </div>

            {/* Users by Location */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Users by Location</h3>
              {analytics.geography.usersByLocation.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={analytics.geography.usersByLocation.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="state" 
                      angle={-45}
                      textAnchor="end"
                      height={100}
                    />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="userCount" fill="#45B7D1" name="User Count" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">No location data</div>
              )}
            </div>
          </div>
        </div>

        {/* 7. CONVERSION ANALYTICS */}
        <div className="mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Conversion Analytics</h2>
          
          {/* Funnel Metrics */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Conversion Funnel</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-2">Total Views</p>
                <p className="text-[20px] font-bold text-gray-900">{formatNumber(analytics.conversion.funnel.totalViews)}</p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-2">Ticket Views</p>
                <p className="text-[20px] font-bold text-gray-900">{formatNumber(analytics.conversion.funnel.ticketViews)}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {analytics.conversion.funnel.viewToTicketViewRate.toFixed(2)}% conversion
                </p>
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-2">Purchases</p>
                <p className="text-[20px] font-bold text-gray-900">{formatNumber(analytics.conversion.funnel.purchases)}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {analytics.conversion.funnel.overallConversionRate.toFixed(2)}% overall rate
                </p>
              </div>
            </div>
          </div>

          {/* Category Conversion Rates */}
          {analytics.conversion.byCategory.length > 0 && (
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Conversion Rates by Category</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analytics.conversion.byCategory.filter((item: any) => item.views > 0)}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="category" 
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis tickFormatter={(value) => `${value.toFixed(1)}%`} />
                  <Tooltip formatter={(value: any) => `${value.toFixed(2)}%`} />
                  <Legend />
                  <Bar dataKey="conversionRate" fill="#96CEB4" name="Conversion Rate (%)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* 8. COMPARATIVE ANALYTICS */}
        {analytics.comparison.periodOverPeriod && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Period Over Period Comparison</h2>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-2">Bookings</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatNumber(analytics.comparison.periodOverPeriod.current.bookings)}
                  </p>
                  {analytics.comparison.periodOverPeriod.bookingsChange !== 0 && (
                    <p className={`text-sm mt-1 ${analytics.comparison.periodOverPeriod.bookingsChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {analytics.comparison.periodOverPeriod.bookingsChange > 0 ? '+' : ''}
                      {analytics.comparison.periodOverPeriod.bookingsChange.toFixed(1)}% vs previous period
                    </p>
                  )}
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-2">Revenue</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatCurrency(analytics.comparison.periodOverPeriod.current.revenue)}
                  </p>
                  {analytics.comparison.periodOverPeriod.revenueChange !== 0 && (
                    <p className={`text-sm mt-1 ${analytics.comparison.periodOverPeriod.revenueChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {analytics.comparison.periodOverPeriod.revenueChange > 0 ? '+' : ''}
                      {analytics.comparison.periodOverPeriod.revenueChange.toFixed(1)}% vs previous period
                    </p>
                  )}
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-2">New Users</p>
                  <p className="text-2xl font-bold text-gray-900">
                    {formatNumber(analytics.comparison.periodOverPeriod.current.newUsers)}
                  </p>
                  {analytics.comparison.periodOverPeriod.usersChange !== 0 && (
                    <p className={`text-sm mt-1 ${analytics.comparison.periodOverPeriod.usersChange > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {analytics.comparison.periodOverPeriod.usersChange > 0 ? '+' : ''}
                      {analytics.comparison.periodOverPeriod.usersChange.toFixed(1)}% vs previous period
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Top Performers Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Top Earning Events */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Earning Events</h3>
            {analytics.revenue.topEarningEvents.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Event</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Revenue</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Bookings</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {analytics.revenue.topEarningEvents.map((event: any) => (
                      <tr key={event.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm">
                          <div className="font-medium text-gray-900">{event.title}</div>
                          <div className="text-xs text-gray-500">{event.city}</div>
                        </td>
                        <td className="px-4 py-2 text-sm font-semibold text-green-600">
                          {formatCurrency(event.revenue)}
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-900">{event.bookings}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No events data</p>
            )}
          </div>

          {/* Top Conversion Events */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Conversion Events</h3>
            {analytics.conversion.topEvents.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Event</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Rate</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Views</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {analytics.conversion.topEvents.map((event: any) => (
                      <tr key={event.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm font-medium text-gray-900">{event.title}</td>
                        <td className="px-4 py-2 text-sm font-semibold text-blue-600">
                          {event.conversionRate.toFixed(2)}%
                        </td>
                        <td className="px-4 py-2 text-sm text-gray-900">{formatNumber(event.views)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">No conversion data</p>
            )}
          </div>
        </div>

        {/* Organizer Performance */}
        {analytics.comparison.organizerPerformance.length > 0 && (
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Organizers by Performance</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Organizer</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Events</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Bookings</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Revenue</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {analytics.comparison.organizerPerformance.map((organizer: any) => (
                    <tr key={organizer.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">{organizer.name}</div>
                        <div className="text-xs text-gray-500">{organizer.email}</div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">{organizer.eventsCreated}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{organizer.totalBookings}</td>
                      <td className="px-6 py-4 text-sm font-semibold text-green-600">
                        {formatCurrency(organizer.totalRevenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
