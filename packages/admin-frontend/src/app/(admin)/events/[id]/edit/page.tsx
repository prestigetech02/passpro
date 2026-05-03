'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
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

interface Ticket {
  id: string;
  type_name: string;
  price: number;
  quantity: number | null;
  available: number | null;
  description?: string;
  is_group_ticket: boolean;
  group_size: number | null;
  sale_start_date: string;
  sale_end_date: string;
  sold_count?: number;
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
  const startDateTime = new Date(`${data.start_date}T${data.start_time}`);
  const endDateTime = new Date(`${data.end_date}T${data.end_time}`);
  return endDateTime > startDateTime;
}, {
  message: 'End date/time must be after start date/time',
  path: ['end_date'],
});

const ticketSchema = z.object({
  type_name: z.string().min(2, 'Ticket name must be at least 2 characters').max(100, 'Ticket name must be less than 100 characters'),
  price: z.string().refine((val) => {
    const num = parseFloat(val);
    return !isNaN(num) && num >= 0;
  }, 'Price must be a positive number'),
  quantity: z.string().optional(),
  is_group_ticket: z.boolean().optional(),
  group_size: z.string().optional(),
  description: z.string().max(500, 'Description must be less than 500 characters').optional(),
  sale_start_date: z.string().min(1, 'Sale start date is required'),
  sale_start_time: z.string().min(1, 'Sale start time is required'),
  sale_end_date: z.string().min(1, 'Sale end date is required'),
  sale_end_time: z.string().min(1, 'Sale end time is required'),
}).refine((data) => {
  const startDateTime = new Date(`${data.sale_start_date}T${data.sale_start_time}`);
  const endDateTime = new Date(`${data.sale_end_date}T${data.sale_end_time}`);
  return endDateTime > startDateTime;
}, {
  message: 'Sale end date/time must be after sale start date/time',
  path: ['sale_end_date'],
}).refine((data) => {
  if (data.is_group_ticket && (!data.group_size || parseInt(data.group_size) < 2)) {
    return false;
  }
  return true;
}, {
  message: 'Group size must be 2 or more for group tickets',
  path: ['group_size'],
});

type EventFormData = z.infer<typeof eventSchema>;
type TicketFormData = z.infer<typeof ticketSchema>;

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

