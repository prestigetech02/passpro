'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';
import Image from 'next/image';

interface Category {
  id: string;
  name: string;
  description?: string;
}

interface PromotionPlan {
  id: string;
  name: string;
  duration_days: number;
  amount: number;
  description?: string;
}

const eventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters').max(255, 'Title must be less than 255 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  venue: z.string().min(1, 'Venue is required'),
  location_address: z.string().min(1, 'Address is required'),
  location_city: z.string().min(1, 'City is required'),
  location_state: z.string().min(1, 'State is required'),
  location_country: z.string().min(1, 'Country is required'),
  location_latitude: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= -90 && num <= 90;
  }, 'Valid latitude is required (-90 to 90)'),
  location_longitude: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= -180 && num <= 180;
  }, 'Valid longitude is required (-180 to 180)'),
  start_date: z.string().min(1, 'Start date is required'),
  start_time: z.string().min(1, 'Start time is required'),
  end_date: z.string().min(1, 'End date is required'),
  end_time: z.string().min(1, 'End time is required'),
  category_id: z.string().min(1, 'Category is required'),
  tags: z.string().optional(),
  commission_paid_by: z.enum(['attendee', 'organizer']).optional(),
  status: z.enum(['draft', 'published']).optional(),
  is_featured: z.boolean().optional(),
  promotion_plan_id: z.string().optional(),
}).refine((data) => {
  // If is_featured is true, promotion_plan_id must be provided
  // Feature and promotion are complementary - you need a promotion plan to feature
  if (data.is_featured && !data.promotion_plan_id) {
    return false;
  }
  return true;
}, {
  message: 'Please select a promotion plan to feature this event',
  path: ['promotion_plan_id'],
}).refine((data) => {
  const startDateTime = new Date(`${data.start_date}T${data.start_time}`);
  const endDateTime = new Date(`${data.end_date}T${data.end_time}`);
  return endDateTime > startDateTime;
}, {
  message: 'End date/time must be after start date/time',
  path: ['end_date'],
});

type EventFormData = z.infer<typeof eventSchema>;

// Country to States mapping - Only Nigeria, Ghana, South Africa, and Kenya
const COUNTRY_STATES: Record<string, string[]> = {
  'Nigeria': [
    'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa',
    'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti',
    'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina',
    'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo',
    'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
  ],
  'Ghana': [
    'Ashanti', 'Brong Ahafo', 'Central', 'Eastern', 'Greater Accra',
    'Northern', 'Upper East', 'Upper West', 'Volta', 'Western'
  ],
  'South Africa': [
    'Eastern Cape', 'Free State', 'Gauteng', 'KwaZulu-Natal', 'Limpopo',
    'Mpumalanga', 'Northern Cape', 'North West', 'Western Cape'
  ],
  'Kenya': [
    'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu',
    'Garissa', 'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho',
    'Kiambu', 'Kilifi', 'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale',
    'Laikipia', 'Lamu', 'Machakos', 'Makueni', 'Mandera', 'Marsabit',
    'Meru', 'Migori', 'Mombasa', 'Murang\'a', 'Nairobi', 'Nakuru',
    'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri', 'Samburu', 'Siaya',
    'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia', 'Turkana',
    'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
  ],
};

const AVAILABLE_COUNTRIES = Object.keys(COUNTRY_STATES);

