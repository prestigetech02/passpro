'use client';

import { useState } from 'react';

interface WalletPaymentsSectionProps {
  getSettingValue: (key: string, defaultValue?: any) => any;
  handleUpdateSetting: (key: string, value: string | number | boolean) => Promise<void>;
  isLoading: boolean;
}

export default function WalletPaymentsSection({
  getSettingValue,
  handleUpdateSetting,
  isLoading,
}: WalletPaymentsSectionProps) {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const minWithdrawalAmount = getSettingValue('min_withdrawal_amount', 1000);
  const withdrawalFeePercentage = getSettingValue('withdrawal_fee_percentage', 2);
  const currency = getSettingValue('currency', 'NGN');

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">Wallet & Payments</h2>
        <p className="mt-1 text-sm text-gray-500">Configure wallet and payment settings</p>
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

      {/* Withdrawal Settings */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Withdrawal Settings</h3>
        
        <div className="space-y-4">
          <div>
            <label htmlFor="min_withdrawal_amount" className="block text-sm font-medium text-gray-700 mb-1">
              Minimum Withdrawal Amount
            </label>
            <div className="flex items-center space-x-3">
              <input
                type="number"
                id="min_withdrawal_amount"
                min="0"
                step="0.01"
                value={minWithdrawalAmount}
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 0;
                  handleNumberChange('min_withdrawal_amount', value);
                }}
                disabled={isLoading}
                className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              />
              <span className="text-sm text-gray-500">{currency}</span>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Minimum amount users can withdraw from their wallet
            </p>
          </div>

          <div>
            <label htmlFor="withdrawal_fee_percentage" className="block text-sm font-medium text-gray-700 mb-1">
              Withdrawal Fee Percentage
            </label>
            <div className="flex items-center space-x-3">
              <input
                type="number"
                id="withdrawal_fee_percentage"
                min="0"
                max="100"
                step="0.1"
                value={withdrawalFeePercentage}
                onChange={(e) => {
                  const value = parseFloat(e.target.value) || 0;
                  handleNumberChange('withdrawal_fee_percentage', value);
                }}
                disabled={isLoading}
                className="w-32 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              />
              <span className="text-sm text-gray-500">%</span>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              Percentage fee charged on withdrawals
            </p>
          </div>
        </div>
      </div>

      {/* Currency Settings */}
      <div className="border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Currency Settings</h3>
        
        <div>
          <label htmlFor="currency" className="block text-sm font-medium text-gray-700 mb-1">
            Default Currency
          </label>
          <select
            id="currency"
            value={currency}
            onChange={(e) => handleTextChange('currency', e.target.value)}
            disabled={isLoading}
            className="w-40 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
          >
            <option value="NGN">NGN - Nigerian Naira</option>
            <option value="USD">USD - US Dollar</option>
            <option value="GBP">GBP - British Pound</option>
            <option value="EUR">EUR - Euro</option>
            <option value="GHS">GHS - Ghanaian Cedi</option>
            <option value="KES">KES - Kenyan Shilling</option>
            <option value="ZAR">ZAR - South African Rand</option>
          </select>
          <p className="mt-1 text-xs text-gray-500">
            Default currency for the platform
          </p>
        </div>
      </div>

      {/* Future Settings Placeholder */}
      <div className="border border-gray-200 rounded-lg p-6 bg-gray-50">
        <h3 className="text-lg font-medium text-gray-900 mb-2">Additional Settings</h3>
        <p className="text-sm text-gray-500">
          More wallet and payment settings will be available in future updates:
        </p>
        <ul className="mt-2 text-sm text-gray-500 list-disc list-inside space-y-1">
          <li>Payment provider configuration (Paystack, Flutterwave)</li>
          <li>Payment method preferences</li>
          <li>Transaction fee settings</li>
          <li>Wallet limits and restrictions</li>
        </ul>
      </div>
    </div>
  );
}

