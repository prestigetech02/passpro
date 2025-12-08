'use client';

import { useState } from 'react';
import Image from 'next/image';
import api from '@/lib/api';
import BannerSection from './BannerSection';

interface AppAdvertisementsSectionProps {
  getSettingValue: (key: string, defaultValue?: any) => any;
  handleUpdateSetting: (key: string, value: string | number | boolean) => Promise<void>;
  isLoading: boolean;
}

export default function AppAdvertisementsSection({
  getSettingValue,
  handleUpdateSetting,
  isLoading,
}: AppAdvertisementsSectionProps) {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Home Banner Settings
  const homeBannerEnabled = getSettingValue('home_banner_enabled', false);
  const homeBannerImageUrl = getSettingValue('home_banner_image_url', '');
  const homeBannerLinkUrl = getSettingValue('home_banner_link_url', '');
  const homeBannerStartDate = getSettingValue('home_banner_start_date', '');
  const homeBannerEndDate = getSettingValue('home_banner_end_date', '');
  const homeBannerPosition = getSettingValue('home_banner_position', 'top');

  // Middle Banner Settings (after featured events)
  const middleBannerEnabled = getSettingValue('middle_banner_enabled', false);
  const middleBannerImageUrl = getSettingValue('middle_banner_image_url', '');
  const middleBannerLinkUrl = getSettingValue('middle_banner_link_url', '');
  const middleBannerStartDate = getSettingValue('middle_banner_start_date', '');
  const middleBannerEndDate = getSettingValue('middle_banner_end_date', '');
  const middleBannerPosition = getSettingValue('middle_banner_position', 'middle');

  // Event Detail Banner Settings
  const eventDetailBannerEnabled = getSettingValue('event_detail_banner_enabled', false);
  const eventDetailBannerImageUrl = getSettingValue('event_detail_banner_image_url', '');
  const eventDetailBannerLinkUrl = getSettingValue('event_detail_banner_link_url', '');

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

  const handleImageUpload = async (file: File, settingKey: string) => {
    try {
      setErrorMessage(null);
      setSuccessMessage(null);

      const formData = new FormData();
      formData.append('image', file);

      // Use the api instance from lib/api.ts which handles auth automatically
      const response = await api.post('/admin/settings/upload-image', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      // Update the setting with the uploaded image URL
      await handleUpdateSetting(settingKey, response.data.data.url);
      setSuccessMessage('Image uploaded and saved successfully!');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (error: any) {
      setErrorMessage(error?.response?.data?.message || error.message || 'Failed to upload image');
      setTimeout(() => setErrorMessage(null), 5000);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-gray-900">App Advertisements</h2>
        <p className="mt-1 text-sm text-gray-500">Manage banners and advertisements displayed in the mobile app</p>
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

      {/* Multiple Banners (1-5) */}
      <div className="space-y-6">
        {[1, 2, 3, 4, 5].map((bannerNum) => (
          <BannerSection
            key={bannerNum}
            bannerNumber={bannerNum}
            getSettingValue={getSettingValue}
            handleUpdateSetting={handleUpdateSetting}
            isLoading={isLoading}
            onSuccess={() => {
              setSuccessMessage('Banner updated successfully!');
              setTimeout(() => setSuccessMessage(null), 3000);
            }}
            onError={(error) => {
              setErrorMessage(error);
              setTimeout(() => setErrorMessage(null), 5000);
            }}
          />
        ))}
      </div>

      {/* Legacy Home Screen Banner (keeping for backward compatibility) */}
      <div className="border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Home Screen Banner</h3>
            <p className="text-sm text-gray-500 mt-1">
              Display a banner on the home screen of the mobile app
            </p>
          </div>
          <button
            onClick={() => handleToggle('home_banner_enabled', homeBannerEnabled)}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              homeBannerEnabled ? 'bg-blue-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                homeBannerEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {homeBannerEnabled && (
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="home_banner_image" className="block text-sm font-medium text-gray-700 mb-1">
                Banner Image
              </label>
              <div className="mt-1 space-y-3">
                {/* Image Preview */}
                {homeBannerImageUrl && (
                  <div className="relative w-full h-48 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                    <Image
                      src={homeBannerImageUrl}
                      alt="Banner preview"
                      fill
                      className="object-contain"
                      onError={(e) => {
                        // Hide image if it fails to load
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                )}

                {/* Upload Button */}
                <div className="flex items-center space-x-3">
                  <label
                    htmlFor="home_banner_image"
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
                    {homeBannerImageUrl ? 'Change Image' : 'Upload Image'}
                  </label>
                  <input
                    type="file"
                    id="home_banner_image"
                    accept="image/*"
                    className="hidden"
                    disabled={isLoading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleImageUpload(file, 'home_banner_image_url');
                      }
                    }}
                  />
                  {homeBannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleTextChange('home_banner_image_url', '')}
                      disabled={isLoading}
                      className="px-4 py-2 border border-red-300 rounded-md shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Manual URL Input (Alternative) */}
                <div>
                  <label htmlFor="home_banner_image_url" className="block text-xs font-medium text-gray-500 mb-1">
                    Or enter image URL manually
                  </label>
                  <input
                    type="url"
                    id="home_banner_image_url"
                    value={homeBannerImageUrl}
                    onChange={(e) => handleTextChange('home_banner_image_url', e.target.value)}
                    onBlur={(e) => handleTextChange('home_banner_image_url', e.target.value)}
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
              <label htmlFor="home_banner_link_url" className="block text-sm font-medium text-gray-700 mb-1">
                Link URL
              </label>
              <input
                type="url"
                id="home_banner_link_url"
                value={homeBannerLinkUrl}
                onChange={(e) => handleTextChange('home_banner_link_url', e.target.value)}
                onBlur={(e) => handleTextChange('home_banner_link_url', e.target.value)}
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
                <label htmlFor="home_banner_start_date" className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="datetime-local"
                  id="home_banner_start_date"
                  value={homeBannerStartDate ? homeBannerStartDate.substring(0, 16) : ''}
                  onChange={(e) => {
                    const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                    handleTextChange('home_banner_start_date', value);
                  }}
                  disabled={isLoading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>

              <div>
                <label htmlFor="home_banner_end_date" className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="datetime-local"
                  id="home_banner_end_date"
                  value={homeBannerEndDate ? homeBannerEndDate.substring(0, 16) : ''}
                  onChange={(e) => {
                    const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                    handleTextChange('home_banner_end_date', value);
                  }}
                  disabled={isLoading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="home_banner_position" className="block text-sm font-medium text-gray-700 mb-1">
                Position
              </label>
              <select
                id="home_banner_position"
                value={homeBannerPosition}
                onChange={(e) => handleTextChange('home_banner_position', e.target.value)}
                disabled={isLoading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="top">Top</option>
                <option value="middle">Middle</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Middle Banner (After Featured Events) */}
      <div className="border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Middle Banner</h3>
            <p className="text-sm text-gray-500 mt-1">
              Display a banner after the featured events section on the home screen
            </p>
          </div>
          <button
            onClick={() => handleToggle('middle_banner_enabled', middleBannerEnabled)}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              middleBannerEnabled ? 'bg-blue-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                middleBannerEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {middleBannerEnabled && (
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="middle_banner_image" className="block text-sm font-medium text-gray-700 mb-1">
                Banner Image
              </label>
              <div className="mt-1 space-y-3">
                {/* Image Preview */}
                {middleBannerImageUrl && (
                  <div className="relative w-full h-48 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                    <Image
                      src={middleBannerImageUrl}
                      alt="Banner preview"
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
                    htmlFor="middle_banner_image"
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
                    {middleBannerImageUrl ? 'Change Image' : 'Upload Image'}
                  </label>
                  <input
                    type="file"
                    id="middle_banner_image"
                    accept="image/*"
                    className="hidden"
                    disabled={isLoading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleImageUpload(file, 'middle_banner_image_url');
                      }
                    }}
                  />
                  {middleBannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleTextChange('middle_banner_image_url', '')}
                      disabled={isLoading}
                      className="px-4 py-2 border border-red-300 rounded-md shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Manual URL Input (Alternative) */}
                <div>
                  <label htmlFor="middle_banner_image_url" className="block text-xs font-medium text-gray-500 mb-1">
                    Or enter image URL manually
                  </label>
                  <input
                    type="url"
                    id="middle_banner_image_url"
                    value={middleBannerImageUrl}
                    onChange={(e) => handleTextChange('middle_banner_image_url', e.target.value)}
                    onBlur={(e) => handleTextChange('middle_banner_image_url', e.target.value)}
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
              <label htmlFor="middle_banner_link_url" className="block text-sm font-medium text-gray-700 mb-1">
                Link URL
              </label>
              <input
                type="url"
                id="middle_banner_link_url"
                value={middleBannerLinkUrl}
                onChange={(e) => handleTextChange('middle_banner_link_url', e.target.value)}
                onBlur={(e) => handleTextChange('middle_banner_link_url', e.target.value)}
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
                <label htmlFor="middle_banner_start_date" className="block text-sm font-medium text-gray-700 mb-1">
                  Start Date
                </label>
                <input
                  type="datetime-local"
                  id="middle_banner_start_date"
                  value={middleBannerStartDate ? middleBannerStartDate.substring(0, 16) : ''}
                  onChange={(e) => {
                    const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                    handleTextChange('middle_banner_start_date', value);
                  }}
                  disabled={isLoading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>

              <div>
                <label htmlFor="middle_banner_end_date" className="block text-sm font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="datetime-local"
                  id="middle_banner_end_date"
                  value={middleBannerEndDate ? middleBannerEndDate.substring(0, 16) : ''}
                  onChange={(e) => {
                    const value = e.target.value ? new Date(e.target.value).toISOString() : '';
                    handleTextChange('middle_banner_end_date', value);
                  }}
                  disabled={isLoading}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="middle_banner_position" className="block text-sm font-medium text-gray-700 mb-1">
                Position
              </label>
              <select
                id="middle_banner_position"
                value={middleBannerPosition}
                onChange={(e) => handleTextChange('middle_banner_position', e.target.value)}
                disabled={isLoading}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="top">Top</option>
                <option value="middle">Middle</option>
                <option value="bottom">Bottom</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Event Detail Page Banner */}
      <div className="border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-medium text-gray-900">Event Detail Page Banner</h3>
            <p className="text-sm text-gray-500 mt-1">
              Display a banner on event detail pages
            </p>
          </div>
          <button
            onClick={() => handleToggle('event_detail_banner_enabled', eventDetailBannerEnabled)}
            disabled={isLoading}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
              eventDetailBannerEnabled ? 'bg-blue-600' : 'bg-gray-200'
            } ${isLoading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                eventDetailBannerEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {eventDetailBannerEnabled && (
          <div className="mt-4 space-y-4">
            <div>
              <label htmlFor="event_detail_banner_image" className="block text-sm font-medium text-gray-700 mb-1">
                Banner Image
              </label>
              <div className="mt-1 space-y-3">
                {/* Image Preview */}
                {eventDetailBannerImageUrl && (
                  <div className="relative w-full h-48 rounded-lg border border-gray-200 overflow-hidden bg-gray-50">
                    <Image
                      src={eventDetailBannerImageUrl}
                      alt="Banner preview"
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
                    htmlFor="event_detail_banner_image"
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
                    {eventDetailBannerImageUrl ? 'Change Image' : 'Upload Image'}
                  </label>
                  <input
                    type="file"
                    id="event_detail_banner_image"
                    accept="image/*"
                    className="hidden"
                    disabled={isLoading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleImageUpload(file, 'event_detail_banner_image_url');
                      }
                    }}
                  />
                  {eventDetailBannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleTextChange('event_detail_banner_image_url', '')}
                      disabled={isLoading}
                      className="px-4 py-2 border border-red-300 rounded-md shadow-sm text-sm font-medium text-red-700 bg-white hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Manual URL Input (Alternative) */}
                <div>
                  <label htmlFor="event_detail_banner_image_url" className="block text-xs font-medium text-gray-500 mb-1">
                    Or enter image URL manually
                  </label>
                  <input
                    type="url"
                    id="event_detail_banner_image_url"
                    value={eventDetailBannerImageUrl}
                    onChange={(e) => handleTextChange('event_detail_banner_image_url', e.target.value)}
                    onBlur={(e) => handleTextChange('event_detail_banner_image_url', e.target.value)}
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
              <label htmlFor="event_detail_banner_link_url" className="block text-sm font-medium text-gray-700 mb-1">
                Link URL
              </label>
              <input
                type="url"
                id="event_detail_banner_link_url"
                value={eventDetailBannerLinkUrl}
                onChange={(e) => handleTextChange('event_detail_banner_link_url', e.target.value)}
                onBlur={(e) => handleTextChange('event_detail_banner_link_url', e.target.value)}
                disabled={isLoading}
                placeholder="https://example.com or event ID"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

