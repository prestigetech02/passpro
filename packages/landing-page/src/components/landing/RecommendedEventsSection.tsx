import { useCurrency } from '../../contexts/CurrencyContext'
import EventCard from './EventCard'

interface Event {
  id: string
  title: string
  date: string
  location: string
  price?: number
  image: string
  category: string
}

// Placeholder events for recommended section
const placeholderEvents: Event[] = [
  {
    id: '1',
    title: 'Jazz Night Live',
    date: 'Fri, Dec 25',
    location: 'Blue Note Lounge, Lagos',
    price: 5000,
    image: '',
    category: 'Music',
  },
  {
    id: '2',
    title: 'Tech Conference 2025',
    date: 'Sat, Dec 26',
    location: 'Eko Convention Centre, Lagos',
    price: 15000,
    image: '',
    category: 'Conference',
  },
  {
    id: '3',
    title: 'Art Exhibition Opening',
    date: 'Sun, Dec 27',
    location: 'National Gallery, Lagos',
    price: 0,
    image: '',
    category: 'Art',
  },
  {
    id: '4',
    title: 'Food & Wine Festival',
    date: 'Mon, Dec 28',
    location: 'Victoria Island, Lagos',
    price: 8000,
    image: '',
    category: 'Food',
  },
  {
    id: '5',
    title: 'Comedy Night Special',
    date: 'Tue, Dec 29',
    location: 'Comedy Club, Lagos',
    price: 3000,
    image: '',
    category: 'Comedy',
  },
  {
    id: '6',
    title: 'Fitness Bootcamp',
    date: 'Wed, Dec 30',
    location: 'National Stadium, Lagos',
    price: 2000,
    image: '',
    category: 'Sports',
  },
  {
    id: '7',
    title: 'Photography Workshop',
    date: 'Thu, Dec 31',
    location: 'Creative Hub, Lagos',
    price: 10000,
    image: '',
    category: 'Workshop',
  },
  {
    id: '8',
    title: 'New Year Countdown',
    date: 'Fri, Jan 1',
    location: 'TBS, Lagos',
    price: 0,
    image: '',
    category: 'Festival',
  },
  {
    id: '9',
    title: 'Business Networking Mixer',
    date: 'Sat, Jan 2',
    location: 'Business Center, Lagos',
    price: 5000,
    image: '',
    category: 'Networking',
  },
  {
    id: '10',
    title: 'Dance Performance',
    date: 'Sun, Jan 3',
    location: 'Cultural Center, Lagos',
    price: 4000,
    image: '',
    category: 'Dance',
  },
]

function RecommendedEventsSection() {
  const { currency } = useCurrency()

  return (
    <section className="py-16 md:py-20 bg-background">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <h2 className="text-2xl font-bold text-text-primary mb-12 text-left">
          Recommended <span className="text-primary">Events</span>
        </h2>

        {/* Desktop: Grid (5 columns, 2 rows) */}
        <div className="hidden lg:grid lg:grid-cols-5 gap-6">
          {placeholderEvents.slice(0, 10).map((event) => (
            <EventCard key={event.id} event={event} currency={currency} />
          ))}
        </div>

        {/* Mobile & Tablet: 2 Independent Carousels (one per row) */}
        <div className="lg:hidden space-y-4">
          {/* Row 1 Carousel */}
          <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
            <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
              {placeholderEvents.slice(0, 5).map((event) => (
                <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                  <EventCard event={event} currency={currency} />
                </div>
              ))}
            </div>
          </div>
          {/* Row 2 Carousel */}
          <div className="overflow-x-auto pb-4 scrollbar-hide -mx-4 px-4 snap-x snap-mandatory scroll-smooth">
            <div className="flex gap-4 pl-4" style={{ width: 'max-content' }}>
              {placeholderEvents.slice(5, 10).map((event) => (
                <div key={event.id} className="flex-shrink-0 w-[48vw] sm:w-[45vw] snap-start">
                  <EventCard event={event} currency={currency} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default RecommendedEventsSection

