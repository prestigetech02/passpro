<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Event extends Model
{
    use HasFactory, HasUuids;

    /**
     * The primary key type.
     */
    protected $keyType = 'string';

    /**
     * Indicates if the IDs are auto-incrementing.
     */
    public $incrementing = false;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'id',
        'organizer_id',
        'title',
        'description',
        'venue',
        'location_latitude',
        'location_longitude',
        'location_address',
        'location_city',
        'location_state',
        'location_country',
        'start_date',
        'end_date',
        'cover_image_url',
        'category_id',
        'tags',
        'is_featured',
        'commission_paid_by',
        'status',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'is_featured' => 'boolean',
            'start_date' => 'datetime',
            'end_date' => 'datetime',
            'location_latitude' => 'decimal:8',
            'location_longitude' => 'decimal:8',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    /**
     * Get the organizer (user) who created this event.
     */
    public function organizer()
    {
        return $this->belongsTo(User::class, 'organizer_id');
    }

    /**
     * Get the category for this event.
     */
    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Get the tickets for this event.
     */
    public function tickets()
    {
        return $this->hasMany(Ticket::class);
    }

    /**
     * Get the ticket purchases for this event.
     */
    public function ticketPurchases()
    {
        return $this->hasMany(TicketPurchase::class);
    }

    /**
     * Get the chat rooms for this event.
     */
    public function chatRooms()
    {
        return $this->hasMany(ChatRoom::class);
    }

    /**
     * Get the bookmarks for this event.
     */
    public function bookmarks()
    {
        return $this->hasMany(Bookmark::class);
    }

    // Query Scopes

    /**
     * Scope a query to only include published events.
     */
    public function scopePublished($query)
    {
        return $query->where('status', 'published');
    }

    /**
     * Scope a query to only include upcoming events.
     */
    public function scopeUpcoming($query)
    {
        return $query->where('start_date', '>', now());
    }

    /**
     * Scope a query to only include featured events.
     */
    public function scopeFeatured($query)
    {
        return $query->where('is_featured', true);
    }

    /**
     * Scope a query to filter by category.
     */
    public function scopeByCategory($query, string $categoryId)
    {
        return $query->where('category_id', $categoryId);
    }

    /**
     * Scope a query to filter by city.
     */
    public function scopeByCity($query, string $city)
    {
        return $query->where('location_city', $city);
    }

    // Query Methods (ported from TypeScript)

    /**
     * Find events by organizer
     */
    public static function findByOrganizer(string $organizerId): \Illuminate\Database\Eloquent\Collection
    {
        return static::where('organizer_id', $organizerId)
            ->with(['tickets' => function ($query) {
                $query->select('event_id', DB::raw('MIN(price) as min_price'));
            }])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($event) {
                $minPrice = $event->tickets->min('price') ?? 0;
                $event->min_price = $minPrice;
                $event->is_free = $minPrice == 0 || $minPrice === null;
                return $event;
            });
    }

    /**
     * Get published events with filters
     */
    public static function findPublished(array $filters = []): \Illuminate\Database\Eloquent\Collection
    {
        $query = static::published();

        if (isset($filters['category_id'])) {
            $query->byCategory($filters['category_id']);
        }

        if (isset($filters['city'])) {
            $query->byCity($filters['city']);
        }

        if (isset($filters['featured']) && $filters['featured'] === true) {
            $query->featured();
        }

        if (isset($filters['upcoming']) && $filters['upcoming'] === true) {
            $query->upcoming();
        }

        $query->orderBy('is_featured', 'desc')
              ->orderBy('start_date', 'asc');

        if (isset($filters['limit'])) {
            $limit = max(1, (int) $filters['limit']);
            $offset = max(0, (int) ($filters['offset'] ?? 0));
            $query->limit($limit)->offset($offset);
        }

        return $query->get();
    }

    /**
     * Get published events with organizer info
     */
    public static function findPublishedWithOrganizer(array $filters = []): \Illuminate\Database\Eloquent\Collection
    {
        $minPriceSubquery = DB::table('tickets')
            ->select('event_id', DB::raw('MIN(price) as min_price'))
            ->groupBy('event_id');
        
        $query = static::published()
            ->with(['organizer:id,name,avatar', 'category:id,name'])
            ->leftJoinSub($minPriceSubquery, 'ticket_prices', function ($join) {
                $join->on('events.id', '=', 'ticket_prices.event_id');
            })
            ->select('events.*', 'ticket_prices.min_price');

        if (isset($filters['category_id'])) {
            $query->where('events.category_id', $filters['category_id']);
        }

        if (isset($filters['city'])) {
            $query->where('events.location_city', $filters['city']);
        }

        if (isset($filters['featured']) && $filters['featured'] === true) {
            $query->where('events.is_featured', true);
        }

        if (isset($filters['upcoming']) && $filters['upcoming'] === true) {
            $query->where('events.start_date', '>', now());
        }

        $query->orderBy('events.is_featured', 'desc')
              ->orderBy('events.start_date', 'asc');

        if (isset($filters['limit'])) {
            $limit = max(1, (int) $filters['limit']);
            $offset = max(0, (int) ($filters['offset'] ?? 0));
            $query->limit($limit)->offset($offset);
        }

        $events = $query->get();

        // Add bookmark status if userId is provided
        if (isset($filters['userId'])) {
            $eventIds = $events->pluck('id')->toArray();
            $bookmarkedEventIds = Bookmark::where('user_id', $filters['userId'])
                ->whereIn('event_id', $eventIds)
                ->pluck('event_id')
                ->toArray();

            $events->each(function ($event) use ($bookmarkedEventIds) {
                $event->is_bookmarked = in_array($event->id, $bookmarkedEventIds);
                $event->is_free = ($event->min_price == 0 || $event->min_price === null);
            });
        } else {
            $events->each(function ($event) {
                $event->is_bookmarked = false;
                $event->is_free = ($event->min_price == 0 || $event->min_price === null);
            });
        }

        return $events;
    }

    /**
     * Find event by ID with full details
     */
    public static function findByIdWithDetails(string $id, ?string $userId = null): ?self
    {
        $event = static::with(['organizer:id,name,avatar,email', 'category:id,name'])
            ->find($id);

        if (!$event) {
            return null;
        }

        // Calculate attendee count
        $event->attendee_count = TicketPurchase::where('event_id', $id)
            ->where('status', 'paid')
            ->distinct('user_id')
            ->count('user_id');

        // Get attendee avatars (top 5)
        $event->attendee_avatars = User::whereHas('ticketPurchases', function ($query) use ($id) {
            $query->where('event_id', $id)->where('status', 'paid');
        })
        ->whereNotNull('avatar')
        ->limit(5)
        ->pluck('avatar')
        ->toArray();

        // Get organizer stats
        if ($event->organizer_id) {
            $organizer = User::find($event->organizer_id);
            if ($organizer && $organizer->role === 'organizer') {
                $event->organizer_stats = [
                    'event_count' => static::where('organizer_id', $event->organizer_id)
                        ->where('status', 'published')
                        ->count(),
                    'follower_count' => Follow::where('following_id', $event->organizer_id)->count(),
                ];
            }
        }

        // Check if user has bookmarked
        if ($userId) {
            $event->is_bookmarked = Bookmark::where('user_id', $userId)
                ->where('event_id', $id)
                ->exists();
        } else {
            $event->is_bookmarked = false;
        }

        // Check if user is following organizer
        if ($userId && $event->organizer_id) {
            $event->is_following_organizer = Follow::where('follower_id', $userId)
                ->where('following_id', $event->organizer_id)
                ->exists();
        } else {
            $event->is_following_organizer = false;
        }

        return $event;
    }

    /**
     * Get popular events
     */
    public static function findPopular(int $limit = 20, ?string $userId = null): \Illuminate\Database\Eloquent\Collection
    {
        $ticketStatsSubquery = DB::table('ticket_purchases')
            ->select('event_id')
            ->selectRaw('COUNT(id) as ticket_count')
            ->selectRaw('SUM(CASE WHEN status = "paid" THEN quantity ELSE 0 END) as tickets_sold')
            ->where('status', 'paid')
            ->groupBy('event_id');
        
        $events = static::published()
            ->upcoming()
            ->with(['organizer:id,name,avatar'])
            ->leftJoinSub($ticketStatsSubquery, 'stats', function ($join) {
                $join->on('events.id', '=', 'stats.event_id');
            })
            ->select('events.*', 'stats.ticket_count', 'stats.tickets_sold')
            ->orderBy('events.is_featured', 'desc')
            ->orderBy('stats.tickets_sold', 'desc')
            ->orderBy('stats.ticket_count', 'desc')
            ->limit($limit)
            ->get();

        // Add bookmark status if userId is provided
        if ($userId) {
            $eventIds = $events->pluck('id')->toArray();
            $bookmarkedEventIds = Bookmark::where('user_id', $userId)
                ->whereIn('event_id', $eventIds)
                ->pluck('event_id')
                ->toArray();

            $events->each(function ($event) use ($bookmarkedEventIds) {
                $event->is_bookmarked = in_array($event->id, $bookmarkedEventIds);
            });
        } else {
            $events->each(function ($event) {
                $event->is_bookmarked = false;
            });
        }

        return $events;
    }

    /**
     * Find events near location using Haversine formula
     */
    public static function findNearby(
        float $latitude,
        float $longitude,
        float $radiusKm = 10,
        int $limit = 20
    ): \Illuminate\Database\Eloquent\Collection {
        $events = static::published()
            ->select('events.*')
            ->selectRaw('
                (6371 * acos(
                    cos(radians(?)) * cos(radians(events.location_latitude)) *
                    cos(radians(events.location_longitude) - radians(?)) +
                    sin(radians(?)) * sin(radians(events.location_latitude))
                )) AS distance
            ', [$latitude, $longitude, $latitude])
            ->havingRaw('distance < ?', [$radiusKm])
            ->orderBy('events.is_featured', 'desc')
            ->orderBy('distance', 'asc')
            ->limit($limit)
            ->get();

        return $events;
    }

    /**
     * Check if event belongs to organizer
     */
    public static function belongsToOrganizer(string $eventId, string $organizerId): bool
    {
        return static::where('id', $eventId)
            ->where('organizer_id', $organizerId)
            ->exists();
    }
}
