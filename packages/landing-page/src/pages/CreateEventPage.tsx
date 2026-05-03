import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAuthenticated, getCurrentUser } from '../services/authApi'
import CustomDropdown from '../components/ui/CustomDropdown'

// Declare PaystackPop type for TypeScript
declare global {
  interface Window {
    PaystackPop?: {
      setup: (options: {
        key: string
        email: string
        amount: number
        currency?: string
        ref: string
        metadata?: Record<string, any>
        callback: (response: { reference: string; status: string }) => void
        onClose: () => void
      }) => {
        openIframe: () => void
      }
    }
  }
}

import { API_BASE_URL } from '../utils/apiConfig'

interface Category {
  id: string
  name: string
}

function CreateEventPage() {
  const navigate = useNavigate()
  const [currentStep, setCurrentStep] = useState(1)
  const [categories, setCategories] = useState<Category[]>([])
  const [loadingCategories, setLoadingCategories] = useState(true)

  // Form state for Step 1: Overview
  const [eventName, setEventName] = useState('')
  const [eventDescription, setEventDescription] = useState('')
  const [eventType, setEventType] = useState<'Physical' | 'Virtual'>('Physical')
  const [venueName, setVenueName] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [country, setCountry] = useState('')
  const [state, setState] = useState('')
  const [eventCategory, setEventCategory] = useState('')
  const [locationTips, setLocationTips] = useState('')
  const [startDate, setStartDate] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endDate, setEndDate] = useState('')
  const [endTime, setEndTime] = useState('')

  // Form state for Step 2: Cover Photo
  const [coverPhoto, setCoverPhoto] = useState<File | null>(null)
  const [coverPhotoPreview, setCoverPhotoPreview] = useState<string | null>(null)
  const [coverPhotoError, setCoverPhotoError] = useState<string | null>(null)

  // Form state for Step 3: Tickets
  interface Ticket {
    id: string
    type_name: string
    description: string
    price: number
    quantity: number | null // null means unlimited
    available: number | null
    is_group_ticket: boolean
    group_size: number | null
    is_free: boolean
    purchase_limit: number
    transfer_fees_to_guest: boolean
  }
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [showTicketModal, setShowTicketModal] = useState(false)
  const [editingTicket, setEditingTicket] = useState<Ticket | null>(null)

  // Form state for Step 4: Review & Publish
  interface PromotionPlan {
    id: string
    name: string
    duration_days: number
    amount: number
    description: string | null
  }
  const [promotionPlans, setPromotionPlans] = useState<PromotionPlan[]>([])
  const [loadingPromotionPlans, setLoadingPromotionPlans] = useState(false)
  const [wantsPromotion, setWantsPromotion] = useState(false)
  const [selectedPromotionPlan, setSelectedPromotionPlan] = useState<PromotionPlan | null>(null)
  const [promotionPaymentCompleted, setPromotionPaymentCompleted] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  const [userEmail, setUserEmail] = useState<string>('')
  const [isInitialLoad, setIsInitialLoad] = useState(true)
  const [ticketForm, setTicketForm] = useState({
    is_single_ticket: true, // true for single, false for group
    is_free: true, // true for free, false for paid
    type_name: '',
    description: '',
    stock_type: 'limited', // 'limited' or 'unlimited'
    quantity: '',
    price: '',
    purchase_limit: '0',
    group_size: '2',
    transfer_fees_to_guest: false,
  })

  // Country and state options - Only the four supported countries
  const countries = [
    { value: 'NG', label: 'Nigeria' },
    { value: 'GH', label: 'Ghana' },
    { value: 'KE', label: 'Kenya' },
    { value: 'ZA', label: 'South Africa' },
  ]

  const statesByCountry: Record<string, Array<{ value: string; label: string }>> = {
    NG: [
      { value: 'Abia', label: 'Abia' },
      { value: 'Adamawa', label: 'Adamawa' },
      { value: 'Akwa Ibom', label: 'Akwa Ibom' },
      { value: 'Anambra', label: 'Anambra' },
      { value: 'Bauchi', label: 'Bauchi' },
      { value: 'Bayelsa', label: 'Bayelsa' },
      { value: 'Benue', label: 'Benue' },
      { value: 'Borno', label: 'Borno' },
      { value: 'Cross River', label: 'Cross River' },
      { value: 'Delta', label: 'Delta' },
      { value: 'Ebonyi', label: 'Ebonyi' },
      { value: 'Edo', label: 'Edo' },
      { value: 'Ekiti', label: 'Ekiti' },
      { value: 'Enugu', label: 'Enugu' },
      { value: 'FCT', label: 'Federal Capital Territory' },
      { value: 'Gombe', label: 'Gombe' },
      { value: 'Imo', label: 'Imo' },
      { value: 'Jigawa', label: 'Jigawa' },
      { value: 'Kaduna', label: 'Kaduna' },
      { value: 'Kano', label: 'Kano' },
      { value: 'Katsina', label: 'Katsina' },
      { value: 'Kebbi', label: 'Kebbi' },
      { value: 'Kogi', label: 'Kogi' },
      { value: 'Kwara', label: 'Kwara' },
      { value: 'Lagos', label: 'Lagos' },
      { value: 'Nasarawa', label: 'Nasarawa' },
      { value: 'Niger', label: 'Niger' },
      { value: 'Ogun', label: 'Ogun' },
      { value: 'Ondo', label: 'Ondo' },
      { value: 'Osun', label: 'Osun' },
      { value: 'Oyo', label: 'Oyo' },
      { value: 'Plateau', label: 'Plateau' },
      { value: 'Rivers', label: 'Rivers' },
      { value: 'Sokoto', label: 'Sokoto' },
      { value: 'Taraba', label: 'Taraba' },
      { value: 'Yobe', label: 'Yobe' },
      { value: 'Zamfara', label: 'Zamfara' },
    ],
    GH: [
      { value: 'Ahafo', label: 'Ahafo' },
      { value: 'Ashanti', label: 'Ashanti' },
      { value: 'Bono', label: 'Bono' },
      { value: 'Bono East', label: 'Bono East' },
      { value: 'Central', label: 'Central' },
      { value: 'Eastern', label: 'Eastern' },
      { value: 'Greater Accra', label: 'Greater Accra' },
      { value: 'North East', label: 'North East' },
      { value: 'Northern', label: 'Northern' },
      { value: 'Oti', label: 'Oti' },
      { value: 'Savannah', label: 'Savannah' },
      { value: 'Upper East', label: 'Upper East' },
      { value: 'Upper West', label: 'Upper West' },
      { value: 'Volta', label: 'Volta' },
      { value: 'Western', label: 'Western' },
      { value: 'Western North', label: 'Western North' },
    ],
    KE: [
      { value: 'Baringo', label: 'Baringo' },
      { value: 'Bomet', label: 'Bomet' },
      { value: 'Bungoma', label: 'Bungoma' },
      { value: 'Busia', label: 'Busia' },
      { value: 'Elgeyo-Marakwet', label: 'Elgeyo-Marakwet' },
      { value: 'Embu', label: 'Embu' },
      { value: 'Garissa', label: 'Garissa' },
      { value: 'Homa Bay', label: 'Homa Bay' },
      { value: 'Isiolo', label: 'Isiolo' },
      { value: 'Kajiado', label: 'Kajiado' },
      { value: 'Kakamega', label: 'Kakamega' },
      { value: 'Kericho', label: 'Kericho' },
      { value: 'Kiambu', label: 'Kiambu' },
      { value: 'Kilifi', label: 'Kilifi' },
      { value: 'Kirinyaga', label: 'Kirinyaga' },
      { value: 'Kisii', label: 'Kisii' },
      { value: 'Kisumu', label: 'Kisumu' },
      { value: 'Kitui', label: 'Kitui' },
      { value: 'Kwale', label: 'Kwale' },
      { value: 'Laikipia', label: 'Laikipia' },
      { value: 'Lamu', label: 'Lamu' },
      { value: 'Machakos', label: 'Machakos' },
      { value: 'Makueni', label: 'Makueni' },
      { value: 'Mandera', label: 'Mandera' },
      { value: 'Marsabit', label: 'Marsabit' },
      { value: 'Meru', label: 'Meru' },
      { value: 'Migori', label: 'Migori' },
      { value: 'Mombasa', label: 'Mombasa' },
      { value: 'Murang\'a', label: 'Murang\'a' },
      { value: 'Nairobi', label: 'Nairobi' },
      { value: 'Nakuru', label: 'Nakuru' },
      { value: 'Nandi', label: 'Nandi' },
      { value: 'Narok', label: 'Narok' },
      { value: 'Nyamira', label: 'Nyamira' },
      { value: 'Nyandarua', label: 'Nyandarua' },
      { value: 'Nyeri', label: 'Nyeri' },
      { value: 'Samburu', label: 'Samburu' },
      { value: 'Siaya', label: 'Siaya' },
      { value: 'Taita-Taveta', label: 'Taita-Taveta' },
      { value: 'Tana River', label: 'Tana River' },
      { value: 'Tharaka-Nithi', label: 'Tharaka-Nithi' },
      { value: 'Trans Nzoia', label: 'Trans Nzoia' },
      { value: 'Turkana', label: 'Turkana' },
      { value: 'Uasin Gishu', label: 'Uasin Gishu' },
      { value: 'Vihiga', label: 'Vihiga' },
      { value: 'Wajir', label: 'Wajir' },
      { value: 'West Pokot', label: 'West Pokot' },
    ],
    ZA: [
      { value: 'Eastern Cape', label: 'Eastern Cape' },
      { value: 'Free State', label: 'Free State' },
      { value: 'Gauteng', label: 'Gauteng' },
      { value: 'KwaZulu-Natal', label: 'KwaZulu-Natal' },
      { value: 'Limpopo', label: 'Limpopo' },
      { value: 'Mpumalanga', label: 'Mpumalanga' },
      { value: 'Northern Cape', label: 'Northern Cape' },
      { value: 'North West', label: 'North West' },
      { value: 'Western Cape', label: 'Western Cape' },
    ],
  }

  // Reset state when country changes
  useEffect(() => {
    if (country) {
      setState('')
    }
  }, [country])

  // Load saved form data from localStorage on mount
  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login')
      return
    }

    // Load saved form data
    const savedData = localStorage.getItem('createEventDraft')
    if (savedData) {
      try {
        const parsed = JSON.parse(savedData)
        // Restore form state
        if (parsed.eventName) setEventName(parsed.eventName)
        if (parsed.eventDescription) setEventDescription(parsed.eventDescription)
        if (parsed.eventType) setEventType(parsed.eventType)
        if (parsed.venueName) setVenueName(parsed.venueName)
        if (parsed.address) setAddress(parsed.address)
        if (parsed.city) setCity(parsed.city)
        if (parsed.country) setCountry(parsed.country)
        if (parsed.state) setState(parsed.state)
        if (parsed.eventCategory) setEventCategory(parsed.eventCategory)
        if (parsed.locationTips) setLocationTips(parsed.locationTips)
        if (parsed.startDate) setStartDate(parsed.startDate)
        if (parsed.startTime) setStartTime(parsed.startTime)
        if (parsed.endDate) setEndDate(parsed.endDate)
        if (parsed.endTime) setEndTime(parsed.endTime)
        if (parsed.currentStep) setCurrentStep(parsed.currentStep)
        if (parsed.coverPhotoPreview) setCoverPhotoPreview(parsed.coverPhotoPreview)
        if (parsed.tickets && Array.isArray(parsed.tickets) && parsed.tickets.length > 0) {
          setTickets(parsed.tickets)
        }
      } catch (error) {
        console.error('Error loading saved form data:', error)
      }
    }
    
    // Mark initial load as complete after a short delay to ensure all state is set
    setTimeout(() => {
      setIsInitialLoad(false)
    }, 100)

    // Fetch categories
    const fetchCategories = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/categories`)
        if (response.ok) {
          const data = await response.json()
          if (data.success && data.data) {
            setCategories(data.data)
          }
        }
      } catch (error) {
        console.error('Error fetching categories:', error)
      } finally {
        setLoadingCategories(false)
      }
    }

    fetchCategories()

    // Get user email for payment
    const user = getCurrentUser()
    if (user && user.email) {
      setUserEmail(user.email)
    }
  }, [navigate])

  // Fetch promotion plans when user wants to promote
  useEffect(() => {
    if (wantsPromotion && promotionPlans.length === 0) {
      const fetchPromotionPlans = async () => {
        setLoadingPromotionPlans(true)
        try {
          const response = await fetch(`${API_BASE_URL}/promotion-plans?active_only=true`)
          if (response.ok) {
            const data = await response.json()
            if (data.success && data.data) {
              setPromotionPlans(data.data)
            }
          }
        } catch (error) {
          console.error('Error fetching promotion plans:', error)
        } finally {
          setLoadingPromotionPlans(false)
        }
      }
      fetchPromotionPlans()
    }
  }, [wantsPromotion])

  // Auto-save form data to localStorage whenever form state changes
  // Skip auto-save during initial load to prevent overwriting restored data
  useEffect(() => {
    if (isInitialLoad) {
      return // Don't save during initial load
    }

    const formData = {
      eventName,
      eventDescription,
      eventType,
      venueName,
      address,
      city,
      country,
      state,
      eventCategory,
      locationTips,
      startDate,
      startTime,
      endDate,
      endTime,
      currentStep,
      coverPhotoPreview,
      tickets, // Include tickets in saved data
    }
    localStorage.setItem('createEventDraft', JSON.stringify(formData))
  }, [
    isInitialLoad,
    eventName,
    eventDescription,
    eventType,
    venueName,
    address,
    city,
    country,
    state,
    eventCategory,
    locationTips,
    startDate,
    startTime,
    endDate,
    endTime,
    currentStep,
    coverPhotoPreview,
    tickets, // Include tickets in dependencies
  ])

  const steps = [
    { number: 1, label: 'Overview' },
    { number: 2, label: 'Cover Photo' },
    { number: 3, label: 'Tickets' },
    { number: 4, label: 'Review & Publish' },
  ]

  // Image validation constants
  const ACCEPTED_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
  const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB

  // Handle cover photo upload
  const handleCoverPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setCoverPhotoError(null)

    // Validate file type
    if (!ACCEPTED_FORMATS.includes(file.type)) {
      setCoverPhotoError('Invalid file format. Please upload JPG, PNG, or WebP image.')
      return
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      setCoverPhotoError(`File size too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB.`)
      return
    }

    // Load image for preview (no dimension validation)
    const reader = new FileReader()
    reader.onload = (event) => {
      // Set the file and preview without dimension checks
      setCoverPhoto(file)
      setCoverPhotoPreview(event.target?.result as string)
      setCoverPhotoError(null)
    }
    reader.onerror = () => {
      setCoverPhotoError('Failed to read file. Please try another file.')
      setCoverPhoto(null)
      setCoverPhotoPreview(null)
    }
    reader.readAsDataURL(file)
  }

  const handleRemoveCoverPhoto = () => {
    setCoverPhoto(null)
    setCoverPhotoPreview(null)
    setCoverPhotoError(null)
    // Reset file input
    const fileInput = document.getElementById('coverPhoto') as HTMLInputElement
    if (fileInput) {
      fileInput.value = ''
    }
  }

  const handleCoverPhotoSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!coverPhoto) {
      setCoverPhotoError('Please upload a cover photo')
      return
    }
    // Move to next step
    setCurrentStep(3)
  }

  // Ticket management functions
  const handleAddTicket = () => {
    setEditingTicket(null)
    setTicketForm({
      is_single_ticket: true,
      is_free: true,
      type_name: '',
      description: '',
      stock_type: 'limited',
      quantity: '',
      price: '',
      purchase_limit: '0',
      group_size: '2',
      transfer_fees_to_guest: false,
    })
    setShowTicketModal(true)
  }

  const handleEditTicket = (ticket: Ticket) => {
    setEditingTicket(ticket)
    setTicketForm({
      is_single_ticket: !ticket.is_group_ticket,
      is_free: ticket.is_free,
      type_name: ticket.type_name,
      description: ticket.description || '',
      stock_type: ticket.quantity === null ? 'unlimited' : 'limited',
      quantity: ticket.quantity?.toString() || '',
      price: ticket.price.toString(),
      purchase_limit: ticket.purchase_limit?.toString() || '0',
      group_size: ticket.group_size?.toString() || '2',
      transfer_fees_to_guest: ticket.transfer_fees_to_guest || false,
    })
    setShowTicketModal(true)
  }

  const handleDuplicateTicket = (ticket: Ticket) => {
    const newTicket: Ticket = {
      id: Date.now().toString(),
      type_name: `${ticket.type_name} (Copy)`,
      description: ticket.description || '',
      price: ticket.price,
      quantity: ticket.quantity,
      available: ticket.available,
      is_group_ticket: ticket.is_group_ticket,
      group_size: ticket.group_size,
      is_free: ticket.is_free,
      purchase_limit: ticket.purchase_limit,
      transfer_fees_to_guest: ticket.transfer_fees_to_guest,
    }
    setTickets([...tickets, newTicket])
  }

  const handleDeleteTicket = (ticketId: string) => {
    if (window.confirm('Are you sure you want to delete this ticket?')) {
      setTickets(tickets.filter((t) => t.id !== ticketId))
    }
  }

  const handleTicketFormSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!ticketForm.type_name) {
      alert('Please enter a ticket name')
      return
    }

    if (!ticketForm.is_free && (!ticketForm.price || parseFloat(ticketForm.price) < 0)) {
      alert('Please enter a valid price')
      return
    }

    const quantity = ticketForm.stock_type === 'unlimited' ? null : parseInt(ticketForm.quantity || '0')
    if (ticketForm.stock_type === 'limited' && (isNaN(quantity!) || quantity! <= 0)) {
      alert('Please enter a valid quantity')
      return
    }

    const price = ticketForm.is_free ? 0 : parseFloat(ticketForm.price || '0')
    const groupSize = ticketForm.is_single_ticket ? null : parseInt(ticketForm.group_size || '2')

    const ticketData: Ticket = {
      id: editingTicket?.id || Date.now().toString(),
      type_name: ticketForm.type_name,
      description: ticketForm.description,
      price: price,
      quantity: quantity,
      available: quantity,
      is_group_ticket: !ticketForm.is_single_ticket,
      group_size: groupSize,
      is_free: ticketForm.is_free,
      purchase_limit: parseInt(ticketForm.purchase_limit || '0'),
      transfer_fees_to_guest: ticketForm.transfer_fees_to_guest,
    }

    if (editingTicket) {
      setTickets(tickets.map((t) => (t.id === editingTicket.id ? ticketData : t)))
    } else {
      setTickets([...tickets, ticketData])
    }

    setShowTicketModal(false)
    setEditingTicket(null)
    setTicketForm({
      is_single_ticket: true,
      is_free: true,
      type_name: '',
      description: '',
      stock_type: 'limited',
      quantity: '',
      price: '',
      purchase_limit: '0',
      group_size: '2',
      transfer_fees_to_guest: false,
    })
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN',
      minimumFractionDigits: 0,
    }).format(amount)
  }

  const handleTicketsSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Move to next step
    setCurrentStep(4)
  }

  // Clear saved draft when event is successfully created
  const clearDraft = () => {
    localStorage.removeItem('createEventDraft')
  }

  // Handle promotion payment
  const handlePromotionPayment = async () => {
    if (!selectedPromotionPlan || !userEmail) {
      alert('Please select a promotion plan and ensure you are logged in')
      return
    }

    try {
      // Initialize payment through backend
      const response = await fetch(`${API_BASE_URL}/payments/initialize`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
        },
        body: JSON.stringify({
          provider: 'paystack',
          amount: selectedPromotionPlan.amount,
          email: userEmail,
          currency: 'NGN',
          metadata: {
            promotion_plan_id: selectedPromotionPlan.id,
            type: 'event_promotion',
          },
        }),
      })

      const data = await response.json()

      if (!data.success) {
        throw new Error(data.message || 'Failed to initialize payment')
      }

      // Get Paystack public key
      const PAYSTACK_PUBLIC_KEY =
        data.data?.paystack_public_key || (import.meta as any).env?.VITE_PAYSTACK_PUBLIC_KEY

      if (!PAYSTACK_PUBLIC_KEY) {
        throw new Error('Paystack public key is not configured')
      }

      // Initialize Paystack payment modal
      if (window.PaystackPop) {
        const handler = window.PaystackPop.setup({
          key: PAYSTACK_PUBLIC_KEY,
          email: userEmail,
          amount: Math.round(selectedPromotionPlan.amount * 100), // Convert to kobo
          currency: 'NGN',
          ref: data.data.reference,
          metadata: {
            custom_fields: [
              {
                display_name: 'Promotion Plan',
                variable_name: 'promotion_plan',
                value: selectedPromotionPlan.name,
              },
            ],
          },
          callback: async (response: any) => {
            // Payment successful - verify payment
            try {
              const verifyResponse = await fetch(`${API_BASE_URL}/payments/verify`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
                },
                body: JSON.stringify({
                  provider: 'paystack',
                  transactionIdOrReference: response.reference,
                }),
              })

              const verifyData = await verifyResponse.json()

              if (verifyData.success && verifyData.data.status === 'success') {
                setPromotionPaymentCompleted(true)
                alert('Promotion payment completed successfully!')
              } else {
                throw new Error('Payment verification failed')
              }
            } catch (error: any) {
              console.error('Payment verification error:', error)
              alert('Payment completed but verification failed. Please contact support.')
            }
          },
          onClose: () => {
            alert('Payment was cancelled. You can try again.')
          },
        })

        handler.openIframe()
      } else {
        // Fallback: redirect to payment URL
        if (data.data?.authorization_url) {
          window.location.href = data.data.authorization_url
        } else {
          throw new Error('Payment URL not available')
        }
      }
    } catch (error: any) {
      console.error('Payment initialization error:', error)
      alert(error.message || 'Failed to initialize payment. Please try again.')
    }
  }

  // Handle event publishing
  const handlePublishEvent = async () => {
    // Validate required fields
    if (!eventName || !eventDescription || !eventCategory || !startDate || !startTime || !endDate || !endTime) {
      alert('Please fill in all required fields')
      return
    }

    if (eventType === 'Physical' && (!venueName || !address || !city || !country || !state)) {
      alert('Please fill in all location fields')
      return
    }

    if (!coverPhoto) {
      alert('Please upload a cover photo')
      return
    }

    if (tickets.length === 0) {
      alert('Please add at least one ticket')
      return
    }

    if (wantsPromotion && !promotionPaymentCompleted) {
      alert('Please complete promotion payment first')
      return
    }

    setIsPublishing(true)

    try {
      // Prepare form data
      const formData = new FormData()
      formData.append('title', eventName)
      formData.append('description', eventDescription)
      formData.append('venue', eventType === 'Physical' ? venueName : 'Virtual Event')
      formData.append('start_date', `${startDate}T${startTime}`)
      formData.append('end_date', `${endDate}T${endTime}`)
      formData.append('category_id', eventCategory)
      formData.append('status', 'published')
      formData.append('commission_paid_by', 'attendee')

      // Location data
      if (eventType === 'Physical') {
        formData.append('location[address]', address)
        formData.append('location[city]', city)
        formData.append('location[state]', state)
        formData.append('location[country]', country)
        formData.append('location[latitude]', '0.0') // TODO: Get actual coordinates
        formData.append('location[longitude]', '0.0')
      } else {
        formData.append('location[address]', 'Virtual')
        formData.append('location[city]', '')
        formData.append('location[state]', '')
        formData.append('location[country]', '')
        formData.append('location[latitude]', '0.0')
        formData.append('location[longitude]', '0.0')
      }

      // Cover photo
      formData.append('cover_image', coverPhoto)

      // Promotion plan
      if (wantsPromotion && selectedPromotionPlan) {
        formData.append('promotion_plan', selectedPromotionPlan.id)
      }

      // Create event
      const response = await fetch(`${API_BASE_URL}/events`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
        },
        body: formData,
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to create event')
      }

      const eventId = data.data.id

      // Create tickets
      for (const ticket of tickets) {
        const ticketData = {
          event_id: eventId,
          type_name: ticket.type_name,
          description: ticket.description || null,
          price: ticket.price,
          quantity: ticket.quantity,
          is_group_ticket: ticket.is_group_ticket,
          group_size: ticket.group_size,
          sale_start_date: startDate,
          sale_end_date: endDate,
        }

        await fetch(`${API_BASE_URL}/tickets`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('accessToken')}`,
          },
          body: JSON.stringify(ticketData),
        })
      }

      // Clear draft
      clearDraft()

      // Show success message and redirect
      alert('Event published successfully!')
      navigate('/dashboard')
    } catch (error: any) {
      console.error('Error publishing event:', error)
      alert(error.message || 'Failed to publish event. Please try again.')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleOverviewSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    // Validate required fields
    if (!eventName || !eventDescription || !eventCategory || !startDate || !startTime || !endDate || !endTime) {
      alert('Please fill in all required fields')
      return
    }
    
    // Validate location fields if event type is Physical
    if (eventType === 'Physical') {
      if (!venueName || !address || !city || !country || !state) {
        alert('Please fill in all location fields')
        return
      }
    }
    
    // Move to next step
    setCurrentStep(2)
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Breadcrumbs */}
      <nav className="mb-6">
        <ol className="flex items-center space-x-2 text-sm text-text-secondary">
          <li>
            <button onClick={() => navigate('/dashboard')} className="hover:text-primary transition-colors">
              Home
            </button>
          </li>
          <li>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </li>
          <li className="text-text-primary font-medium">Create Event</li>
        </ol>
      </nav>

      {/* Page Title */}
      <h1 className="text-3xl font-bold text-text-primary mb-8">Create Event</h1>

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.number} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-colors ${
                    currentStep === step.number
                      ? 'bg-primary text-white'
                      : currentStep > step.number
                      ? 'bg-primary text-white'
                      : 'bg-surface border-2 border-border text-text-secondary'
                  }`}
                >
                  {currentStep > step.number ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    step.number
                  )}
                </div>
                <span
                  className={`mt-2 text-sm font-medium ${
                    currentStep === step.number
                      ? 'text-primary'
                      : currentStep > step.number
                      ? 'text-primary'
                      : 'text-text-secondary'
                  }`}
                >
                  {step.label}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-4 ${
                    currentStep > step.number ? 'bg-primary' : 'bg-border'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Form Content */}
      {currentStep === 1 && (
        <form onSubmit={handleOverviewSubmit} className="space-y-6">
          <h2 className="text-2xl font-bold text-text-primary mb-6">Overview</h2>

          {/* Event Name */}
          <div>
            <label htmlFor="eventName" className="block text-sm font-medium text-text-primary mb-2">
              Event Name
            </label>
            <input
              type="text"
              id="eventName"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
              placeholder="Type Your Event Name Here"
              required
            />
          </div>

          {/* Event Description */}
          <div>
            <label htmlFor="eventDescription" className="block text-sm font-medium text-text-primary mb-2">
              Event Description
            </label>
            <textarea
              id="eventDescription"
              value={eventDescription}
              onChange={(e) => setEventDescription(e.target.value)}
              rows={4}
              className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary resize-none"
              placeholder="Type Your Event Description Here"
              required
            />
          </div>

          {/* Event Type */}
          <div>
            <label htmlFor="eventType" className="block text-sm font-medium text-text-primary mb-2">
              Event Type
            </label>
            <CustomDropdown
              options={[
                { value: 'Physical', label: 'Physical' },
                { value: 'Virtual', label: 'Virtual' },
              ]}
              value={eventType}
              onChange={(value) => setEventType(value as 'Physical' | 'Virtual')}
              placeholder="Select Event Type"
              required
            />
          </div>

          {/* Location Section */}
          {eventType === 'Physical' && (
            <div className="space-y-6">
              <h3 className="text-xl font-bold text-text-primary">Location</h3>

              {/* Venue Name */}
              <div>
                <label htmlFor="venueName" className="block text-sm font-medium text-text-primary mb-2">
                  Venue Name <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="venueName"
                  value={venueName}
                  onChange={(e) => setVenueName(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="e.g., National Stadium"
                  required
                />
              </div>

              {/* Address */}
              <div>
                <label htmlFor="address" className="block text-sm font-medium text-text-primary mb-2">
                  Address <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                  placeholder="Street address"
                  required
                />
              </div>

              {/* City, Country, State Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* City */}
                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-text-primary mb-2">
                    City <span className="text-error">*</span>
                  </label>
                  <input
                    type="text"
                    id="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                    placeholder="City"
                    required
                  />
                </div>

                {/* Country */}
                <div>
                  <label htmlFor="country" className="block text-sm font-medium text-text-primary mb-2">
                    Country <span className="text-error">*</span>
                  </label>
                  <CustomDropdown
                    options={countries}
                    value={country}
                    onChange={setCountry}
                    placeholder="Select a country"
                    required
                  />
                </div>

                {/* State */}
                <div>
                  <label htmlFor="state" className="block text-sm font-medium text-text-primary mb-2">
                    State <span className="text-error">*</span>
                  </label>
                  <CustomDropdown
                    options={country ? (statesByCountry[country] || []) : []}
                    value={state}
                    onChange={setState}
                    placeholder={country ? 'Select state' : 'Select country first'}
                    required
                    disabled={!country}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Event Category */}
          <div>
            <label htmlFor="eventCategory" className="block text-sm font-medium text-text-primary mb-2">
              Event Category
            </label>
            <CustomDropdown
              options={
                loadingCategories
                  ? []
                  : categories.map((category) => ({
                      value: category.id,
                      label: category.name,
                    }))
              }
              value={eventCategory}
              onChange={setEventCategory}
              placeholder={loadingCategories ? 'Loading categories...' : 'Select One'}
              required
              disabled={loadingCategories}
            />
          </div>

          {/* Location Tips */}
          <div>
            <label htmlFor="locationTips" className="block text-sm font-medium text-text-primary mb-2">
              Location Tips
            </label>
            <textarea
              id="locationTips"
              value={locationTips}
              onChange={(e) => setLocationTips(e.target.value)}
              rows={3}
              className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary resize-none"
              placeholder="Type Your Location Tips Here"
            />
          </div>

          {/* Start Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="startDate" className="block text-sm font-medium text-text-primary mb-2">
                Start Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="startDate"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary pr-10"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="startTime" className="block text-sm font-medium text-text-primary mb-2">
                Time
              </label>
              <div className="relative">
                <input
                  type="time"
                  id="startTime"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary pr-10"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* End Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="endDate" className="block text-sm font-medium text-text-primary mb-2">
                End Date
              </label>
              <div className="relative">
                <input
                  type="date"
                  id="endDate"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary pr-10"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
            </div>
            <div>
              <label htmlFor="endTime" className="block text-sm font-medium text-text-primary mb-2">
                Time
              </label>
              <div className="relative">
                <input
                  type="time"
                  id="endTime"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary pr-10"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                  <svg className="w-5 h-5 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Save & Continue Button */}
          <div className="pt-6">
            <button
              type="submit"
              className="w-full md:w-auto px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors flex items-center justify-center space-x-2"
            >
              <span>Save & Continue</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      )}

      {/* Step 2: Cover Photo */}
      {currentStep === 2 && (
        <form onSubmit={handleCoverPhotoSubmit} className="space-y-6">
          <h2 className="text-2xl font-bold text-text-primary mb-6">Upload Event Cover Photo</h2>

          {/* Upload Instructions */}
          <div className="bg-surface border border-border rounded-button p-6 space-y-4">
            <h3 className="text-lg font-semibold text-text-primary">Upload Requirements</h3>
            <div className="space-y-2 text-sm text-text-secondary">
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <span className="font-medium text-text-primary">Accepted Formats:</span> JPG, PNG, WebP
                </div>
              </div>
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <span className="font-medium text-text-primary">Maximum File Size:</span> 5MB
                </div>
              </div>
              <div className="flex items-start space-x-2">
                <svg className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <span className="font-medium text-text-primary">Dimensions:</span> Any dimension/size accepted. Images will be displayed in their original dimensions without cropping. Square images (1:1) are recommended for best display on event cards.
                </div>
              </div>
            </div>
          </div>

          {/* File Upload Area */}
          <div>
            <label htmlFor="coverPhoto" className="block text-sm font-medium text-text-primary mb-2">
              Event Cover Photo <span className="text-error">*</span>
            </label>
            
            {!coverPhotoPreview ? (
              <div className="border-2 border-dashed border-border rounded-button p-8 text-center hover:border-primary transition-colors">
                <input
                  type="file"
                  id="coverPhoto"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleCoverPhotoChange}
                  className="hidden"
                />
                <label
                  htmlFor="coverPhoto"
                  className="cursor-pointer flex flex-col items-center space-y-4"
                >
                  <svg className="w-12 h-12 text-text-secondary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <div>
                    <span className="text-primary font-medium">Click to upload</span>
                    <span className="text-text-secondary"> or drag and drop</span>
                  </div>
                  <p className="text-sm text-text-secondary">
                    JPG, PNG or WebP (max. 5MB, any dimensions accepted)
                  </p>
                </label>
              </div>
            ) : (
              <div className="relative">
                <div className="border border-border rounded-button overflow-hidden flex items-center justify-center bg-surface">
                  <img
                    src={coverPhotoPreview}
                    alt="Cover photo preview"
                    className="max-w-full max-h-96 w-auto h-auto object-contain"
                    style={{ aspectRatio: '1/1' }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRemoveCoverPhoto}
                  className="absolute top-4 right-4 bg-error text-white p-2 rounded-full hover:bg-error/90 transition-colors"
                  aria-label="Remove cover photo"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <div className="mt-2 text-sm text-text-secondary">
                  {coverPhoto && (
                    <p>
                      File: {coverPhoto.name} ({(coverPhoto.size / (1024 * 1024)).toFixed(2)}MB)
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Error Message */}
            {coverPhotoError && (
              <div className="mt-2 p-3 bg-error/10 border border-error/20 rounded-button">
                <p className="text-sm text-error flex items-center space-x-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{coverPhotoError}</span>
                </p>
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="pt-6 flex flex-col sm:flex-row gap-4">
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className="w-full sm:w-auto px-8 py-3 bg-surface border border-border text-text-primary font-semibold rounded-button hover:bg-surface/80 transition-colors"
            >
              Back
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors flex items-center justify-center space-x-2"
            >
              <span>Save & Continue</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      )}

      {/* Step 3: Tickets */}
      {currentStep === 3 && (
        <form onSubmit={handleTicketsSubmit} className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <h2 className="text-2xl font-bold text-text-primary">Tickets</h2>
            <button
              type="button"
              onClick={handleAddTicket}
              className="px-6 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
            >
              Add New Ticket
            </button>
          </div>

          {/* Tickets Table */}
          {tickets.length === 0 ? (
            <div className="bg-surface border border-border rounded-button p-12 text-center">
              <svg className="w-16 h-16 text-text-secondary mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
              </svg>
              <p className="text-text-secondary mb-4">No tickets added yet</p>
              <button
                type="button"
                onClick={handleAddTicket}
                className="px-6 py-2 bg-primary text-white font-medium rounded-button hover:bg-primary/90 transition-colors"
              >
                Add Your First Ticket
              </button>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-button overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-primary/10">
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary w-12"></th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Ticket Name</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Ticket Details</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Ticket Quantity</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Price</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-text-primary">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tickets.map((ticket) => (
                      <tr key={ticket.id} className="border-t border-border hover:bg-surface/50 transition-colors">
                        <td className="px-4 py-4">
                          <svg className="w-5 h-5 text-text-secondary cursor-move" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
                          </svg>
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-text-primary">{ticket.type_name}</td>
                        <td className="px-4 py-4 text-sm text-text-secondary max-w-md">
                          <p className="truncate" title={ticket.description || 'No description'}>
                            {ticket.description || 'Lorem Ipsum Dolor Sit Amet, Consectetur Adipiscing Elit, Sed Do Eiusmod Tempor Incididunt Ut Labore'}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-sm text-text-secondary">
                          {ticket.quantity === null ? '0/Unlimited' : `0/${ticket.quantity}`}
                        </td>
                        <td className="px-4 py-4 text-sm font-medium text-text-primary">
                          {ticket.is_free ? 'Free' : formatCurrency(ticket.price)}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center space-x-3">
                            <button
                              type="button"
                              onClick={() => handleEditTicket(ticket)}
                              className="p-2 text-text-secondary hover:text-primary transition-colors"
                              aria-label="Edit ticket"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateTicket(ticket)}
                              className="p-2 text-text-secondary hover:text-primary transition-colors"
                              aria-label="Duplicate ticket"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                              </svg>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTicket(ticket.id)}
                              className="p-2 text-error hover:text-error/80 transition-colors"
                              aria-label="Delete ticket"
                            >
                              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="pt-6 flex flex-col sm:flex-row gap-4 justify-between">
            <button
              type="button"
              onClick={() => setCurrentStep(2)}
              className="text-primary hover:text-primary/80 transition-colors flex items-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors flex items-center justify-center space-x-2 ml-auto"
            >
              <span>Save & Continue</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </form>
      )}

      {/* Ticket Modal */}
      {showTicketModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-background border border-border rounded-button max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-text-primary">
                  {editingTicket ? 'Edit Ticket' : 'Add New Ticket'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowTicketModal(false)
                    setEditingTicket(null)
                    setTicketForm({
                      is_single_ticket: true,
                      is_free: true,
                      type_name: '',
                      description: '',
                      stock_type: 'limited',
                      quantity: '',
                      price: '',
                      purchase_limit: '0',
                      group_size: '2',
                      transfer_fees_to_guest: false,
                    })
                  }}
                  className="text-text-secondary hover:text-text-primary transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleTicketFormSubmit} className="space-y-6">
                {/* Ticket Type Selection - Radio Buttons */}
                <div className="flex items-center space-x-6">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={ticketForm.is_single_ticket}
                      onChange={() => setTicketForm({ ...ticketForm, is_single_ticket: true })}
                      className="w-5 h-5 text-primary focus:ring-primary border-2 checked:border-primary"
                    />
                    <span className={`text-sm font-medium ${ticketForm.is_single_ticket ? 'text-text-primary' : 'text-text-secondary'}`}>
                      Single Ticket
                    </span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={!ticketForm.is_single_ticket}
                      onChange={() => setTicketForm({ ...ticketForm, is_single_ticket: false })}
                      className="w-5 h-5 text-primary focus:ring-primary border-2 checked:border-primary"
                    />
                    <span className={`text-sm font-medium ${!ticketForm.is_single_ticket ? 'text-text-primary' : 'text-text-secondary'}`}>
                      Group Ticket
                    </span>
                  </label>
                </div>

                {/* Two Column Layout */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left Column */}
                  <div className="space-y-4">
                    {/* Ticket Type - Free/Paid Toggle */}
                    <div>
                      <label className="block text-sm font-medium text-text-primary mb-2">
                        Ticket Type
                      </label>
                      <div className="flex border border-border rounded-button overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setTicketForm({ ...ticketForm, is_free: true, price: '' })}
                          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                            ticketForm.is_free
                              ? 'bg-primary text-white'
                              : 'bg-transparent text-text-secondary hover:bg-surface'
                          }`}
                        >
                          Free
                        </button>
                        <button
                          type="button"
                          onClick={() => setTicketForm({ ...ticketForm, is_free: false })}
                          className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                            !ticketForm.is_free
                              ? 'bg-primary text-white'
                              : 'bg-transparent text-text-secondary hover:bg-surface'
                          }`}
                        >
                          Paid
                        </button>
                      </div>
                    </div>

                    {/* Ticket Name */}
                    <div>
                      <label htmlFor="ticketName" className="block text-sm font-medium text-text-primary mb-2">
                        Ticket Name
                      </label>
                      <input
                        type="text"
                        id="ticketName"
                        value={ticketForm.type_name}
                        onChange={(e) => setTicketForm({ ...ticketForm, type_name: e.target.value })}
                        className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                        placeholder="Enter Your Ticket Name"
                        required
                      />
                    </div>

                    {/* Ticket Description */}
                    <div>
                      <label htmlFor="ticketDescription" className="block text-sm font-medium text-text-primary mb-2">
                        Ticket Description
                      </label>
                      <div className="relative">
                        <textarea
                          id="ticketDescription"
                          value={ticketForm.description}
                          onChange={(e) => {
                            if (e.target.value.length <= 300) {
                              setTicketForm({ ...ticketForm, description: e.target.value })
                            }
                          }}
                          rows={4}
                          className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary resize-none pr-16"
                          placeholder="Describe Your Ticket Here"
                          maxLength={300}
                        />
                        <span className="absolute top-3 right-3 text-xs text-text-secondary">
                          {ticketForm.description.length}/300
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-4">
                    {/* Ticket Stock */}
                    <div>
                      <label htmlFor="ticketStock" className="block text-sm font-medium text-text-primary mb-2">
                        Ticket Stock
                      </label>
                      <CustomDropdown
                        options={[
                          { value: 'limited', label: 'Limited Stock' },
                          { value: 'unlimited', label: 'Unlimited Stock' },
                        ]}
                        value={ticketForm.stock_type}
                        onChange={(value) => setTicketForm({ ...ticketForm, stock_type: value, quantity: value === 'unlimited' ? '' : ticketForm.quantity })}
                        placeholder="Select stock type"
                      />
                    </div>

                    {/* Quantity */}
                    {ticketForm.stock_type === 'limited' && (
                      <div>
                        <label htmlFor="quantity" className="block text-sm font-medium text-text-primary mb-2">
                          Quantity
                        </label>
                        <input
                          type="number"
                          id="quantity"
                          value={ticketForm.quantity}
                          onChange={(e) => setTicketForm({ ...ticketForm, quantity: e.target.value })}
                          className="w-full px-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                          placeholder="0"
                          min="1"
                          required={ticketForm.stock_type === 'limited'}
                        />
                      </div>
                    )}

                    {/* Ticket Price / Group Price */}
                    {!ticketForm.is_free && (
                      <div>
                        <label htmlFor="ticketPrice" className="block text-sm font-medium text-text-primary mb-2">
                          {ticketForm.is_single_ticket ? 'Ticket Price' : 'Group Price'}
                        </label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary">₦</span>
                          <input
                            type="number"
                            id="ticketPrice"
                            value={ticketForm.price}
                            onChange={(e) => setTicketForm({ ...ticketForm, price: e.target.value })}
                            className="w-full pl-8 pr-4 py-3 bg-transparent border border-border rounded-button focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
                            placeholder="0"
                            min="0"
                            step="0.01"
                            required={!ticketForm.is_free}
                          />
                        </div>
                      </div>
                    )}

                    {/* Ticket Purchase Limit */}
                    <div>
                      <label htmlFor="purchaseLimit" className="block text-sm font-medium text-text-primary mb-2">
                        Ticket Purchase Limit
                      </label>
                      <CustomDropdown
                        options={[
                          { value: '0', label: '0 (No limit)' },
                          { value: '1', label: '1' },
                          { value: '2', label: '2' },
                          { value: '3', label: '3' },
                          { value: '4', label: '4' },
                          { value: '5', label: '5' },
                          { value: '10', label: '10' },
                        ]}
                        value={ticketForm.purchase_limit}
                        onChange={(value) => setTicketForm({ ...ticketForm, purchase_limit: value })}
                        placeholder="Select purchase limit"
                      />
                    </div>

                    {/* Group Size (only for group tickets) */}
                    {!ticketForm.is_single_ticket && (
                      <div>
                        <label htmlFor="groupSize" className="block text-sm font-medium text-text-primary mb-2">
                          Group Size
                        </label>
                        <CustomDropdown
                          options={[
                            { value: '2', label: '2' },
                            { value: '3', label: '3' },
                            { value: '4', label: '4' },
                            { value: '5', label: '5' },
                            { value: '6', label: '6' },
                            { value: '8', label: '8' },
                            { value: '10', label: '10' },
                          ]}
                          value={ticketForm.group_size}
                          onChange={(value) => setTicketForm({ ...ticketForm, group_size: value })}
                          placeholder="Select group size"
                        />
                      </div>
                    )}

                    {/* Transfer Fees To Guest */}
                    <div>
                      <label className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={ticketForm.transfer_fees_to_guest}
                          onChange={(e) => setTicketForm({ ...ticketForm, transfer_fees_to_guest: e.target.checked })}
                          className="w-4 h-4 text-primary focus:ring-primary border-border rounded"
                        />
                        <span className="text-sm text-text-primary">Transfer Fees To Guest</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Form Actions */}
                <div className="flex flex-col sm:flex-row gap-4 pt-4 justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTicketModal(false)
                      setEditingTicket(null)
                      setTicketForm({
                        is_single_ticket: true,
                        is_free: true,
                        type_name: '',
                        description: '',
                        stock_type: 'limited',
                        quantity: '',
                        price: '',
                        purchase_limit: '0',
                        group_size: '2',
                        transfer_fees_to_guest: false,
                      })
                    }}
                    className="px-6 py-3 text-primary font-semibold hover:text-primary/80 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                  >
                    {editingTicket ? 'Update Ticket' : 'Add New Ticket'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Review & Publish */}
      {currentStep === 4 && (
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-text-primary mb-6">Review & Publish</h2>

          {/* Event Overview Review */}
          <div className="bg-surface border border-border rounded-button p-6 space-y-4">
            <h3 className="text-lg font-semibold text-text-primary">Event Overview</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-text-secondary">Event Name:</span>
                <p className="text-text-primary font-medium mt-1">{eventName || 'Not set'}</p>
              </div>
              <div>
                <span className="text-text-secondary">Event Type:</span>
                <p className="text-text-primary font-medium mt-1">{eventType}</p>
              </div>
              <div className="md:col-span-2">
                <span className="text-text-secondary">Description:</span>
                <p className="text-text-primary mt-1">{eventDescription || 'Not set'}</p>
              </div>
              {eventType === 'Physical' && (
                <>
                  <div>
                    <span className="text-text-secondary">Venue:</span>
                    <p className="text-text-primary font-medium mt-1">{venueName || 'Not set'}</p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Location:</span>
                    <p className="text-text-primary font-medium mt-1">
                      {address ? `${address}, ${city}, ${state}, ${country}` : 'Not set'}
                    </p>
                  </div>
                </>
              )}
              <div>
                <span className="text-text-secondary">Start Date & Time:</span>
                <p className="text-text-primary font-medium mt-1">
                  {startDate && startTime ? `${startDate} at ${startTime}` : 'Not set'}
                </p>
              </div>
              <div>
                <span className="text-text-secondary">End Date & Time:</span>
                <p className="text-text-primary font-medium mt-1">
                  {endDate && endTime ? `${endDate} at ${endTime}` : 'Not set'}
                </p>
              </div>
            </div>
          </div>

          {/* Cover Photo Review */}
          {coverPhotoPreview && (
            <div className="bg-surface border border-border rounded-button p-6">
              <h3 className="text-lg font-semibold text-text-primary mb-4">Cover Photo</h3>
              <div className="w-48 h-48 border border-border rounded-button overflow-hidden">
                <img
                  src={coverPhotoPreview}
                  alt="Cover photo preview"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          )}

          {/* Tickets Review */}
          <div className="bg-surface border border-border rounded-button p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Tickets ({tickets.length})</h3>
            {tickets.length === 0 ? (
              <p className="text-text-secondary">No tickets added</p>
            ) : (
              <div className="space-y-3">
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="border border-border rounded-button p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-text-primary">{ticket.type_name}</h4>
                        {ticket.description && (
                          <p className="text-sm text-text-secondary mt-1">{ticket.description}</p>
                        )}
                        <div className="flex items-center space-x-4 mt-2 text-sm">
                          <span className="text-text-secondary">
                            Quantity: {ticket.quantity === null ? 'Unlimited' : ticket.quantity}
                          </span>
                          <span className="text-text-primary font-medium">
                            Price: {ticket.is_free ? 'Free' : formatCurrency(ticket.price)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Promotion Section */}
          <div className="bg-surface border border-border rounded-button p-6 space-y-4">
            <label className="flex items-center space-x-3 cursor-pointer">
              <input
                type="checkbox"
                checked={wantsPromotion}
                onChange={(e) => {
                  setWantsPromotion(e.target.checked)
                  if (!e.target.checked) {
                    setSelectedPromotionPlan(null)
                    setPromotionPaymentCompleted(false)
                  }
                }}
                className="w-5 h-5 text-primary focus:ring-primary border-border rounded"
              />
              <span className="text-lg font-semibold text-text-primary">Promote Event</span>
            </label>

            {wantsPromotion && (
              <div className="mt-4 space-y-4">
                {loadingPromotionPlans ? (
                  <p className="text-text-secondary">Loading promotion plans...</p>
                ) : promotionPlans.length > 0 ? (
                  <>
                    <h4 className="font-medium text-text-primary">Select Promotion Plan</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {promotionPlans.map((plan) => (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPromotionPlan(plan)}
                          className={`p-4 border-2 rounded-button text-left transition-colors ${
                            selectedPromotionPlan?.id === plan.id
                              ? 'border-primary bg-primary/5'
                              : 'border-border hover:border-primary/50'
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <h5 className="font-semibold text-text-primary">{plan.name}</h5>
                            <span className="text-primary font-bold">{formatCurrency(plan.amount)}</span>
                          </div>
                          <p className="text-sm text-text-secondary mb-2">
                            {plan.duration_days} {plan.duration_days === 1 ? 'day' : 'days'}
                          </p>
                          {plan.description && (
                            <p className="text-sm text-text-secondary">{plan.description}</p>
                          )}
                        </button>
                      ))}
                    </div>

                    {selectedPromotionPlan && !promotionPaymentCompleted && (
                      <button
                        type="button"
                        onClick={handlePromotionPayment}
                        className="w-full md:w-auto px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors"
                      >
                        Pay {formatCurrency(selectedPromotionPlan.amount)} to Promote
                      </button>
                    )}

                    {promotionPaymentCompleted && (
                      <div className="p-4 bg-green-50 border border-green-200 rounded-button">
                        <p className="text-green-800 flex items-center space-x-2">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span>Promotion payment completed successfully!</span>
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-text-secondary">No promotion plans available</p>
                )}
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="pt-6 flex flex-col sm:flex-row gap-4 justify-between">
            <button
              type="button"
              onClick={() => setCurrentStep(3)}
              className="text-primary hover:text-primary/80 transition-colors flex items-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={handlePublishEvent}
              disabled={isPublishing || (wantsPromotion && !promotionPaymentCompleted)}
              className="w-full sm:w-auto px-8 py-3 bg-primary text-white font-semibold rounded-button hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              {isPublishing ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Publishing...</span>
                </>
              ) : (
                <span>Publish Event</span>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default CreateEventPage

