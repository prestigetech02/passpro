'use client';

import { useState } from 'react';
import Image from 'next/image';
import api from '@/lib/api';

interface BannerSectionProps {
  bannerNumber: number;
  getSettingValue: (key: string, defaultValue?: any) => any;
  handleUpdateSetting: (key: string, value: string | number | boolean) => Promise<void>;
  isLoading: boolean;
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export default function BannerSection({
  bannerNumber,
  getSettingValue,
  handleUpdateSetting,
  isLoading,
  onSuccess,
  onError,
}: BannerSectionProps) {
  const enabled = getSettingValue(`banner_${bannerNumber}_enabled`, false);
  const imageUrl = getSettingValue(`banner_${bannerNumber}_image_url`, '');
  const linkUrl = getSettingValue(`banner_${bannerNumber}_link_url`, '');
  const startDate = getSettingValue(`banner_${bannerNumber}_start_date`, '');
  const endDate = getSettingValue(`banner_${bannerNumber}_end_date`, '');

  const handleToggle = async (currentValue: boolean) => {
    try {
      await handleUpdateSetting(`banner_${bannerNumber}_enabled`, !currentValue);
      onSuccess?.();
    } catch (error: any) {
      onError?.(error?.response?.data?.message || 'Failed to update setting');
    }
  };

  const handleTextChange = async (key: string, value: string) => {
    try {
      await handleUpdateSetting(key, value);
      onSuccess?.();
    } catch (error: any) {
      onError?.(error?.response?.data?.message || 'Failed to update setting');
    }
  };

  const handleImageUpload = async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await api.post('/admin/settings/upload-image', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      await handleUpdateSetting(`banner_${bannerNumber}_image_url`, response.data.data.url);
      onSuccess?.();
    } catch (error: any) {
      onError?.(error?.response?.data?.message || error.message || 'Failed to upload image');
    }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-medium text-gray-900">Ad Banner {bannerNumber}</h3>
          <p className="text-sm text-gray-500 mt-1">
            Upload and configure banner {bannerNumber} for the carousel
          </p>
        </div>
        <button
          onClick={() => handleToggle(enabled)}
          disabled={isLoading}
          className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
            enabled ? 'bg-blue-600' : 'bg-gray-200'
          } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
              enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      {enabled && (
        <div className="mt-4 space-y-4">
          <div>
            <label
              htmlFor={`banner_${bannerNumber}_image`}
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Banner Image
            </label>
            <div className="mt-1 space-y-3">
              {/* Image Preview */}
              {imageUrl && (
                <div className="relative w-full h-48 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                  <Image
                    src={imageUrl}
                    alt={`Banner ${bannerNumber} preview`}
                    fill
                    className="object-contain"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </div>
              )}

              {/* Upload Button */}
              <div className="flex items-center space-x-3">
                <label
                  htmlFor={`banner_${bannerNumber}_image`}
                  className="flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                    />
                  </svg>
                  {imageUrl ? 'Change Image' : 'Upload Image'}
                </label>
                <input
                  type="file"
                  id={`banner_${bannerNumber}_image`}
                  accept="image/*"
                  className="hidden"
                  disabled={isLoading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleImageUpload(file);
                    }
                  }}
                />
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => handleTextChange(`banner_${bannerNumber}_image_url`, '')}
                    disabled={isLoading}
                    className="px-4 py-2 border border-red-300 rounded-md shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Remove
                  </button>
                )}
              </div>

              {/* Manual URL Input (Alternative) */}
              <div>
                <label
                  htmlFor={`banner_${bannerNumber}_image_url`}
                  className="block text-xs font-medium text-gray-500 mb-1"
                >
                  Or enter image URL manually
                </label>
                <input
                  type="url"
                  id={`banner_${bannerNumber}_image_url`}
                  value={imageUrl}
                  onChange={(e) => handleTextChange(`banner_${bannerNumber}_image_url`, e.target.value)}
                  onBlur={(e) => handleTextChange(`banner_${bannerNumber}_image_url`, e.target.value)}
                  disabled={isLoading}
                  placeholder="https://example.com/banner.jpg"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
              <p className="text-xs text-gray-500">
                Recommended size: 1300x520px. Max file size: 5MB
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor={`banner_${bannerNumber}_link_url`}
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Link URL
            </label>
            <input
              type="url"
              id={`banner_${bannerNumber}_link_url`}
              value={linkUrl}
              onChange={(e) => handleTextChange(`banner_${bannerNumber}_link_url`, e.target.value)}
              onBlur={(e) => handleTextChange(`banner_${bannerNumber}_link_url`, e.target.value)}
              disabled={isLoading}
              placeholder="https://example.com or event ID"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            />
            <p className="mt-1 text-xs text-gray-500">
              URL to navigate when banner is clicked (can be event ID or external URL)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor={`banner_${bannerNumber}_start_date`}
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Start Date
              </label>
              <input
                type="datetime-local"
                id={`banner_${bannerNumber}_start_date`}
                value={startDate ? startDate.substring(0, 16) : ''}
                onChange={(e) => {
                  const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                  handleTextChange(`banner_${bannerNumber}_start_date`, value);
                }}
                disabled={isLoading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              />
            </div>

            <div>
              <label
                htmlFor={`banner_${bannerNumber}_end_date`}
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                End Date
              </label>
              <input
                type="datetime-local"
                id={`banner_${bannerNumber}_end_date`}
                value={endDate ? endDate.substring(0, 16) : ''}
                onChange={(e) => {
                  const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                  handleTextChange(`banner_${bannerNumber}_end_date`, value);
                }}
                disabled={isLoading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