export default function AddEventPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  // Fetch categories
  const { data: categories, isLoading: categoriesLoading } = useQuery<Category[]>(
    'categories',
    async () => {
      const response = await api.get('/categories');
      return response.data.data || [];
    }
  );

  // Fetch promotion plans
  const { data: promotionPlans, isLoading: promotionPlansLoading } = useQuery<PromotionPlan[]>(
    'promotion-plans',
    async () => {
      const response = await api.get('/promotion-plans', { params: { active_only: 'true' } });
      return response.data.data || [];
    }
  );

  // Create event mutation
  const createMutation = useMutation(
    async (data: { formData: EventFormData; image?: File }) => {
      const formData = new FormData();
      
      // Combine date and time
      const startDateTime = new Date(`${data.formData.start_date}T${data.formData.start_time}`).toISOString();
      const endDateTime = new Date(`${data.formData.end_date}T${data.formData.end_time}`).toISOString();

      formData.append('title', data.formData.title);
      formData.append('description', data.formData.description);
      formData.append('venue', data.formData.venue);
      formData.append('location[address]', data.formData.location_address);
      formData.append('location[city]', data.formData.location_city);
      formData.append('location[state]', data.formData.location_state);
      formData.append('location[country]', data.formData.location_country);
      formData.append('location[latitude]', parseFloat(data.formData.location_latitude).toString());
      formData.append('location[longitude]', parseFloat(data.formData.location_longitude).toString());
      formData.append('start_date', startDateTime);
      formData.append('end_date', endDateTime);
      formData.append('category_id', data.formData.category_id);
      
      if (data.formData.tags) {
        const tagsArray = data.formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0);
        formData.append('tags', JSON.stringify(tagsArray));
      }
      
      if (data.formData.commission_paid_by) {
        formData.append('commission_paid_by', data.formData.commission_paid_by);
      }
      
      if (data.formData.status) {
        formData.append('status', data.formData.status);
      }

      // If promotion plan is selected, automatically feature the event
      if (data.formData.promotion_plan_id) {
        formData.append('is_featured', 'true');
        formData.append('promotion_plan', data.formData.promotion_plan_id);
      } else if (data.formData.is_featured) {
        // If featured is checked but no plan selected, still set is_featured
        formData.append('is_featured', 'true');
      }

      if (data.image) {
        formData.append('cover_image', data.image);
      }

      const response = await api.post('/events', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setUploadProgress(percentCompleted);
          }
        },
      });
      return response.data;
    },
    {
      onSuccess: async (data) => {
        const eventId = data.data.id;
        const promotionPlanId = watch('promotion_plan_id');
        
        // If promotion plan is selected, activate it (this will also set is_featured)
        if (promotionPlanId) {
          try {
            // For admin, we'll try to activate with wallet payment (or gateway if needed)
            // In a real scenario, admin might have special privileges
            await api.post('/promotion-plans/activate', {
              eventId,
              promotionPlanId,
              paymentMethod: 'wallet', // Try wallet first, admin might have sufficient balance
            });
          } catch (error: any) {
            // If activation fails (e.g., insufficient wallet balance), just set is_featured
            // Admin can activate promotion later if needed
            console.error('Failed to activate promotion plan:', error);
            try {
              await api.put(`/events/${eventId}`, { is_featured: true });
            } catch (updateError) {
              console.error('Failed to set featured status:', updateError);
            }
          }
        } else if (watch('is_featured')) {
          // If just featured without promotion plan, set is_featured directly
          try {
            await api.put(`/events/${eventId}`, { is_featured: true });
          } catch (error) {
            console.error('Failed to set featured status:', error);
          }
        }
        
        queryClient.invalidateQueries('events');
        router.push(`/events/${eventId}/tickets/new`);
      },
      onError: () => {
        setUploadProgress(0);
      },
    }
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<EventFormData>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      commission_paid_by: 'attendee',
      status: 'draft',
      is_featured: false,
    },
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
      }
      // Validate file size (5MB)
      if (file.size > 5 * 1024 * 1024) {
        alert('Image size must be less than 5MB');
        return;
      }
      setSelectedImage(file);
      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
  };

  const handleGeocodeAddress = async () => {
    const address = watch('location_address');
    const city = watch('location_city');
    const state = watch('location_state');
    const country = watch('location_country');
    const venue = watch('venue');

    // Build full address
    let fullAddress = '';
    if (address) {
      fullAddress = state 
        ? `${address}, ${city}, ${state}, ${country}`
        : `${address}, ${city}, ${country}`;
    } else if (venue) {
      fullAddress = state
        ? `${venue}, ${city}, ${state}, ${country}`
        : `${venue}, ${city}, ${country}`;
    } else {
      fullAddress = state
        ? `${city}, ${state}, ${country}`
        : `${city}, ${country}`;
    }

    if (!city || !country) {
      setGeocodeError('Please fill in at least City and Country');
      return;
    }

    setIsGeocoding(true);
    setGeocodeError(null);

    try {
      const encodedAddress = encodeURIComponent(fullAddress);
      // Using Nominatim (OpenStreetMap) for free geocoding
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodedAddress}&format=json&limit=1&addressdetails=1`,
        {
          headers: {
            'User-Agent': 'Passpro Admin Panel',
            'Accept': 'application/json',
          },
        }
      );

      if (!response.ok) {
        throw new Error('Geocoding service unavailable');
      }

      const data = await response.json();

      if (data && data.length > 0 && data[0].lat && data[0].lon) {
        const lat = parseFloat(data[0].lat);
        const lon = parseFloat(data[0].lon);

        if (!isNaN(lat) && !isNaN(lon)) {
          setValue('location_latitude', lat.toString());
          setValue('location_longitude', lon.toString());
          setGeocodeError(null);
        } else {
          throw new Error('Invalid coordinates received');
        }
      } else {
        throw new Error('Address not found. Please try a more specific address.');
      }
    } catch (error: any) {
      setGeocodeError(error.message || 'Failed to get coordinates. Please enter them manually.');
    } finally {
      setIsGeocoding(false);
    }
  };

  const onSubmit = (data: EventFormData) => {
    createMutation.mutate({ formData: data, image: selectedImage || undefined });
  };

  // Get today's date in YYYY-MM-DD format for date inputs
  const today = new Date().toISOString().split('T')[0];

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add New Event</h1>
          <p className="text-sm text-gray-600 mt-1">Create a new event for the platform</p>
        </div>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          {/* Basic Information */}
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
          
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Event Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('title')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.title ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Enter event title"
              />
              {errors.title && (
                <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                {...register('description')}
                rows={5}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.description ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Enter event description (minimum 10 characters)"
              />
              {errors.description && (
                <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
              )}
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                {...register('category_id')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.category_id ? 'border-red-300' : 'border-gray-300'
                }`}
                disabled={categoriesLoading}
              >
                <option value="">Select a category</option>
                {categories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {errors.category_id && (
                <p className="mt-1 text-sm text-red-600">{errors.category_id.message}</p>
              )}
            </div>

            {/* Tags */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                {...register('tags')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="e.g., music, concert, live"
              />
              <p className="mt-1 text-xs text-gray-500">Separate multiple tags with commas</p>
            </div>
          </div>
        </div>

        {/* Date & Time */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Date & Time</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('start_date')}
                min={today}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.start_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.start_date && (
                <p className="mt-1 text-sm text-red-600">{errors.start_date.message}</p>
              )}
            </div>

            {/* Start Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...register('start_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.start_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.start_time && (
                <p className="mt-1 text-sm text-red-600">{errors.start_time.message}</p>
              )}
            </div>

            {/* End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('end_date')}
                min={today}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.end_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.end_date && (
                <p className="mt-1 text-sm text-red-600">{errors.end_date.message}</p>
              )}
            </div>

            {/* End Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...register('end_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.end_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.end_time && (
                <p className="mt-1 text-sm text-red-600">{errors.end_time.message}</p>
              )}
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Location</h2>
          
          <div className="space-y-4">
            {/* Venue */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Venue Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('venue')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.venue ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="e.g., National Stadium"
              />
              {errors.venue && (
                <p className="mt-1 text-sm text-red-600">{errors.venue.message}</p>
              )}
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('location_address')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.location_address ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="Street address"
              />
              {errors.location_address && (
                <p className="mt-1 text-sm text-red-600">{errors.location_address.message}</p>
              )}
            </div>

            {/* City, State, Country */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('location_city')}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    errors.location_city ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="City"
                />
                {errors.location_city && (
                  <p className="mt-1 text-sm text-red-600">{errors.location_city.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Country <span className="text-red-500">*</span>
                </label>
                <select
                  {...register('location_country')}
                  onChange={(e) => {
                    register('location_country').onChange(e);
                    // Reset state when country changes
                    setValue('location_state', '');
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    errors.location_country ? 'border-red-300' : 'border-gray-300'
                  }`}
                >
                  <option value="">Select a country</option>
                  {AVAILABLE_COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
                {errors.location_country && (
                  <p className="mt-1 text-sm text-red-600">{errors.location_country.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  State <span className="text-red-500">*</span>
                </label>
                <select
                  {...register('location_state')}
                  disabled={!watch('location_country') || !COUNTRY_STATES[watch('location_country')]}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    errors.location_state ? 'border-red-300' : 'border-gray-300'
                  } ${!watch('location_country') || !COUNTRY_STATES[watch('location_country')] ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                >
                  <option value="">
                    {!watch('location_country') 
                      ? 'Select country first' 
                      : 'Select a state'}
                  </option>
                  {watch('location_country') && COUNTRY_STATES[watch('location_country')]?.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
                {errors.location_state && (
                  <p className="mt-1 text-sm text-red-600">{errors.location_state.message}</p>
                )}
              </div>
            </div>

            {/* Latitude & Longitude */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Coordinates <span className="text-red-500">*</span>
                </label>
                <button
                  type="button"
                  onClick={handleGeocodeAddress}
                  disabled={isGeocoding}
                  className="px-3 py-1.5 text-xs font-medium text-passpro-orange-600 bg-passpro-orange-50 border border-passpro-orange-200 rounded-lg hover:bg-passpro-orange-100 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                >
                  {isGeocoding ? (
                    <>
                      <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-passpro-orange-600"></div>
                      Getting...
                    </>
                  ) : (
                    <>
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Get from Address
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Fill in the address fields above, then click "Get from Address" to automatically get coordinates
              </p>
              {geocodeError && (
                <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                  {geocodeError}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Latitude
                  </label>
                  <input
                    type="text"
                    {...register('location_latitude')}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                      errors.location_latitude ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="e.g., 6.5244"
                  />
                  {errors.location_latitude && (
                    <p className="mt-1 text-sm text-red-600">{errors.location_latitude.message}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Longitude
                  </label>
                  <input
                    type="text"
                    {...register('location_longitude')}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                      errors.location_longitude ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="e.g., 3.3792"
                  />
                  {errors.location_longitude && (
                    <p className="mt-1 text-sm text-red-600">{errors.location_longitude.message}</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Cover Image */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Cover Image</h2>
          
          <div className="space-y-4">
            {imagePreview ? (
              <div className="relative">
                <div className="relative w-full h-64 rounded-lg overflow-hidden border border-gray-300">
                  <Image
                    src={imagePreview}
                    alt="Preview"
                    fill
                    className="object-cover"
                  />
                </div>
                <button
                  type="button"
                  onClick={removeImage}
                  className="mt-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                >
                  Remove Image
                </button>
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Upload Cover Image
                </label>
                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:border-gray-400 transition-colors">
                  <div className="space-y-1 text-center">
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      stroke="currentColor"
                      fill="none"
                      viewBox="0 0 48 48"
                    >
                      <path
                        d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-4h12m-6-4v12m0 0v-12m0 12h-12"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div className="flex text-sm text-gray-600">
                      <label className="relative cursor-pointer bg-white rounded-md font-medium text-passpro-orange-600 hover:text-passpro-orange-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-passpro-orange-500">
                        <span>Upload a file</span>
                        <input
                          type="file"
                          className="sr-only"
                          accept="image/*"
                          onChange={handleImageChange}
                        />
                      </label>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-gray-500">PNG, JPG, GIF up to 5MB</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Additional Settings */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Additional Settings</h2>
          
          <div className="space-y-4">
            {/* Commission Paid By */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Commission Paid By
              </label>
              <select
                {...register('commission_paid_by')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="attendee">Attendee</option>
                <option value="organizer">Organizer</option>
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                {...register('status')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">Draft events are not visible to users</p>
            </div>

            {/* Feature Event & Promotion */}
            <div className="space-y-4">
              {/* Feature Event Toggle */}
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-900 mb-1">
                    Feature Event
                  </label>
                  <p className="text-xs text-gray-500">Feature this event to make it more visible with a special badge. Selecting a promotion plan below will automatically feature your event.</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    {...register('is_featured')}
                    onChange={(e) => {
                      register('is_featured').onChange(e);
                      if (!e.target.checked) {
                        setValue('promotion_plan_id', '');
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-passpro-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-passpro-orange-500"></div>
                </label>
              </div>

              {/* Promotion Plan - Required when featured */}
              {watch('is_featured') && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Promotion Plan <span className="text-red-500">*</span>
                  </label>
                  <select
                    {...register('promotion_plan_id')}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                      errors.promotion_plan_id ? 'border-red-300' : 'border-gray-300'
                    }`}
                    disabled={promotionPlansLoading}
                    onChange={(e) => {
                      register('promotion_plan_id').onChange(e);
                      if (e.target.value) {
                        setValue('is_featured', true);
                      }
                    }}
                  >
                    <option value="">Select a promotion plan</option>
                    {promotionPlans?.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.name} - {plan.duration_days} day(s) - ₦{plan.amount.toLocaleString()}
                        {plan.description && ` - ${plan.description}`}
                      </option>
                    ))}
                  </select>
                  {errors.promotion_plan_id && (
                    <p className="mt-1 text-sm text-red-600">{errors.promotion_plan_id.message}</p>
                  )}
                  <p className="mt-1 text-xs text-gray-500">
                    <strong>Promotion plans feature your event</strong> - they give your event a special "Featured" badge and increased visibility for the selected duration. The event will be automatically featured when you select a plan.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isLoading}
            className="px-6 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {createMutation.isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                {uploadProgress > 0 ? `Uploading... ${uploadProgress}%` : 'Creating...'}
              </>
            ) : (
              'Next: Add Tickets'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

