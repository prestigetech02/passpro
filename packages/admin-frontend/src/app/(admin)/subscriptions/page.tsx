'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import DeleteModal from '@/components/DeleteModal';

interface SubscriptionPlan {
  id: string;
  name: string;
  plan_type: 'free' | 'premium';
  billing_period: 'monthly' | 'biannually' | 'annually' | 'lifetime' | null;
  amount: number;
  description?: string | null;
  features?: Record<string, any> | null;
  restrictions?: Record<string, any> | null;
  is_active: boolean;
  is_default: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

const subscriptionPlanSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  plan_type: z.enum(['free', 'premium'], { required_error: 'Plan type is required' }),
  billing_period: z.enum(['monthly', 'biannually', 'annually', 'lifetime']).nullable().optional(),
  amount: z.number().min(0, 'Amount must be 0 or greater'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional().or(z.literal('')),
  is_active: z.boolean().optional(),
  is_default: z.boolean().optional(),
  display_order: z.number().int().min(0, 'Display order must be 0 or greater').optional(),
}).refine(
  (data) => {
    // If premium, billing_period is required
    if (data.plan_type === 'premium' && !data.billing_period) {
      return false;
    }
    // If free, billing_period should be null
    if (data.plan_type === 'free' && data.billing_period) {
      return false;
    }
    return true;
  },
  {
    message: 'Premium plans require a billing period, free plans should not have a billing period',
    path: ['billing_period'],
  }
);

type SubscriptionPlanFormData = z.infer<typeof subscriptionPlanSchema>;

