'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import DeleteModal from '@/components/DeleteModal';

interface PlatformFee {
  id: string;
  country_code: string;
  country_name: string;
  percentage: number;
  flat_amount: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

const platformFeeSchema = z.object({
  country_code: z.string().min(2, 'Country code must be at least 2 characters').max(3, 'Country code must be 3 characters or less').transform((val) => val.toUpperCase()),
  country_name: z.string().min(2, 'Country name must be at least 2 characters').max(100, 'Country name must be less than 100 characters'),
  percentage: z.number().min(0, 'Percentage must be 0 or greater').max(100, 'Percentage must be 100 or less'),
  flat_amount: z.number().min(0, 'Flat amount must be 0 or greater'),
  currency: z.string().length(3, 'Currency must be 3 characters (ISO code)').optional(),
  is_active: z.boolean().optional(),
});

type PlatformFeeFormData = z.infer<typeof platformFeeSchema>;

export default function PlatformFeesPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingFee, setEditingFee] = useState<PlatformFee | null>(null);
  const [deletingFee, setDeletingFee] = useState<PlatformFee | null>(null);
  const queryClient = useQueryClient();

  const {
    register: registerCreate,
    handleSubmit: handleSubmitCreate,
    reset: resetCreate,
    formState: { errors: errorsCreate },
  } = useForm<PlatformFeeFormData>({
    resolver: zodResolver(platformFeeSchema),
    defaultValues: {
      currency: 'NGN',
      is_active: true,
    },
  });

  const {
    register: registerEdit,
    handleSubmit: handleSubmitEdit,
    reset: resetEdit,
    formState: { errors: errorsEdit },
  } = useForm<PlatformFeeFormData>({
    resolver: zodResolver(platformFeeSchema),
  });

  // Fetch platform fees
  const { data: feesData, isLoading, error } = useQuery<PlatformFee[]>(
    'platform-fees',
    async () => {
      const response = await api.get('/platform-fees?include_inactive=true');
      const data = response.data?.data || response.data || [];
      return Array.isArray(data) ? data : [];
    }
  );

  // Ensure fees is always an array
  const fees = Array.isArray(feesData) ? feesData : [];

  // Filter fees based on search
  const filteredFees = fees.filter((fee) => {
    const matchesSearch =
      fee.country_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      fee.country_code.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSearch;
  });

  // Calculate stats
  const stats = {
    totalFees: fees.length,
    activeFees: fees.filter((f) => f.is_active).length,
    inactiveFees: fees.filter((f) => !f.is_active).length,
  };

  // Create mutation
  const createMutation = useMutation(
    async (data: PlatformFeeFormData) => {
      const response = await api.post('/platform-fees', data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('platform-fees');
        setIsCreateModalOpen(false);
        resetCreate();
      },
    }
  );

  // Update mutation
  const updateMutation = useMutation(
    async ({ id, data }: { id: string; data: Partial<PlatformFeeFormData> }) => {
      const response = await api.put(`/platform-fees/${id}`, data);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('platform-fees');
        setIsEditModalOpen(false);
        setEditingFee(null);
        resetEdit();
      },
    }
  );

  // Delete mutation
  const deleteMutation = useMutation(
    async (id: string) => {
      const response = await api.delete(`/platform-fees/${id}`);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('platform-fees');
        setIsDeleteModalOpen(false);
        setDeletingFee(null);
      },
    }
  );

  // Handle create
  const onSubmitCreate = async (data: PlatformFeeFormData) => {
    try {
      await createMutation.mutateAsync(data);
    } catch (error: any) {
      console.error('Error creating platform fee:', error);
      alert(error.response?.data?.message || 'Failed to create platform fee');
    }
  };

  // Handle edit
  const onSubmitEdit = async (data: Partial<PlatformFeeFormData>) => {
    if (!editingFee) return;
    try {
      await updateMutation.mutateAsync({ id: editingFee.id, data });
    } catch (error: any) {
      console.error('Error updating platform fee:', error);
      alert(error.response?.data?.message || 'Failed to update platform fee');
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!deletingFee) return;
    try {
      await deleteMutation.mutateAsync(deletingFee.id);
    } catch (error: any) {
      console.error('Error deleting platform fee:', error);
      alert(error.response?.data?.message || 'Failed to delete platform fee');
    }
  };

  // Open edit modal
  const handleEdit = (fee: PlatformFee) => {
    setEditingFee(fee);
    resetEdit({
      country_code: fee.country_code,
      country_name: fee.country_name,
      percentage: fee.percentage,
      flat_amount: fee.flat_amount,
      currency: fee.currency,
      is_active: fee.is_active,
    });
    setIsEditModalOpen(true);
  };

  // Open delete modal
  const handleDeleteClick = (fee: PlatformFee) => {
    setDeletingFee(fee);
    setIsDeleteModalOpen(true);
  };

  // Inline edit handlers
  const handleInlineEdit = async (fee: PlatformFee, field: keyof PlatformFee, value: any) => {
    try {
      await updateMutation.mutateAsync({
        id: fee.id,
        data: { [field]: value },
      });
    } catch (error: any) {
      console.error('Error updating platform fee:', error);
      alert(error.response?.data?.message || 'Failed to update platform fee');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading platform fees...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-red-500">Error loading platform fees</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Platform Fees Configuration</h1>
        <p className="text-gray-600">Manage platform fees (percentage + flat amount) by country</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Total Countries</div>
          <div className="text-2xl font-bold text-gray-900">{stats.totalFees}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Active Fees</div>
          <div className="text-2xl font-bold text-green-600">{stats.activeFees}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-sm text-gray-600">Inactive Fees</div>
          <div className="text-2xl font-bold text-gray-400">{stats.inactiveFees}</div>
        </div>
      </div>

      {/* Actions */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Search by country name or code..."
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
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
        >
          + Add Platform Fee
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Country</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Percentage</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Flat Amount</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Currency</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Example (₦50,000)</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredFees.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-4 text-center text-gray-500">
                  No platform fees found
                </td>
              </tr>
            ) : (
              filteredFees.map((fee) => {
                // Calculate example: 50,000 with this fee
                const examplePrice = 50000;
                const exampleTotal = examplePrice * (1 + fee.percentage / 100) + fee.flat_amount;
                const exampleFee = exampleTotal - examplePrice;

                return (
                  <tr key={fee.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div>
                          <div className="text-sm font-medium text-gray-900">{fee.country_name}</div>
                          <div className="text-sm text-gray-500">{fee.country_code}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={fee.percentage}
                        onChange={(e) => handleInlineEdit(fee, 'percentage', parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        onBlur={(e) => {
                          const value = parseFloat(e.target.value);
                          if (isNaN(value) || value < 0 || value > 100) {
                            e.target.value = fee.percentage.toString();
                          }
                        }}
                      />
                      <span className="ml-1 text-sm text-gray-500">%</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={fee.flat_amount}
                        onChange={(e) => handleInlineEdit(fee, 'flat_amount', parseFloat(e.target.value) || 0)}
                        className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                        onBlur={(e) => {
                          const value = parseFloat(e.target.value);
                          if (isNaN(value) || value < 0) {
                            e.target.value = fee.flat_amount.toString();
                          }
                        }}
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{fee.currency}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={fee.is_active}
                          onChange={(e) => handleInlineEdit(fee, 'is_active', e.target.checked)}
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-passpro-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-passpro-orange-500"></div>
                        <span className="ml-3 text-sm text-gray-700">{fee.is_active ? 'Active' : 'Inactive'}</span>
                      </label>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      <div className="flex flex-col">
                        <span>Price: ₦{examplePrice.toLocaleString()}</span>
                        <span className="text-gray-500">Fee: ₦{exampleFee.toFixed(2)}</span>
                        <span className="font-semibold">Total: ₦{exampleTotal.toFixed(2)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleEdit(fee)}
                          className="text-passpro-orange-600 hover:text-passpro-orange-900"
                        >
                          Edit
                        </button>
                        {fee.country_code !== 'NG' && (
                          <button
                            onClick={() => handleDeleteClick(fee)}
                            className="text-red-600 hover:text-red-900"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Add Platform Fee</h2>
            <form onSubmit={handleSubmitCreate(onSubmitCreate)}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Country Code (ISO)</label>
                  <input
                    {...registerCreate('country_code')}
                    type="text"
                    placeholder="NG, US, GB, etc."
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsCreate.country_code && (
                    <p className="text-red-500 text-sm mt-1">{errorsCreate.country_code.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Country Name</label>
                  <input
                    {...registerCreate('country_name')}
                    type="text"
                    placeholder="Nigeria"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsCreate.country_name && (
                    <p className="text-red-500 text-sm mt-1">{errorsCreate.country_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Percentage (%)</label>
                  <input
                    {...registerCreate('percentage', { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    placeholder="8.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsCreate.percentage && (
                    <p className="text-red-500 text-sm mt-1">{errorsCreate.percentage.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Flat Amount</label>
                  <input
                    {...registerCreate('flat_amount', { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="100.00"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsCreate.flat_amount && (
                    <p className="text-red-500 text-sm mt-1">{errorsCreate.flat_amount.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency (ISO)</label>
                  <input
                    {...registerCreate('currency')}
                    type="text"
                    placeholder="NGN"
                    maxLength={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsCreate.currency && (
                    <p className="text-red-500 text-sm mt-1">{errorsCreate.currency.message}</p>
                  )}
                </div>
                <div className="flex items-center">
                  <input
                    {...registerCreate('is_active')}
                    type="checkbox"
                    className="h-4 w-4 text-passpro-orange-600 focus:ring-passpro-orange-500 border-gray-300 rounded"
                  />
                  <label className="ml-2 block text-sm text-gray-700">Active</label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    resetCreate();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isLoading}
                  className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50"
                >
                  {createMutation.isLoading ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isEditModalOpen && editingFee && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Edit Platform Fee</h2>
            <form onSubmit={handleSubmitEdit(onSubmitEdit)}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Country Code (ISO)</label>
                  <input
                    {...registerEdit('country_code')}
                    type="text"
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Country Name</label>
                  <input
                    {...registerEdit('country_name')}
                    type="text"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.country_name && (
                    <p className="text-red-500 text-sm mt-1">{errorsEdit.country_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Percentage (%)</label>
                  <input
                    {...registerEdit('percentage', { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.percentage && (
                    <p className="text-red-500 text-sm mt-1">{errorsEdit.percentage.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Flat Amount</label>
                  <input
                    {...registerEdit('flat_amount', { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    min="0"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.flat_amount && (
                    <p className="text-red-500 text-sm mt-1">{errorsEdit.flat_amount.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Currency (ISO)</label>
                  <input
                    {...registerEdit('currency')}
                    type="text"
                    maxLength={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                  />
                  {errorsEdit.currency && (
                    <p className="text-red-500 text-sm mt-1">{errorsEdit.currency.message}</p>
                  )}
                </div>
                <div className="flex items-center">
                  <input
                    {...registerEdit('is_active')}
                    type="checkbox"
                    className="h-4 w-4 text-passpro-orange-600 focus:ring-passpro-orange-500 border-gray-300 rounded"
                  />
                  <label className="ml-2 block text-sm text-gray-700">Active</label>
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setEditingFee(null);
                    resetEdit();
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMutation.isLoading}
                  className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50"
                >
                  {updateMutation.isLoading ? 'Updating...' : 'Update'}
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
          setDeletingFee(null);
        }}
        onConfirm={handleDelete}
        title="Delete Platform Fee"
        message={`Are you sure you want to delete the platform fee for ${deletingFee?.country_name}? This action cannot be undone.`}
        isLoading={deleteMutation.isLoading}
      />
    </div>
  );
}

