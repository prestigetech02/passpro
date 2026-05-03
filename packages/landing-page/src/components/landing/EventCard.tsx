import { Link } from 'react-router-dom'
import { slugify } from '../../utils/slugify'

interface Event {
  id: string
  title: string
  date: string
  location: string
  price?: number
  image: string
  category: string
}

interface EventCardProps {
  event: Event
  currency: {
    symbol: string
    code: string
  }
  featured?: boolean
}

function EventCard({ event, currency, featured = false }: EventCardProps) {
  const eventSlug = slugify(event.title)
  
  if (featured) {
    // Featured card design - more prominent and unique
    return (
      <Link to={`/events/${eventSlug}`} state={{ eventId: event.id }}>
        <div className="bg-background rounded-card overflow-hidden border border-border transition-all cursor-pointer">
          {/* Event Image */}
          <div className="relative w-full aspect-square bg-gradient-to-br from-primary/20 to-accent/20 overflow-hidden">
            {event.image ? (
              <img
                src={event.image}
                alt={event.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.style.display = 'none'
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-accent/30">
                <div className="text-4xl">🎫</div>
              </div>
            )}
            {/* Featured Badge - Top Right */}
            <div className="absolute top-3 right-3 bg-primary text-white text-xs font-bold px-3 py-1.5 rounded-full">
              Featured
            </div>
          </div>

          {/* Event Details */}
          <div className="p-5 bg-gradient-to-b from-background to-surface">
            <h3 className="text-[12px] lg:text-lg font-bold text-text-primary mb-3 line-clamp-2 min-h-[3.5rem]">
              {event.title}
            </h3>
            <div className="space-y-2 text-[10px] lg:text-sm">
              <div className="flex items-center text-text-secondary">
                <svg
                  className="w-3 h-3 lg:w-4 lg:h-4 mr-2 flex-shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                <span className="truncate font-medium">{event.date}</span>
              </div>
              <div className="flex items-start text-text-secondary">
                <svg
                  className="w-3 h-3 lg:w-4 lg:h-4 mr-2 flex-shrink-0 mt-0.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span className="line-clamp-2">{event.location}</span>
              </div>
              {/* Price */}
              <div className="pt-1">
                {event.price === 0 || event.price === undefined ? (
                  <span className="text-primary font-bold text-base">Free</span>
                ) : (
                  <span className="font-bold text-primary text-base">
                    {currency.symbol}{event.price.toLocaleString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </Link>
    )
  }
  
  // Regular card design
  return (
    <Link to={`/events/${eventSlug}`} state={{ eventId: event.id }}>
      <div className="bg-background rounded-card overflow-hidden border border-border hover:shadow-lg lg:hover:border-primary transition-all cursor-pointer">
      {/* Event Image */}
      <div className="relative w-full aspect-square bg-gradient-to-br from-primary/20 to-accent/20 overflow-hidden lg:h-48">
        {event.image ? (
          <img
            src={event.image}
            alt={event.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              // Fallback to gradient if image fails to load
              const target = e.target as HTMLImageElement
              target.style.display = 'none'
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/30 to-accent/30">
            <div className="text-4xl">🎫</div>
          </div>
        )}
      </div>

      {/* Event Details */}
      <div className="p-4">
        <h3 className="text-[12px] lg:text-base font-semibold text-text-primary mb-2 line-clamp-2 min-h-[3rem]">
          {event.title}
        </h3>
        <div className="space-y-1.5 text-[10px] lg:text-sm">
          <div className="flex items-center text-text-secondary">
            <svg
              className="w-3 h-3 lg:w-4 lg:h-4 mr-2 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span className="truncate">{event.date}</span>
          </div>
          <div className="flex items-start text-text-secondary">
            <svg
              className="w-3 h-3 lg:w-4 lg:h-4 mr-2 flex-shrink-0 mt-0.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <span className="line-clamp-2">{event.location}</span>
          </div>
          {/* Price */}
          <div className="pt-1">
            {event.price === 0 || event.price === undefined ? (
              <span className="text-primary font-bold">Free</span>
            ) : (
              <span className="font-bold text-primary">
                {currency.symbol}{event.price.toLocaleString()}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
    </Link>
  )
}

export default EventCard

