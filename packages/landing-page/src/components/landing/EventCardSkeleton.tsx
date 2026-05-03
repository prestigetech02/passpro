function EventCardSkeleton() {
  return (
    <div className="bg-background rounded-card overflow-hidden border border-border">
      {/* Image Skeleton */}
      <div className="w-full aspect-square bg-gradient-to-br from-surface to-surface/50 animate-pulse lg:h-48"></div>

      {/* Content Skeleton */}
      <div className="p-4">
        {/* Title Skeleton */}
        <div className="h-4 bg-surface rounded mb-2 animate-pulse"></div>
        <div className="h-4 bg-surface rounded mb-4 w-3/4 animate-pulse"></div>

        {/* Date Skeleton */}
        <div className="flex items-center mb-2">
          <div className="w-4 h-4 bg-surface rounded mr-2 animate-pulse"></div>
          <div className="h-3 bg-surface rounded w-24 animate-pulse"></div>
        </div>

        {/* Location Skeleton */}
        <div className="flex items-start mb-2">
          <div className="w-4 h-4 bg-surface rounded mr-2 mt-0.5 animate-pulse"></div>
          <div className="h-3 bg-surface rounded w-32 animate-pulse"></div>
        </div>

        {/* Price Skeleton */}
        <div className="h-3 bg-surface rounded w-16 mt-1 animate-pulse"></div>
      </div>
    </div>
  )
}

export default EventCardSkeleton

