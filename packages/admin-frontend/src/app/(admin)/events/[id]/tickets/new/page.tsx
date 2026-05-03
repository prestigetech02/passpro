'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '@/lib/api';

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

type TicketFormData = z.infer<typeof ticketSchema>;

interface CreatedTicket {
  id: string;
  type_name: string;
  price: number;
  quantity: number | null;
  description?: string;
  is_group_ticket: boolean;
  group_size: number | null;
}

export default function AddTicketPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const eventId = params.id as string;
  const [createdTickets, setCreatedTickets] = useState<CreatedTicket[]>([]);
  const [addAnother, setAddAnother] = useState(false);

  // Fetch event details
  const { data: event, isLoading: eventLoading } = useQuery(
    ['event', eventId],
    async () => {
      const response = await api.get(`/events/${eventId}`);
      return response.data.data;
    },
    {
      enabled: !!eventId,
    }
  );

  // Fetch existing tickets for this event
  const { data: existingTickets } = useQuery(
    ['event-tickets', eventId],
    async () => {
      const response = await api.get(`/tickets/event/${eventId}`);
      return response.data.data || [];
    },
    {
      enabled: !!eventId,
    }
  );

  // Create ticket mutation
  const createMutation = useMutation(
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
      onSuccess: (response, variables) => {
        queryClient.invalidateQueries(['event-tickets', eventId]);
        queryClient.invalidateQueries(['event', eventId]);
        
        // Add created ticket to the list
        const newTicket: CreatedTicket = {
          id: response.data.id,
          type_name: variables.type_name,
          price: parseFloat(variables.price),
          quantity: variables.quantity && variables.quantity.trim() !== '' ? parseInt(variables.quantity) : null,
          description: variables.description || undefined,
          is_group_ticket: variables.is_group_ticket || false,
          group_size: variables.is_group_ticket && variables.group_size ? parseInt(variables.group_size) : null,
        };
        
        if (addAnother) {
          // Add to created tickets list and reset form
          setCreatedTickets((prev) => [...prev, newTicket]);
          reset();
          setAddAnother(false);
        } else {
          // Navigate away if finishing
          router.push(`/events/${eventId}`);
        }
      },
    }
  );

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      is_group_ticket: false,
    },
  });

  const isGroupTicket = watch('is_group_ticket');
  const today = new Date().toISOString().split('T')[0];

  const onSubmit = (data: TicketFormData) => {
    createMutation.mutate(data);
  };

  const handleAddAnother = (data: TicketFormData) => {
    setAddAnother(true);
    onSubmit(data);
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

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add Ticket</h1>
          <p className="text-sm text-gray-600 mt-1">
            Create tickets for: <span className="font-medium">{event?.title}</span>
          </p>
        </div>
        <button
          onClick={() => router.push(`/events/${eventId}`)}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>

      {/* Existing Tickets Info */}
      {existingTickets && existingTickets.length > 0 && (
        <div className="mb-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start">
            <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div>
              <p className="text-sm font-medium text-blue-900">Existing Tickets</p>
              <p className="text-sm text-blue-700 mt-1">
                This event already has {existingTickets.length} ticket type(s). You can add more below.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Created Tickets Cards */}
      {createdTickets.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-medium text-gray-700 mb-3">
            Tickets Created ({createdTickets.length})
          </h3>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {createdTickets.map((ticket) => (
              <div
                key={ticket.id}
                className="flex-shrink-0 w-80 bg-white border border-gray-200 rounded-lg p-4 shadow-sm"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900">{ticket.type_name}</h4>
                    <p className="text-lg font-bold text-passpro-orange-500 mt-1">
                      ₦{ticket.price.toLocaleString('en-NG', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="ml-2">
                    {ticket.is_group_ticket && (
                      <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-800">
                        Group ({ticket.group_size} people)
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-2 space-y-1">
                  <p className="text-xs text-gray-600">
                    Quantity: {ticket.quantity === null ? 'Unlimited' : ticket.quantity}
                  </p>
                  {ticket.description && (
                    <p className="text-xs text-gray-500 line-clamp-2">{ticket.description}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Ticket Information</h2>
          
          <div className="space-y-4">
            {/* Ticket Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Ticket Type Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                {...register('type_name')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.type_name ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="e.g., General Admission, VIP, Early Bird"
              />
              {errors.type_name && (
                <p className="mt-1 text-sm text-red-600">{errors.type_name.message}</p>
              )}
            </div>

            {/* Price */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Price (₦) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                {...register('price')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.price ? 'border-red-300' : 'border-gray-300'
                }`}
                placeholder="0.00"
              />
              {errors.price && (
                <p className="mt-1 text-sm text-red-600">{errors.price.message}</p>
              )}
            </div>

            {/* Quantity */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quantity (Optional)
              </label>
              <input
                type="number"
                min="1"
                {...register('quantity')}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="Leave empty for unlimited"
              />
              <p className="mt-1 text-xs text-gray-500">Leave empty to allow unlimited tickets</p>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description (Optional)
              </label>
              <textarea
                {...register('description')}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none"
                placeholder="Describe what's included with this ticket type"
              />
              {errors.description && (
                <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
              )}
            </div>

            {/* Group Ticket Toggle */}
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-900 mb-1">
                  Group Ticket
                </label>
                <p className="text-xs text-gray-500">Enable if this ticket is for multiple people</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  {...register('is_group_ticket')}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-passpro-orange-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-passpro-orange-500"></div>
              </label>
            </div>

            {/* Group Size */}
            {isGroupTicket && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Group Size <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  min="2"
                  {...register('group_size')}
                  className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                    errors.group_size ? 'border-red-300' : 'border-gray-300'
                  }`}
                  placeholder="Number of people (minimum 2)"
                />
                {errors.group_size && (
                  <p className="mt-1 text-sm text-red-600">{errors.group_size.message}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Sale Period */}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Sale Period</h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Sale Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sale Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('sale_start_date')}
                min={today}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.sale_start_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.sale_start_date && (
                <p className="mt-1 text-sm text-red-600">{errors.sale_start_date.message}</p>
              )}
            </div>

            {/* Sale Start Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sale Start Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...register('sale_start_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.sale_start_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.sale_start_time && (
                <p className="mt-1 text-sm text-red-600">{errors.sale_start_time.message}</p>
              )}
            </div>

            {/* Sale End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sale End Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                {...register('sale_end_date')}
                min={today}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.sale_end_date ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.sale_end_date && (
                <p className="mt-1 text-sm text-red-600">{errors.sale_end_date.message}</p>
              )}
            </div>

            {/* Sale End Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sale End Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                {...register('sale_end_time')}
                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-passpro-orange-500 focus:border-transparent outline-none ${
                  errors.sale_end_time ? 'border-red-300' : 'border-gray-300'
                }`}
              />
              {errors.sale_end_time && (
                <p className="mt-1 text-sm text-red-600">{errors.sale_end_time.message}</p>
              )}
            </div>
          </div>
        </div>

        {/* Submit Buttons */}
        <div className="flex items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => router.push(`/events/${eventId}`)}
            className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            {createdTickets.length > 0 ? 'Finish' : 'Skip for Now'}
          </button>
          <button
            type="button"
            onClick={handleSubmit(handleAddAnother)}
            disabled={createMutation.isLoading}
            className="px-6 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {createMutation.isLoading ? 'Adding...' : 'Add Another Ticket'}
          </button>
          <button
            type="submit"
            disabled={createMutation.isLoading}
            className="px-6 py-2 text-sm font-medium text-white bg-passpro-orange-500 rounded-lg hover:bg-passpro-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {createMutation.isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Creating...
              </>
            ) : (
              'Create Ticket & Finish'
            )}
          </button>
        </div>
      </form>
    </div>
  );
}


