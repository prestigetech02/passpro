<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AdminBroadcast extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'admin_id',
        'title',
        'message',
        'broadcast_type',
        'target_event_id',
        'target_user_ids',
        'notification_type',
        'data',
        'status',
        'total_recipients',
        'success_count',
        'failure_count',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'target_user_ids' => 'array',
            'data' => 'array',
            'sent_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Relationships

    public function admin()
    {
        return $this->belongsTo(User::class, 'admin_id');
    }

    public function event()
    {
        return $this->belongsTo(Event::class, 'target_event_id');
    }
}
