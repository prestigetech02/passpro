<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    use HasFactory, HasUuids;

    protected $keyType = 'string';
    public $incrementing = false;

    protected $fillable = [
        'id',
        'key',
        'value',
        'description',
        'type',
        'category',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    // Query Methods

    /**
     * Find setting by key
     */
    public static function findByKey(string $key): ?self
    {
        return static::where('key', $key)->first();
    }

    /**
     * Get all settings, optionally filtered by category
     */
    public static function findAll(?string $category = null): \Illuminate\Database\Eloquent\Collection
    {
        $query = static::query();
        
        if ($category) {
            $query->where('category', $category);
        }
        
        return $query->orderBy('category')->orderBy('key')->get();
    }

    /**
     * Update setting by key
     */
    public static function updateByKey(string $key, array $data): ?self
    {
        $setting = static::findByKey($key);
        
        if (!$setting) {
            return null;
        }
        
        $setting->update($data);
        return $setting->fresh();
    }

    /**
     * Get setting value as typed value
     */
    public static function getValue(string $key, $defaultValue = null)
    {
        $setting = static::findByKey($key);
        
        if (!$setting) {
            if ($defaultValue !== null) {
                return $defaultValue;
            }
            throw new \Exception("Setting with key \"{$key}\" not found");
        }

        switch ($setting->type) {
            case 'boolean':
                return $setting->value === 'true' || $setting->value === '1';
            case 'number':
                return (float) $setting->value;
            case 'json':
                return json_decode($setting->value, true);
            default:
                return $setting->value;
        }
    }

    /**
     * Set setting value (creates if doesn't exist)
     */
    public static function setValue(
        string $key,
        $value,
        array $options = []
    ): self {
        $stringValue = '';
        $type = $options['type'] ?? 'string';

        if (is_bool($value)) {
            $stringValue = $value ? 'true' : 'false';
            $type = 'boolean';
        } elseif (is_numeric($value)) {
            $stringValue = (string) $value;
            $type = 'number';
        } elseif (is_array($value) || is_object($value)) {
            $stringValue = json_encode($value);
            $type = 'json';
        } else {
            $stringValue = (string) $value;
        }

        $existing = static::findByKey($key);
        
        if ($existing) {
            $existing->update([
                'value' => $stringValue,
                'description' => $options['description'] ?? $existing->description,
            ]);
            return $existing->fresh();
        } else {
            return static::create([
                'key' => $key,
                'value' => $stringValue,
                'description' => $options['description'] ?? null,
                'type' => $type,
                'category' => $options['category'] ?? null,
            ]);
        }
    }
}