export default function SubscriptionPlansPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [planTypeFilter, setPlanTypeFilter] = useState<string>('all');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | null>(null);
  const queryClient = useQueryClient();

  const {
    register: registerCreate,
    handleSubmit: handleSubmitCreate,
    reset: resetCreate,
    watch: watchCreate,
    formState: { errors: errorsCreate },
  } = useForm<SubscriptionPlanFormData>({
    resolver: zodResolver(subscriptionPlanSchema),
    defaultValues: {
      is_active: true,
      is_default: false,
      display_order: 0,
      plan_type: 'free',
      billing_period: null,
    },
  });

  const watchedPlanTypeCreate = watchCreate('plan_type');

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    reset: resetEdit,
    watch: watchEdit,
    formState: { errors: errorsEdit },
  } = useForm<SubscriptionPlanFormData>({
    resolver: zodResolver(subscriptionPlanSchema),
  });

  const watchedPlanTypeEdit = watchEdit('plan_type');

  // Fetch subscription plans
  const { data: plansData, isLoading, error } = useQuery<SubscriptionPlan[]>(
    'subscription-plans',
    async () => {
      const response = await api.get('/subscription-plans');
      const data = response.data?.data || response.data || [];
      return Array.isArray(data) ? data : [];
    }
  );

  // Ensure plans is always an array
  const plans = Array.isArray(plansData) ? plansData : [];

  // Filter plans based on search and type
  const filteredPlans = plans.filter((plan) => {
    const matchesSearch =
      plan.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.description?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = planTypeFilter === 'all' || plan.plan_type === planTypeFilter;

    return matchesSearch && matchesType;
  });

  // Calculate stats
  const stats = {
    totalPlans: plans.length,
    freePlans: plans.filter((p) => p.plan_type === 'free').length,
    premiumPlans: plans.filter((p) => p.plan_type === 'premium').length,
    activePlans: plans.filter((p) => p.is_active).length,
  };

  // Create mutation
  const createMutation = useMutation(
    async (data: SubscriptionPlanFormData) => {
      const response = await api.post('/subscription-plans', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('subscription-plans');
        setIsCreateModalOpen(false);
        resetCreate();
      },
    }
  );

  // Update mutation
  const updateMutation = useMutation(
    async ({ id, data }: { id: string; data: SubscriptionPlanFormData }) => {
      const response = await api.put(`/subscription-plans/${id}`, data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('subscription-plans');
        setIsEditModalOpen(false);
        setSelectedPlan(null);
        resetEdit();
      },
    }
  );

  // Delete mutation
  const deleteMutation = useMutation(
    async (id: string) => {
      const response = await api.delete(`/subscription-plans/${id}`);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('subscription-plans');
        setIsDeleteModalOpen(false);
        setSelectedPlan(null);
      },
    }
  );

  const handleCreate = (data: SubscriptionPlanFormData) => {
    // Clean up billing_period for free plans
    const submitData = {
      ...data,
      billing_period: data.plan_type === 'free' ? null : data.billing_period,
    };
    createMutation.mutate(submitData);
  };

  const handleEdit = (data: SubscriptionPlanFormData) => {
    if (selectedPlan) {
      // Clean up billing_period for free plans
      const submitData = {
        ...data,
        billing_period: data.plan_type === 'free' ? null : data.billing_period,
      };
      updateMutation.mutate({ id: selectedPlan.id, data: submitData });
    }
  };

  const handleDelete = () => {
    if (selectedPlan) {
      deleteMutation.mutate(selectedPlan.id);
    }
  };

  const openEditModal = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    resetEdit({
      name: plan.name,
      plan_type: plan.plan_type,
      billing_period: plan.billing_period,
      amount: plan.amount,
      description: plan.description || '',
      is_active: plan.is_active,
      is_default: plan.is_default,
      display_order: plan.display_order,
    });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setIsDeleteModalOpen(true);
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
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading subscription plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Subscription Plans</h1>
            <p className="text-sm text-gray-600 mt-1">Manage organizer subscription plans and pricing</p>
          </div>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors flex items-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            <span>Create Plan</span>
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Plans</p>
                <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.totalPlans}</p>
              </div>
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Free Plans</p>
                <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.freePlans}</p>
              </div>
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Premium Plans</p>
                <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.premiumPlans}</p>
              </div>
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Plans</p>
                <p className="text-[20px] font-bold text-gray-900 mt-1">{stats.activePlans}</p>
              </div>
              <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search plans by name or description..."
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
              value={planTypeFilter}
              onChange={(e) => setPlanTypeFilter(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            >
              <option value="all">All Plans</option>
              <option value="free">Free Plans</option>
              <option value="premium">Premium Plans</option>
            </select>
            <div className="ml-auto flex items-center">
              <span className="text-sm text-gray-600">
                {filteredPlans.length} {filteredPlans.length === 1 ? 'plan' : 'plans'}
              </span>
            </div>
          </div>
        </div>

        {/* Plans Grid */}
        {error ? (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-600">Failed to load subscription plans. Please try again.</p>
          </div>
        ) : filteredPlans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:border-gray-300 transition-colors"
              >
                <div className="p-6">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900 mb-1">{plan.name}</h3>
                      <div className="flex items-center space-x-2 flex-wrap">
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            plan.plan_type === 'premium'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-green-100 text-green-800'
                          }`}
                        >
                          {plan.plan_type === 'premium' ? 'Premium' : 'Free'}
                        </span>
                        {plan.billing_period && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                            {plan.billing_period.charAt(0).toUpperCase() + plan.billing_period.slice(1)}
                          </span>
                        )}
                        {plan.is_default && (
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            Default
                          </span>
                        )}
                        <span
                          className={`px-2 py-1 rounded-full text-xs font-medium ${
                            plan.is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {plan.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="mb-4">
                    <div className="flex items-baseline space-x-2">
                      <span className="text-3xl font-bold text-gray-900">{formatCurrency(plan.amount)}</span>
                      {plan.billing_period && (
                        <span className="text-sm text-gray-600">/{plan.billing_period}</span>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  {plan.description && (
                    <p className="text-sm text-gray-600 mb-4 line-clamp-2">{plan.description}</p>
                  )}

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-200">
                    <span className="text-xs text-gray-500">Created {formatDate(plan.created_at)}</span>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => openEditModal(plan)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Edit plan"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                      </button>
                      {!plan.is_default && (
                        <button
                          onClick={() => openDeleteModal(plan)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete plan"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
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
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No subscription plans found</h3>
            <p className="text-gray-600">
              {searchTerm || planTypeFilter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'Create your first subscription plan to get started'}
            </p>
          </div>
        )}

        {/* Create Modal */}
        {isCreateModalOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Create Subscription Plan</h2>
                  <button
                    onClick={() => {
                      setIsCreateModalOpen(false);
                      resetCreate();
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              <form onSubmit={handleSubmitCreate(handleCreate)} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Plan Name *</label>
                  <input
                    type="text"
                    {...registerCreate('name')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="e.g., Free Plan"
                  />
                  {errorsCreate.name && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsCreate.name.message || 'Invalid name')}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Plan Type *</label>
                    <select
                      {...registerCreate('plan_type')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    >
                      <option value="free">Free</option>
                      <option value="premium">Premium</option>
                    </select>
                    {errorsCreate.plan_type && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsCreate.plan_type.message || 'Invalid plan type')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Billing Period {watchedPlanTypeCreate === 'premium' && '*'}
                    </label>
                    <select
                      {...registerCreate('billing_period')}
                      disabled={watchedPlanTypeCreate === 'free'}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="">Select billing period</option>
                      <option value="monthly">Monthly</option>
                      <option value="biannually">Biannually</option>
                      <option value="annually">Annually</option>
                      <option value="lifetime">Lifetime</option>
                    </select>
                    {errorsCreate.billing_period && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsCreate.billing_period.message || 'Invalid billing period')}</p>
                    )}
                    {watchedPlanTypeCreate === 'free' && (
                      <p className="text-xs text-gray-500 mt-1">Free plans don't have billing periods</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                    <input
                      type="number"
                      step="0.01"
                      {...registerCreate('amount', { valueAsNumber: true })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                      placeholder="0.00"
                      min="0"
                    />
                    {errorsCreate.amount && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsCreate.amount.message || 'Invalid amount')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Display Order</label>
                    <input
                      type="number"
                      {...registerCreate('display_order', { valueAsNumber: true })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                      placeholder="0"
                      min="0"
                    />
                    {errorsCreate.display_order && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsCreate.display_order.message || 'Invalid display order')}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    {...registerCreate('description')}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    placeholder="Describe what this plan includes..."
                  />
                  {errorsCreate.description && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsCreate.description.message || 'Invalid description')}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...registerCreate('is_active')}
                        className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500"
                      />
                      <span className="text-sm font-medium text-gray-700">Active</span>
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...registerCreate('is_default')}
                        className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500"
                      />
                      <span className="text-sm font-medium text-gray-700">Set as Default</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateModalOpen(false);
                      resetCreate();
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={createMutation.isLoading}
                    className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {createMutation.isLoading ? 'Creating...' : 'Create Plan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {isEditModalOpen && selectedPlan && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-gray-900">Edit Subscription Plan</h2>
                  <button
                    onClick={() => {
                      setIsEditModalOpen(false);
                      setSelectedPlan(null);
                      resetEdit();
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              <form onSubmit={handleSubmitEdit(handleEdit)} className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Plan Name *</label>
                  <input
                    type="text"
                    {...registerEdit('name')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.name && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsEdit.name.message || 'Invalid name')}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Plan Type *</label>
                    <select
                      {...registerEdit('plan_type')}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                    >
                      <option value="free">Free</option>
                      <option value="premium">Premium</option>
                    </select>
                    {errorsEdit.plan_type && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsEdit.plan_type.message || 'Invalid plan type')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Billing Period {watchedPlanTypeEdit === 'premium' && '*'}
                    </label>
                    <select
                      {...registerEdit('billing_period')}
                      disabled={watchedPlanTypeEdit === 'free'}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none disabled:bg-gray-100 disabled:cursor-not-allowed"
                    >
                      <option value="">Select billing period</option>
                      <option value="monthly">Monthly</option>
                      <option value="biannually">Biannually</option>
                      <option value="annually">Annually</option>
                      <option value="lifetime">Lifetime</option>
                    </select>
                    {errorsEdit.billing_period && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsEdit.billing_period.message || 'Invalid billing period')}</p>
                    )}
                    {watchedPlanTypeEdit === 'free' && (
                      <p className="text-xs text-gray-500 mt-1">Free plans don't have billing periods</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                    <input
                      type="number"
                      step="0.01"
                      {...registerEdit('amount', { valueAsNumber: true })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                      min="0"
                    />
                    {errorsEdit.amount && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsEdit.amount.message || 'Invalid amount')}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Display Order</label>
                    <input
                      type="number"
                      {...registerEdit('display_order', { valueAsNumber: true })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                      min="0"
                    />
                    {errorsEdit.display_order && (
                      <p className="text-red-600 text-sm mt-1">{String(errorsEdit.display_order.message || 'Invalid display order')}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea
                    {...registerEdit('description')}
                    rows={4}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.description && (
                    <p className="text-red-600 text-sm mt-1">{String(errorsEdit.description.message || 'Invalid description')}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...registerEdit('is_active')}
                        className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500"
                      />
                      <span className="text-sm font-medium text-gray-700">Active</span>
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        {...registerEdit('is_default')}
                        disabled={selectedPlan.is_default} // Don't allow unchecking if already default
                        className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500 disabled:opacity-50"
                      />
                      <span className="text-sm font-medium text-gray-700">Set as Default</span>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditModalOpen(false);
                      setSelectedPlan(null);
                      resetEdit();
                    }}
                    className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updateMutation.isLoading}
                    className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {updateMutation.isLoading ? 'Updating...' : 'Update Plan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal - Using DeleteModal component */}
        {isDeleteModalOpen && selectedPlan && (
          <DeleteModal
            isOpen={isDeleteModalOpen}
            onClose={() => {
              setIsDeleteModalOpen(false);
              setSelectedPlan(null);
            }}
            onConfirm={handleDelete}
            title="Delete Subscription Plan"
            description="Are you sure you want to delete this subscription plan? This action cannot be undone. You cannot delete the default plan."
            itemName={selectedPlan.name}
            isLoading={deleteMutation.isLoading}
          />
        )}
      </div>
    </div>
  );
}

