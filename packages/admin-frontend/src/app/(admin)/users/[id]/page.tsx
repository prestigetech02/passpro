'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import DeleteModal from '@/components/DeleteModal';
import Image from 'next/image';

interface User {
  id: string;
  email: string;
  name: string;
  role: 'attendee' | 'organizer' | 'admin';
  avatar?: string;
  email_verified: boolean;
  two_factor_enabled?: boolean;
  phone?: string;
  street?: string;
  town?: string;
  country?: string;
  state?: string;
  interests?: string[];
  login_alerts_enabled?: boolean;
  location_latitude?: number;
  location_longitude?: number;
  location_sharing_enabled?: boolean;
  contacts_sync_enabled?: boolean;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

export default function UserDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const userId = params.id as string;

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Fetch user details
  const { data: user, isLoading, error, refetch } = useQuery<User>(
    ['user', userId],
    async () => {
      const response = await api.get(`/users/${userId}`);
      return response.data.data;
    },
    {
      enabled: !!userId,
    }
  );

  // Disable user mutation
  const disableMutation = useMutation(
    async () => {
      await api.put(`/users/${userId}/disable`);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['user', userId]);
        queryClient.invalidateQueries('users');
      },
    }
  );

  // Enable user mutation
  const enableMutation = useMutation(
    async () => {
      await api.put(`/users/${userId}/enable`);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['user', userId]);
        queryClient.invalidateQueries('users');
      },
    }
  );

  // Delete user mutation
  const deleteMutation = useMutation(
    async () => {
      await api.delete(`/users/${userId}`);
    },
    {
      onSuccess: () => {
        router.push('/users');
      },
    }
  );

  const handleDisable = async () => {
    try {
      await disableMutation.mutateAsync();
    } catch (error) {
      console.error('Failed to disable user:', error);
    }
  };

  const handleEnable = async () => {
    try {
      await enableMutation.mutateAsync();
    } catch (error) {
      console.error('Failed to enable user:', error);
    }
  };

  const handleDeleteConfirm = async () => {
    try {
      await deleteMutation.mutateAsync();
      setIsDeleteModalOpen(false);
    } catch (error) {
      console.error('Failed to delete user:', error);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-purple-100 text-purple-800';
      case 'organizer':
        return 'bg-blue-100 text-blue-800';
      case 'attendee':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading user details...</p>
        </div>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-red-900 mb-2">User Not Found</h2>
        <p className="text-red-600 mb-4">The user you're looking for doesn't exist or has been removed.</p>
        <button
          onClick={() => router.push('/users')}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600 transition-colors"
        >
          Back to Users
        </button>
      </div>
    );
  }

  const isActive = user.is_active !== false; // Default to true if undefined/null

  return (
    <div>
        <div>
          {/* Back Button */}
          <button
            onClick={() => router.push('/users')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 mb-6 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Users</span>
          </button>

          {/* User Header Card */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden mb-6">
            <div className="p-6">
              <div className="flex items-start justify-between mb-6">
                <div className="flex items-center space-x-6">
                  {/* Avatar */}
                  {user.avatar ? (
                    <Image
                      src={user.avatar}
                      alt={user.name}
                      width={120}
                      height={120}
                      className="rounded-full"
                      unoptimized
                    />
                  ) : (
                    <div className="w-30 h-30 bg-gradient-to-br from-passpro-orange-100 to-passpro-orange-200 rounded-full flex items-center justify-center">
                      <span className="text-5xl font-semibold text-passpro-orange-600">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}

                  {/* User Info */}
                  <div>
                    <div className="flex items-center space-x-3 mb-2">
                      <h1 className="text-3xl font-bold text-gray-900">{user.name}</h1>
                      {!isActive && (
                        <span className="px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-lg text-gray-600 mb-3">{user.email}</p>
                    <div className="flex items-center space-x-2">
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getRoleBadgeColor(user.role)}`}>
                        {user.role}
                      </span>
                      {user.email_verified && (
                        <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 flex items-center space-x-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Verified</span>
                        </span>
                      )}
                      {user.two_factor_enabled && (
                        <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                          2FA Enabled
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center space-x-3">
                  {isActive ? (
                    <button
                      onClick={handleDisable}
                      disabled={disableMutation.isLoading}
                      className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                      {disableMutation.isLoading ? (
                        <>
                          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Disabling...</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                          </svg>
                          <span>Disable</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      onClick={handleEnable}
                      disabled={enableMutation.isLoading}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                    >
                      {enableMutation.isLoading ? (
                        <>
                          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span>Enabling...</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Enable</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => setIsDeleteModalOpen(true)}
                    disabled={deleteMutation.isLoading}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* User Details Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Account Information */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Account Information</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Email</label>
                  <p className="text-gray-900 mt-1">{user.email}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Role</label>
                  <p className="mt-1">
                    <span className={`px-2 py-1 rounded-full text-sm font-medium ${getRoleBadgeColor(user.role)}`}>
                      {user.role}
                    </span>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Account Status</label>
                  <p className="mt-1">
                    {isActive ? (
                      <span className="px-2 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-1 rounded-full text-sm font-medium bg-red-100 text-red-800">
                        Disabled
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Email Verified</label>
                  <p className="mt-1">
                    {user.email_verified ? (
                      <span className="text-green-600 font-medium">Yes</span>
                    ) : (
                      <span className="text-red-600 font-medium">No</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Two-Factor Authentication</label>
                  <p className="mt-1">
                    {user.two_factor_enabled ? (
                      <span className="text-green-600 font-medium">Enabled</span>
                    ) : (
                      <span className="text-gray-600">Disabled</span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h2>
              <div className="space-y-4">
                {user.phone ? (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Phone</label>
                    <p className="text-gray-900 mt-1">{user.phone}</p>
                  </div>
                ) : (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Phone</label>
                    <p className="text-gray-500 mt-1 italic">Not provided</p>
                  </div>
                )}
                {(user.street || user.town || user.state || user.country) && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Address</label>
                    <p className="text-gray-900 mt-1">
                      {[user.street, user.town, user.state, user.country].filter(Boolean).join(', ') || 'Not provided'}
                    </p>
                  </div>
                )}
                {user.location_latitude && user.location_longitude && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Location</label>
                    <p className="text-gray-900 mt-1">
                      {Number(user.location_latitude).toFixed(6)}, {Number(user.location_longitude).toFixed(6)}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Preferences */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Preferences</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Login Alerts</label>
                  <p className="mt-1">
                    {user.login_alerts_enabled ? (
                      <span className="text-green-600 font-medium">Enabled</span>
                    ) : (
                      <span className="text-gray-600">Disabled</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Location Sharing</label>
                  <p className="mt-1">
                    {user.location_sharing_enabled ? (
                      <span className="text-green-600 font-medium">Enabled</span>
                    ) : (
                      <span className="text-gray-600">Disabled</span>
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Contacts Sync</label>
                  <p className="mt-1">
                    {user.contacts_sync_enabled ? (
                      <span className="text-green-600 font-medium">Enabled</span>
                    ) : (
                      <span className="text-gray-600">Disabled</span>
                    )}
                  </p>
                </div>
                {user.interests && user.interests.length > 0 && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Interests</label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {user.interests.map((interest, index) => (
                        <span
                          key={index}
                          className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-sm"
                        >
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Account Activity */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Account Activity</h2>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Member Since</label>
                  <p className="text-gray-900 mt-1">{formatDate(user.created_at)}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-600">Last Updated</label>
                  <p className="text-gray-900 mt-1">{formatDate(user.updated_at)}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Delete Confirmation Modal */}
          <DeleteModal
            isOpen={isDeleteModalOpen}
            onClose={() => setIsDeleteModalOpen(false)}
            onConfirm={handleDeleteConfirm}
            title="Delete User"
            description="Are you sure you want to delete this user? This action cannot be undone and will permanently remove the user and all associated data."
            itemName={user.name}
            isLoading={deleteMutation.isLoading}
            confirmText="Delete User"
            cancelText="Cancel"
          />
        </div>
    </div>
  );
}

