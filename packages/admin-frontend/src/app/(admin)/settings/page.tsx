'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import api from '@/lib/api';
import PointsRewardsSection from '@/components/settings/PointsRewardsSection';
import AppAdvertisementsSection from '@/components/settings/AppAdvertisementsSection';
import PlatformConfigSection from '@/components/settings/PlatformConfigSection';
import WalletPaymentsSection from '@/components/settings/WalletPaymentsSection';

interface Setting {
  id: string;
  key: string;
  value: string;
  description?: string;
  type: 'string' | 'number' | 'boolean' | 'json';
  category?: string;
  created_at: string;
  updated_at: string;
}

type SettingsCategory = 'points' | 'advertisements' | 'platform' | 'wallet' | 'features';

export default function SettingsPage() {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('points');
  const queryClient = useQueryClient();

  // Fetch all settings
  const { data: settings, isLoading, error } = useQuery<{ success: boolean; data: Setting[] }>(
    'admin-settings',
    async () => {
      const response = await api.get('/admin/settings');
      return response.data;
    }
  );

  // Update setting mutation
  const updateSetting = useMutation(
    async ({ key, value }: { key: string; value: string }) => {
      // URL encode the key to handle any special characters
      const encodedKey = encodeURIComponent(key);
      const response = await api.put(`/admin/settings/${encodedKey}`, { value });
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries('admin-settings');
      },
    }
  );

  // Helper function to get settings by category
  const getSettingsByCategory = (category: string): Setting[] => {
    if (!settings?.data) return [];
    return settings.data.filter((s) => s.category === category);
  };

  // Helper function to get setting value
  const getSettingValue = (key: string, defaultValue: any = null): any => {
    if (!settings?.data) return defaultValue;
    const setting = settings.data.find((s) => s.key === key);
    if (!setting) return defaultValue;

    switch (setting.type) {
      case 'boolean':
        return setting.value === 'true' || setting.value === '1';
      case 'number':
        return parseFloat(setting.value) || 0;
      case 'json':
        try {
          return JSON.parse(setting.value);
        } catch {
          return defaultValue;
        }
      default:
        return setting.value || defaultValue;
    }
  };

  // Helper function to update setting
  const handleUpdateSetting = async (key: string, value: string | number | boolean) => {
    try {
      await updateSetting.mutateAsync({
        key,
        value: String(value),
      });
    } catch (error) {
      console.error('Error updating setting:', error);
      throw error;
    }
  };

  const categories: { id: SettingsCategory; name: string; icon: React.ReactNode }[] = [
    {
      id: 'points',
      name: 'Points & Rewards',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: 'advertisements',
      name: 'App Advertisements',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z" />
        </svg>
      ),
    },
    {
      id: 'platform',
      name: 'Platform Configuration',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
    {
      id: 'wallet',
      name: 'Wallet & Payments',
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
        </svg>
      ),
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
        <p>Error loading settings. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Manage platform settings and configurations</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Category Navigation */}
        <div className="lg:col-span-1">
          <nav className="space-y-1">
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setActiveCategory(category.id)}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-colors ${
                  activeCategory === category.id
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                {category.icon}
                <span className="font-medium">{category.name}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Settings Content */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            {activeCategory === 'points' && (
              <PointsRewardsSection
                getSettingValue={getSettingValue}
                handleUpdateSetting={handleUpdateSetting}
                isLoading={updateSetting.isLoading}
              />
            )}
            {activeCategory === 'advertisements' && (
              <AppAdvertisementsSection
                getSettingValue={getSettingValue}
                handleUpdateSetting={handleUpdateSetting}
                isLoading={updateSetting.isLoading}
              />
            )}
            {activeCategory === 'platform' && (
              <PlatformConfigSection
                getSettingValue={getSettingValue}
                handleUpdateSetting={handleUpdateSetting}
                isLoading={updateSetting.isLoading}
              />
            )}
            {activeCategory === 'wallet' && (
              <WalletPaymentsSection
                getSettingValue={getSettingValue}
                handleUpdateSetting={handleUpdateSetting}
                isLoading={updateSetting.isLoading}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

