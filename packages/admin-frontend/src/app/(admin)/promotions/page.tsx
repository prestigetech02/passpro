'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import DeleteModal from '@/components/DeleteModal';

interface PromotionPlan {
  id: string;
  name: string;
  duration_days: number;
  amount: number;
  description?: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

const promotionPlanSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name must be less than 100 characters'),
  duration_days: z.number().int().min(1, 'Duration must be at least 1 day').max(365, 'Duration cannot exceed 365 days'),
  amount: z.number().min(0, 'Amount must be 0 or greater'),
  description: z.string().max(500, 'Description must be less than 500 characters').optional().or(z.literal('')),
  is_active: z.boolean().optional(),
  display_order: z.number().int().min(0, 'Display order must be 0 or greater').optional(),
});

type PromotionPlanFormData = z.infer<typeof promotionPlanSchema>;

export default function PromotionPlansPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PromotionPlan | null>(null);
  const queryClient = useQueryClient();

  const {
    register: registerCreate,
    handleSubmit: handleSubmitCreate,
    reset: resetCreate,
    formState: { errors: errorsCreate },
  } = useForm<PromotionPlanFormData>({
    resolver: zodResolver(promotionPlanSchema),
    defaultValues: {
      is_active: true,
      display_order: 0,
    },
  });

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    reset: resetEdit,
    formState: { errors: errorsEdit },
  } = useForm<PromotionPlanFormData>({
    resolver: zodResolver(promotionPlanSchema),
  });

  // Fetch promotion plans
  const { data: plans, isLoading, error } = useQuery<PromotionPlan[]>(
    'promotion-plans',
    async () => {
      const response = await api.get('/promotion-plans');
      const data = response.data?.data;
      // Ensure we always return an array
      return Array.isArray(data) ? data : [];
    }
  );

  // Filter plans based on search
  const filteredPlans = (Array.isArray(plans) ? plans : []).filter(
    (plan) =>
      plan.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      plan.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Create mutation
  const createMutation = useMutation(
    async (data: PromotionPlanFormData) => {
      const response = await api.post('/promotion-plans', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('promotion-plans');
        setIsCreateModalOpen(false);
        resetCreate();
      },
    }
  );

  // Update mutation
  const updateMutation = useMutation(
    async ({ id, data }: { id: string; data: PromotionPlanFormData }) => {
      const response = await api.put(`/promotion-plans/${id}`, data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('promotion-plans');
        setIsEditModalOpen(false);
        setSelectedPlan(null);
        resetEdit();
      },
    }
  );

  // Delete mutation
  const deleteMutation = useMutation(
    async (id: string) => {
      const response = await api.delete(`/promotion-plans/${id}`);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('promotion-plans');
        setIsDeleteModalOpen(false);
        setSelectedPlan(null);
      },
    }
  );

  const handleCreate = (data: PromotionPlanFormData) => {
    createMutation.mutate(data);
  };

  const handleEdit = (data: PromotionPlanFormData) => {
    if (selectedPlan) {
      updateMutation.mutate({ id: selectedPlan.id, data });
    }
  };

  const handleDelete = () => {
    if (selectedPlan) {
      deleteMutation.mutate(selectedPlan.id);
    }
  };

  const openEditModal = (plan: PromotionPlan) => {
    setSelectedPlan(plan);
    resetEdit({
      name: plan.name,
      duration_days: plan.duration_days,
      amount: plan.amount,
      description: plan.description || '',
      is_active: plan.is_active,
      display_order: plan.display_order,
    });
    setIsEditModalOpen(true);
  };

  const openDeleteModal = (plan: PromotionPlan) => {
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
          <p className="text-gray-600">Loading promotion plans...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Promotion Plans</h1>
              <p className="text-sm text-gray-600 mt-1">Manage event promotion plans and pricing</p>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Plans</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">{(Array.isArray(plans) ? plans : []).length}</p>
                </div>
                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active Plans</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">
                    {(Array.isArray(plans) ? plans : []).filter((p) => p.is_active).length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Inactive Plans</p>
                  <p className="text-[20px] font-bold text-gray-900 mt-1">
                    {(Array.isArray(plans) ? plans : []).filter((p) => !p.is_active).length}
                  </p>
                </div>
                <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
                  <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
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
          </div>

          {/* Plans Grid */}
          {error ? (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-600">Failed to load promotion plans. Please try again.</p>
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
                        <div className="flex items-center space-x-2">
                          <span
                            className={`px-2 py-1 rounded-full text-xs font-medium ${
                              plan.is_active
                                ? 'bg-green-100 text-green-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {plan.is_active ? 'Active' : 'Inactive'}
                          </span>
                          {plan.display_order > 0 && (
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                              Order: {plan.display_order}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Price and Duration */}
                    <div className="mb-4">
                      <div className="flex items-baseline space-x-2 mb-2">
                        <span className="text-3xl font-bold text-gray-900">{formatCurrency(plan.amount)}</span>
                      </div>
                      <p className="text-sm text-gray-600">
                        Duration: <span className="font-medium">{plan.duration_days} days</span>
                      </p>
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
                        <button
                          onClick={() => openDeleteModal(plan)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete plan"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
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
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No promotion plans found</h3>
              <p className="text-gray-600">
                {searchTerm ? 'Try adjusting your search' : 'Create your first promotion plan to get started'}
              </p>
            </div>
          )}

          {/* Create Modal */}
          {isCreateModalOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b border-gray-200">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-gray-900">Create Promotion Plan</h2>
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
                      placeholder="e.g., Basic Plan"
                    />
                    {errorsCreate.name && (
                      <p className="text-red-600 text-sm mt-1">{errorsCreate.name.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Duration (Days) *</label>
                      <input
                        type="number"
                        {...registerCreate('duration_days', { valueAsNumber: true })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        placeholder="30"
                        min="1"
                        max="365"
                      />
                      {errorsCreate.duration_days && (
                        <p className="text-red-600 text-sm mt-1">{errorsCreate.duration_days.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                      <input
                        type="number"
                        {...registerCreate('amount', { valueAsNumber: true })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                      />
                      {errorsCreate.amount && (
                        <p className="text-red-600 text-sm mt-1">{errorsCreate.amount.message}</p>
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
                      <p className="text-red-600 text-sm mt-1">{errorsCreate.description.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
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
                        <p className="text-red-600 text-sm mt-1">{errorsCreate.display_order.message}</p>
                      )}
                    </div>
                    <div className="flex items-center pt-8">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          {...registerCreate('is_active')}
                          className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500"
                        />
                        <span className="text-sm font-medium text-gray-700">Active</span>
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
                    <h2 className="text-xl font-bold text-gray-900">Edit Promotion Plan</h2>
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
                      <p className="text-red-600 text-sm mt-1">{errorsEdit.name.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Duration (Days) *</label>
                      <input
                        type="number"
                        {...registerEdit('duration_days', { valueAsNumber: true })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        min="1"
                        max="365"
                      />
                      {errorsEdit.duration_days && (
                        <p className="text-red-600 text-sm mt-1">{errorsEdit.duration_days.message}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Amount (NGN) *</label>
                      <input
                        type="number"
                        {...registerEdit('amount', { valueAsNumber: true })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        min="0"
                        step="0.01"
                      />
                      {errorsEdit.amount && (
                        <p className="text-red-600 text-sm mt-1">{errorsEdit.amount.message}</p>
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
                      <p className="text-red-600 text-sm mt-1">{errorsEdit.description.message}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Display Order</label>
                      <input
                        type="number"
                        {...registerEdit('display_order', { valueAsNumber: true })}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        min="0"
                      />
                      {errorsEdit.display_order && (
                        <p className="text-red-600 text-sm mt-1">{errorsEdit.display_order.message}</p>
                      )}
                    </div>
                    <div className="flex items-center pt-8">
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          {...registerEdit('is_active')}
                          className="w-4 h-4 text-passpro-orange-500 border-gray-300 rounded focus:ring-passpro-orange-500"
                        />
                        <span className="text-sm font-medium text-gray-700">Active</span>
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

          {/* Delete Modal */}
          <DeleteModal
            isOpen={isDeleteModalOpen}
            onClose={() => {
              setIsDeleteModalOpen(false);
              setSelectedPlan(null);
            }}
            onConfirm={handleDelete}
            title="Delete Promotion Plan"
            description="Are you sure you want to delete this promotion plan? This action cannot be undone."
            itemName={selectedPlan?.name || ''}
            isLoading={deleteMutation.isLoading}
          />
        </div>
    </div>
  );
}