// Ticket Edit Form Component
interface TicketEditFormProps {
  form: ReturnType<typeof useForm<TicketFormData>>;
  onSubmit: (data: TicketFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  isGroupTicket: boolean;
}

function TicketEditForm({ form, onSubmit, onCancel, isSubmitting, isGroupTicket }: TicketEditFormProps) {
  const today = new Date().toISOString().split('T')[0];
  
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Ticket Type Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            {...form.register('type_name')}
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
              form.formState.errors.type_name ? 'border-red-300' : 'border-gray-300'
            }`}
            placeholder="e.g., General Admission, VIP, Early Bird"
          />
          {form.formState.errors.type_name && (
            <p className="mt-1 text-sm text-red-600">{form.formState.errors.type_name.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Price (₦) <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            {...form.register('price')}
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
              form.formState.errors.price ? 'border-red-300' : 'border-gray-300'
            }`}
            placeholder="0.00"
          />
          {form.formState.errors.price && (
            <p className="mt-1 text-sm text-red-600">{form.formState.errors.price.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Quantity (Optional)
          </label>
          <input
            type="number"
            min="1"
            {...form.register('quantity')}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            placeholder="Leave empty for unlimited"
          />
          <p className="mt-1 text-xs text-gray-500">Leave empty to allow unlimited tickets</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description (Optional)
          </label>
          <textarea
            {...form.register('description')}
            rows={3}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
            placeholder="Describe what's included with this ticket type"
          />
          {form.formState.errors.description && (
            <p className="mt-1 text-sm text-red-600">{form.formState.errors.description.message}</p>
          )}
        </div>

        <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-900 mb-1">Group Ticket</label>
            <p className="text-xs text-gray-500">Enable if this ticket is for multiple people</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              {...form.register('is_group_ticket')}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-passpro-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-passpro-orange-500"></div>
          </label>
        </div>

        {isGroupTicket && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Group Size <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="2"
              {...form.register('group_size')}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                form.formState.errors.group_size ? 'border-red-300' : 'border-gray-300'
              }`}
              placeholder="Number of people (minimum 2)"
            />
            {form.formState.errors.group_size && (
              <p className="mt-1 text-sm text-red-600">{form.formState.errors.group_size.message}</p>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Sale Period</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sale Start Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              {...form.register('sale_start_date')}
              min={today}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                form.formState.errors.sale_start_date ? 'border-red-300' : 'border-gray-300'
              }`}
            />
            {form.formState.errors.sale_start_date && (
              <p className="mt-1 text-sm text-red-600">{form.formState.errors.sale_start_date.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sale Start Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              {...form.register('sale_start_time')}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                form.formState.errors.sale_start_time ? 'border-red-300' : 'border-gray-300'
              }`}
            />
            {form.formState.errors.sale_start_time && (
              <p className="mt-1 text-sm text-red-600">{form.formState.errors.sale_start_time.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sale End Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              {...form.register('sale_end_date')}
              min={today}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                form.formState.errors.sale_end_date ? 'border-red-300' : 'border-gray-300'
              }`}
            />
            {form.formState.errors.sale_end_date && (
              <p className="mt-1 text-sm text-red-600">{form.formState.errors.sale_end_date.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sale End Time <span className="text-red-500">*</span>
            </label>
            <input
              type="time"
              {...form.register('sale_end_time')}
              className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                form.formState.errors.sale_end_time ? 'border-red-300' : 'border-gray-300'
              }`}
            />
            {form.formState.errors.sale_end_time && (
              <p className="mt-1 text-sm text-red-600">{form.formState.errors.sale_end_time.message}</p>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-4 pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="px-4 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Saving...
            </>
          ) : (
            'Save Ticket'
          )}
        </button>
      </div>
    </form>
  );
}

export default function EditEventPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const eventId = params.id as string;
  
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [showAddTicketForm, setShowAddTicketForm] = useState(false);

  // Fetch event details
  const { data: event, isLoading: eventLoading } = useQuery(
    ['event', eventId],
    async () => {
      const response = await api.get(`/events/${eventId}`);
      return response.data.data;
    },
    { enabled: !!eventId }
  );

  // Fetch existing tickets
  const { data: tickets, isLoading: ticketsLoading, refetch: refetchTickets } = useQuery<Ticket[]>(
    ['event-tickets', eventId],
    async () => {
      const response = await api.get(`/tickets/event/${eventId}`);
      return response.data.data || [];
    },
    { enabled: !!eventId }
  );

  // Fetch categories
  const { data: categories } = useQuery<Category[]>('categories', async () => {
    const response = await api.get('/categories');
    return response.data.data || [];
  });

  // Fetch promotion plans
  const { data: promotionPlans } = useQuery<PromotionPlan[]>('promotion-plans', async () => {
    const response = await api.get('/promotion-plans', { params: { active_only: 'true' } });
    return response.data.data || [];
  });

  // Update event mutation
  const updateEventMutation = useMutation(
    async (data: { formData: EventFormData; image?: File }) => {
      const formData = new FormData();
      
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

      if (data.formData.is_featured) {
        formData.append('is_featured', 'true');
      }

      if (data.image) {
        formData.append('cover_image', data.image);
      }

      const response = await api.put(`/events/${eventId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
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
      onSuccess: () => {
        queryClient.invalidateQueries(['event', eventId]);
        queryClient.invalidateQueries('events');
        setUploadProgress(0);
      },
      onError: () => {
        setUploadProgress(0);
      },
    }
  );

  // Ticket mutations
  const createTicketMutation = useMutation(
    async (data: TicketFormData) => {
      const saleStartDateTime = new Date(`${data.sale_start_date}T${data.sale_start_time}`).toISOString();
      const saleEndDateTime = new Date(`${data.sale_end_date}T${data.sale_end_time}`).toISOString();

      const ticketData = {
        event_id: eventId,
        type_name: data.type_name,
        price: parseFloat(data.price),
        quantity: data.quantity && data.quantity.trim() !== '' ? parseInt(data.quantity) : null,
        is_group_ticket: data.is_group_ticket || false,
        group_size: data.is_group_ticket && data.group_size ? parseInt(data.group_size) : null,
        description: data.description || undefined,
        sale_start_date: saleStartDateTime,
        sale_end_date: saleEndDateTime,
      };

      const response = await api.post('/tickets', ticketData);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['event-tickets', eventId]);
        setShowAddTicketForm(false);
      },
    }
  );

  const updateTicketMutation = useMutation(
    async ({ ticketId, data }: { ticketId: string; data: TicketFormData }) => {
      const saleStartDateTime = new Date(`${data.sale_start_date}T${data.sale_start_time}`).toISOString();
      const saleEndDateTime = new Date(`${data.sale_end_date}T${data.sale_end_time}`).toISOString();

      const ticketData: any = {
        type_name: data.type_name,
        price: parseFloat(data.price),
        quantity: data.quantity && data.quantity.trim() !== '' ? parseInt(data.quantity) : null,
        is_group_ticket: data.is_group_ticket || false,
        group_size: data.is_group_ticket && data.group_size ? parseInt(data.group_size) : null,
        description: data.description || undefined,
        sale_start_date: saleStartDateTime,
        sale_end_date: saleEndDateTime,
      };

      const response = await api.put(`/tickets/${ticketId}`, ticketData);
      return response.data;
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['event-tickets', eventId]);
        setEditingTicketId(null);
      },
    }
  );

  const deleteTicketMutation = useMutation(
    async (ticketId: string) => {
      await api.delete(`/tickets/${ticketId}`);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['event-tickets', eventId]);
      },
    }
  );

  // Event form
  const eventForm = useForm<EventFormData>({
    resolver: zodResolver(eventSchema),
  });

  // Ticket form
  const ticketForm = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      is_group_ticket: false,
    },
  });

  // Pre-populate event form when event data loads
  useEffect(() => {
    if (event) {
      const startDate = new Date(event.start_date);
      const endDate = new Date(event.end_date);
      
      eventForm.reset({
        title: event.title || '',
        description: event.description || '',
        venue: event.venue || '',
        location_address: event.location_address || '',
        location_city: event.location_city || '',
        location_state: event.location_state || '',
        location_country: event.location_country || '',
        location_latitude: event.location_latitude?.toString() || '',
        location_longitude: event.location_longitude?.toString() || '',
        start_date: startDate.toISOString().split('T')[0],
        start_time: startDate.toTimeString().slice(0, 5),
        end_date: endDate.toISOString().split('T')[0],
        end_time: endDate.toTimeString().slice(0, 5),
        category_id: event.category_id || '',
        tags: Array.isArray(event.tags) ? event.tags.join(', ') : (event.tags || ''),
        commission_paid_by: event.commission_paid_by || 'attendee',
        status: event.status || 'draft',
        is_featured: event.is_featured || false,
        promotion_plan_id: '',
      });

      if (event.cover_image_url) {
        setImagePreview(event.cover_image_url);
      }
    }
  }, [event, eventForm]);

  // Pre-populate ticket form when editing
  useEffect(() => {
    if (editingTicketId && tickets) {
      const ticket = tickets.find(t => t.id === editingTicketId);
      if (ticket) {
        const saleStartDate = new Date(ticket.sale_start_date);
        const saleEndDate = new Date(ticket.sale_end_date);
        
        ticketForm.reset({
          type_name: ticket.type_name || '',
          price: ticket.price.toString() || '0',
          quantity: ticket.quantity?.toString() || '',
          is_group_ticket: ticket.is_group_ticket || false,
          group_size: ticket.group_size?.toString() || '',
          description: ticket.description || '',
          sale_start_date: saleStartDate.toISOString().split('T')[0],
          sale_start_time: saleStartDate.toTimeString().slice(0, 5),
          sale_end_date: saleEndDate.toISOString().split('T')[0],
          sale_end_time: saleEndDate.toTimeString().slice(0, 5),
        });
      }
    } else if (!editingTicketId && !showAddTicketForm) {
      ticketForm.reset({
        type_name: '',
        price: '0',
        quantity: '',
        is_group_ticket: false,
        group_size: '',
        description: '',
        sale_start_date: '',
        sale_start_time: '',
        sale_end_date: '',
        sale_end_time: '',
      });
    }
  }, [editingTicketId, tickets, ticketForm, showAddTicketForm]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        alert('Image size must be less than 5MB');
        return;
      }
      setSelectedImage(file);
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
    const address = eventForm.watch('location_address');
    const city = eventForm.watch('location_city');
    const state = eventForm.watch('location_state');
    const country = eventForm.watch('location_country');
    const venue = eventForm.watch('venue');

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
          eventForm.setValue('location_latitude', lat.toString());
          eventForm.setValue('location_longitude', lon.toString());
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

  const onEventSubmit = (data: EventFormData) => {
    updateEventMutation.mutate({ formData: data, image: selectedImage || undefined });
  };

  const onTicketSubmit = (data: TicketFormData) => {
    if (editingTicketId) {
      updateTicketMutation.mutate({ ticketId: editingTicketId, data });
    } else {
      createTicketMutation.mutate(data);
      ticketForm.reset();
      setShowAddTicketForm(false);
    }
  };

  const handleEditTicket = (ticket: Ticket) => {
    setEditingTicketId(ticket.id);
    setShowAddTicketForm(false);
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (confirm('Are you sure you want to delete this ticket? This action cannot be undone.')) {
      deleteTicketMutation.mutate(ticketId);
    }
  };

  const handleCancelTicketEdit = () => {
    setEditingTicketId(null);
    setShowAddTicketForm(false);
    ticketForm.reset();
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

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
    }).format(amount);
  };

  if (eventLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-passpro-orange-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading event details...</p>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6">
        <h2 className="text-lg font-semibold text-red-900 mb-2">Event Not Found</h2>
        <p className="text-red-600 mb-4">The event you're trying to edit doesn't exist.</p>
        <button
          onClick={() => router.push('/events')}
          className="px-4 py-2 bg-passpro-orange-500 text-white rounded-lg hover:bg-passpro-orange-600"
        >
          Back to Events
        </button>
      </div>
    );
  }

  const today = new Date().toISOString().split('T')[0];
  const isGroupTicket = ticketForm.watch('is_group_ticket') || false;

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Edit Event</h1>
          <p className="text-sm text-gray-600 mt-1">Update event details and manage tickets</p>
        </div>
        <button
          onClick={() => router.push(`/events/${eventId}`)}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>

      {/* Event Form */}
      <form onSubmit={eventForm.handleSubmit(onEventSubmit)} className="space-y-6 mb-8">
        {/* Basic Information */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Basic Information</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Event Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...eventForm.register('title')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.title ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {eventForm.formState.errors.title && (
                <p className="mt-1 text-sm text-red-600">{eventForm.formState.errors.title.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                {...eventForm.register('description')}
                rows={5}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.description ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {eventForm.formState.errors.description && (
                <p className="mt-1 text-sm text-red-600">{eventForm.formState.errors.description.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category <span className="text-red-500">*</span>
              </label>
              <select
                {...eventForm.register('category_id')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.category_id ? 'border-red-300' : 'border-gray-300'
                }`}
              >
                <option value="">Select a category</option>
                {categories?.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {eventForm.formState.errors.category_id && (
                <p className="mt-1 text-sm text-red-600">{eventForm.formState.errors.category_id.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tags (comma-separated)
              </label>
              <input
                type="text"
                {...eventForm.register('tags')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="e.g., music, concert, live"
              />
            </div>
          </div>
        </div>

        {/* Date & Time */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Date & Time</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...eventForm.register('start_date')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.start_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Start Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...eventForm.register('start_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.start_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...eventForm.register('end_date')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.end_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                End Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...eventForm.register('end_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.end_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>
          </div>
        </div>

        {/* Location */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Location</h2>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Venue Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...eventForm.register('venue')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.venue ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Address <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...eventForm.register('location_address')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  eventForm.formState.errors.location_address ? 'border-red-300' : 'border-gray-300'
                }`}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  City <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...eventForm.register('location_city')}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    eventForm.formState.errors.location_city ? 'border-red-300' : 'border-gray-300'
                  }`}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Country <span className="text-red-500">*</span>
                </label>
                <select
                  {...eventForm.register('location_country')}
                  onChange={(e) => {
                    eventForm.register('location_country').onChange(e);
                    eventForm.setValue('location_state', '');
                  }}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    eventForm.formState.errors.location_country ? 'border-red-300' : 'border-gray-300'
                  }`}
                >
                  <option value="">Select a country</option>
                  {AVAILABLE_COUNTRIES.map((country) => (
                    <option key={country} value={country}>
                      {country}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  State <span className="text-red-500">*</span>
                </label>
                <select
                  {...eventForm.register('location_state')}
                  disabled={!eventForm.watch('location_country') || !COUNTRY_STATES[eventForm.watch('location_country')]}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    eventForm.formState.errors.location_state ? 'border-red-300' : 'border-gray-300'
                  } ${!eventForm.watch('location_country') || !COUNTRY_STATES[eventForm.watch('location_country')] ? 'bg-gray-50 cursor-not-allowed' : ''}`}
                >
                  <option value="">
                    {!eventForm.watch('location_country') 
                      ? 'Select country first' 
                      : 'Select a state'}
                  </option>
                  {eventForm.watch('location_country') && COUNTRY_STATES[eventForm.watch('location_country')]?.map((state) => (
                    <option key={state} value={state}>
                      {state}
                    </option>
                  ))}
                </select>
              </div>
            </div>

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
              {geocodeError && (
                <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                  {geocodeError}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                  <input
                    type="text"
                    {...eventForm.register('location_latitude')}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                      eventForm.formState.errors.location_latitude ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                  <input
                    type="text"
                    {...eventForm.register('location_longitude')}
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                      eventForm.formState.errors.location_longitude ? 'border-red-300' : 'border-gray-300'
                    }`}
                  />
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
                    unoptimized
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
                    <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
                      <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-4h12m-6-4v12m0 0v-12m0 12h-12" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex text-sm text-gray-600">
                      <label className="relative cursor-pointer bg-white rounded-md font-medium text-passpro-orange-600 hover:text-passpro-orange-500">
                        <span>Upload a file</span>
                        <input type="file" className="sr-only" accept="image/*" onChange={handleImageChange} />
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
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Commission Paid By
              </label>
              <select
                {...eventForm.register('commission_paid_by')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="attendee">Attendee</option>
                <option value="organizer">Organizer</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                {...eventForm.register('status')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>

            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-900 mb-1">Feature Event</label>
                <p className="text-xs text-gray-500">Feature this event to make it more visible</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  {...eventForm.register('is_featured')}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-passpro-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-passpro-orange-500"></div>
              </label>
            </div>
          </div>
        </div>

        {/* Event Submit Button */}
        <div className="flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => router.push(`/events/${eventId}`)}
            className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={updateEventMutation.isLoading}
            className="px-6 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {updateEventMutation.isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                {uploadProgress > 0 ? `Uploading... ${uploadProgress}%` : 'Saving...'}
              </>
            ) : (
              'Save Event Changes'
            )}
          </button>
        </div>
      </form>

      {/* Tickets Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">Event Tickets</h2>
          {!showAddTicketForm && !editingTicketId && (
            <button
              onClick={() => {
                setShowAddTicketForm(true);
                setEditingTicketId(null);
                ticketForm.reset({
                  is_group_ticket: false,
                });
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add New Ticket
            </button>
          )}
        </div>

        {/* Existing Tickets */}
        {ticketsLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-passpro-orange-500"></div>
          </div>
        ) : tickets && tickets.length > 0 ? (
          <div className="space-y-4 mb-6">
            {tickets.map((ticket) => (
              <div
                key={ticket.id}
                className={`p-4 border rounded-lg ${
                  editingTicketId === ticket.id ? 'border-passpro-orange-500 bg-passpro-orange-50' : 'border-gray-200 bg-gray-50'
                }`}
              >
                {editingTicketId === ticket.id ? (
                  <TicketEditForm
                    form={ticketForm}
                    onSubmit={onTicketSubmit}
                    onCancel={handleCancelTicketEdit}
                    isSubmitting={updateTicketMutation.isLoading}
                    isGroupTicket={!!isGroupTicket}
                  />
                ) : (
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="font-semibold text-gray-900">{ticket.type_name}</h3>
                        {ticket.is_group_ticket && (
                          <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                            Group ({ticket.group_size} people)
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600">
                        <div>
                          <span className="font-medium">Price:</span> {ticket.price === 0 ? 'Free' : formatCurrency(ticket.price)}
                        </div>
                        <div>
                          <span className="font-medium">Available:</span> {ticket.available === null ? 'Unlimited' : ticket.available}
                        </div>
                        <div>
                          <span className="font-medium">Sold:</span> {ticket.sold_count || 0}
                        </div>
                        <div>
                          <span className="font-medium">Sale End:</span> {formatDate(ticket.sale_end_date)}
                        </div>
                      </div>
                      {ticket.description && (
                        <p className="mt-2 text-sm text-gray-600">{ticket.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => handleEditTicket(ticket)}
                        className="px-3 py-1.5 text-sm font-medium text-passpro-orange-600 bg-passpro-orange-50 border border-passpro-orange-200 rounded-lg hover:bg-passpro-orange-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteTicket(ticket.id)}
                        disabled={deleteTicketMutation.isLoading}
                        className="px-3 py-1.5 text-sm font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : null}

        {/* Add New Ticket Form */}
        {showAddTicketForm && !editingTicketId && (
          <div className="p-4 border-2 border-dashed border-passpro-orange-300 rounded-lg bg-passpro-orange-50 mb-6">
            <TicketEditForm
              form={ticketForm}
              onSubmit={onTicketSubmit}
              onCancel={handleCancelTicketEdit}
              isSubmitting={createTicketMutation.isLoading}
              isGroupTicket={!!isGroupTicket}
            />
          </div>
        )}

        {(!tickets || tickets.length === 0) && !showAddTicketForm && !ticketsLoading && (
          <div className="text-center py-12">
            <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4v-3a2 2 0 00-2-2H5z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Tickets Yet</h3>
            <p className="text-gray-600 mb-4">This event doesn't have any tickets configured yet.</p>
            <button
              onClick={() => {
                setShowAddTicketForm(true);
                setEditingTicketId(null);
                ticketForm.reset({
                  is_group_ticket: false,
                });
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600"
            >
              Add First Ticket
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
         