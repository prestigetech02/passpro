'use client';

import { useState } from 'react';

interface PointsRewardsSectionProps {
  getSettingValue: (key: string, defaultValue?: any) => any;
  handleUpdateSetting: (key: string, value: string | number | boolean) => Promise<void>;
  isLoading: boolean;
}

export default function PointsRewardsSection({
  getSettingValue,
  handleUpdateSetting,
  isLoading,
}: PointsRewardsSectionProps) {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const signupBonusEnabled = getSettingValue('signup_bonus_enabled', false);
  const signupBonusAmount = getSettingValue('signup_bonus_amount', 100);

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

  const handleAmountChange = async (key: string, value: number) => {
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
        <h2 className="text-2xl font-semibold text-gray-900">Points & Rewards</h2>
        <p className="mt-1 text-sm text-gray-500">Configure points and rewards system settings</p>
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

      {/* Signup Bonus */}
      <div className="border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Signup Bonus</h3>
            <p className="text-sm text-gray-500 mt-1">
              Award points to new users when they register
            </p>
          </div>
          <button
            onClick={() => handleToggle('signup_bonus_enabled', signupBonusEnabled)}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              signupBonusEnabled ? 'bg-blue-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                signupBonusEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {signupBonusEnabled && (
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="signup_bonus_amount" className="block text-sm font-medium text-gray-700 mb-1">
                Bonus Amount (Points)
              </label>
              <div className="flex items-center space-x-3">
                <input
                  type="number"
                  id="signup_bonus_amount"
                  min="0"
                  value={signupBonusAmount}
                  onChange={(e) => {
                    const value = parseInt(e.target.value) || 0;
                    handleAmountChange('signup_bonus_amount', value);
                  }}
                  disabled={isLoading}
                  className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
                <span className="text-sm text-gray-500">points</span>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Points awarded to new users upon registration
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Future Settings Placeholder */}
      <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Additional Settings</h3>
        <p className="text-sm text-gray-500">
          More points and rewards settings will be available in future updates:
        </p>
        <ul className="mt-2 text-sm text-gray-500 list-disc list-inside space-y-1">
          <li>Points per ticket purchase multiplier</li>
          <li>Points expiration period</li>
          <li>Referral bonus configuration</li>
          <li>Check-in bonus settings</li>
          <li>Points redemption discount percentage</li>
        </ul>
      </div>
    </div>
  );
}

