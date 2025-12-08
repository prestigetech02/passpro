'use client';

import { useState } from 'react';

interface PlatformConfigSectionProps {
  getSettingValue: (key: string, defaultValue?: any) => any;
  handleUpdateSetting: (key: string, value: string | number | boolean) => Promise<void>;
  isLoading: boolean;
}

export default function PlatformConfigSection({
  getSettingValue,
  handleUpdateSetting,
  isLoading,
}: PlatformConfigSectionProps) {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Maintenance Mode
  const maintenanceModeEnabled = getSettingValue('maintenance_mode_enabled', false);
  const maintenanceMessage = getSettingValue('maintenance_message', 'We are currently performing maintenance. Please check back soon.');

  // App Version Control
  const minAppVersion = getSettingValue('min_app_version', '1.0.0');
  const forceUpdateEnabled = getSettingValue('force_update_enabled', false);
  const forceUpdateMessage = getSettingValue('force_update_message', 'Please update the app to continue using Passpro.');
  const forceUpdateUrl = getSettingValue('force_update_url', '');

  // Platform Settings
  const commissionRate = getSettingValue('commission_rate', 5);

  // Feature Flags
  const featureWalletEnabled = getSettingValue('feature_wallet_enabled', true);
  const featurePointsEnabled = getSettingValue('feature_points_enabled', true);
  const featureCommunitiesEnabled = getSettingValue('feature_communities_enabled', true);
  const featureMessagingEnabled = getSettingValue('feature_messaging_enabled', true);
  const featureFollowEnabled = getSettingValue('feature_follow_enabled', true);
  const featureAirtimeDataEnabled = getSettingValue('feature_airtime_data_enabled', true);

  const handleToggle = async (key: string, currentValue: boolean) => {
    try {
      setErrorMessage(null);
      setSuccessMessage(null);
      await handleUpdateSetting(key, !currentValue);
      setSuccessMessage('Setting updated successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || 'Failed to update setting');
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  const handleTextChange = async (key: string, value: string) => {
    try {
      setErrorMessage(null);
      setSuccessMessage(null);
      await handleUpdateSetting(key, value);
      setSuccessMessage('Setting updated successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || 'Failed to update setting');
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  const handleNumberChange = async (key: string, value: number) => {
    if (value < 0) return;
    try {
      setErrorMessage(null);
      setSuccessMessage(null);
      await handleUpdateSetting(key, value);
      setSuccessMessage('Setting updated successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || 'Failed to update setting');
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Platform Configuration</h2>
        <p className="mt-1 text-sm text-gray-500">Configure platform-wide settings and feature flags</p>
      </div>

      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {errorMessage}
        </div>
      )}

      {/* Maintenance Mode */}
      <div className="border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Maintenance Mode</h3>
            <p className="text-sm text-gray-500 mt-1">
              Enable maintenance mode to temporarily disable the platform
            </p>
          </div>
          <button
            onClick={() => handleToggle('maintenance_mode_enabled', maintenanceModeEnabled)}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              maintenanceModeEnabled ? 'bg-red-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                maintenanceModeEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {maintenanceModeEnabled && (
          <div className="mt-4">
            <label htmlFor="maintenance_message" className="block text-sm font-medium text-gray-700 mb-1">
              Maintenance Message
            </label>
            <textarea
              id="maintenance_message"
              rows={3}
              value={maintenanceMessage}
              onChange={(e) => handleTextChange('maintenance_message', e.target.value)}
              onBlur={(e) => handleTextChange('maintenance_message', e.target.value)}
              disabled={isLoading}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
          </div>
        )}
      </div>

      {/* App Version Control */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">App Version Control</h3>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="min_app_version" className="block text-sm font-medium text-gray-700 mb-1">
              Minimum Required Version
            </label>
            <input
              type="text"
              id="min_app_version"
              value={minAppVersion}
              onChange={(e) => handleTextChange('min_app_version', e.target.value)}
              onBlur={(e) => handleTextChange('min_app_version', e.target.value)}
              disabled={isLoading}
              placeholder="1.0.0"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
            <p className="mt-1 text-xs text-gray-500">
              Users below this version will be prompted to update
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Force Update
              </label>
              <p className="text-sm text-gray-500 mt-1">
                Require users to update before using the app
              </p>
            </div>
            <button
              onClick={() => handleToggle('force_update_enabled', forceUpdateEnabled)}
              disabled={isLoading}
              className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                forceUpdateEnabled ? 'bg-blue-600' : 'bg-gray-200'
              } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  forceUpdateEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {forceUpdateEnabled && (
            <div className="space-y-4">
              <div>
                <label htmlFor="force_update_message" className="block text-sm font-medium text-gray-700 mb-1">
                  Update Message
                </label>
                <textarea
                  id="force_update_message"
                  rows={2}
                  value={forceUpdateMessage}
                  onChange={(e) => handleTextChange('force_update_message', e.target.value)}
                  onBlur={(e) => handleTextChange('force_update_message', e.target.value)}
                  disabled={isLoading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>

              <div>
                <label htmlFor="force_update_url" className="block text-sm font-medium text-gray-700 mb-1">
                  Update URL
                </label>
                <input
                  type="url"
                  id="force_update_url"
                  value={forceUpdateUrl}
                  onChange={(e) => handleTextChange('force_update_url', e.target.value)}
                  onBlur={(e) => handleTextChange('force_update_url', e.target.value)}
                  disabled={isLoading}
                  placeholder="https://apps.apple.com/... or https://play.google.com/..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Feature Flags */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Feature Flags</h3>
        <p className="text-sm text-gray-500 mb-4">
          Enable or disable features across the platform
        </p>
        
        <div className="space-y-4">
          {[
            { key: 'feature_wallet_enabled', label: 'Wallet', value: featureWalletEnabled },
            { key: 'feature_points_enabled', label: 'Points & Rewards', value: featurePointsEnabled },
            { key: 'feature_communities_enabled', label: 'Communities', value: featureCommunitiesEnabled },
            { key: 'feature_messaging_enabled', label: 'Messaging', value: featureMessagingEnabled },
            { key: 'feature_follow_enabled', label: 'Follow System', value: featureFollowEnabled },
            { key: 'feature_airtime_data_enabled', label: 'Airtime & Data', value: featureAirtimeDataEnabled },
          ].map((feature) => (
            <div key={feature.key} className="flex items-center justify-between py-2">
              <span className="text-sm font-medium text-gray-700">{feature.label}</span>
              <button
                onClick={() => handleToggle(feature.key, feature.value)}
                disabled={isLoading}
                className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  feature.value ? 'bg-blue-600' : 'bg-gray-200'
                } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    feature.value ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Platform Settings */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Platform Settings</h3>
        
        <div>
          <label htmlFor="commission_rate" className="block text-sm font-medium text-gray-700 mb-1">
            Commission Rate (%)
          </label>
          <div className="flex items-center space-x-3">
            <input
              type="number"
              id="commission_rate"
              min="0"
              max="100"
              step="0.1"
              value={commissionRate}
              onChange={(e) => {
                const value = parseFloat(e.target.value) || 0;
                handleNumberChange('commission_rate', value);
              }}
              disabled={isLoading}
              className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
            <span className="text-sm text-gray-500">%</span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Platform commission rate for ticket sales
          </p>
        </div>
      </div>
    </div>
  );
}

