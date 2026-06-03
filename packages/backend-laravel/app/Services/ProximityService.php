<?php

namespace App\Services;

/**
 * Proximity Service
 * 
 * Service for calculating proximity between coordinates
 * Uses the Haversine formula to calculate distances
 * 
 * @package App\Services
 */
class ProximityService
{
    /**
     * Calculate distance between two coordinates using Haversine formula
     * 
     * @param array $coord1 First coordinate ['latitude' => float, 'longitude' => float]
     * @param array $coord2 Second coordinate ['latitude' => float, 'longitude' => float]
     * @return array ['distance' => float (meters), 'distanceInKm' => float (kilometers)]
     */
    public function calculateDistance(array $coord1, array $coord2): array
    {
        $R = 6371e3; // Earth's radius in meters
        $φ1 = deg2rad($coord1['latitude']);
        $φ2 = deg2rad($coord2['latitude']);
        $Δφ = deg2rad($coord2['latitude'] - $coord1['latitude']);
        $Δλ = deg2rad($coord2['longitude'] - $coord1['longitude']);

        $a = sin($Δφ / 2) * sin($Δφ / 2) +
            cos($φ1) * cos($φ2) * sin($Δλ / 2) * sin($Δλ / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        $distance = $R * $c; // Distance in meters
        $distanceInKm = $distance / 1000; // Distance in kilometers

        return [
            'distance' => $distance,
            'distanceInKm' => $distanceInKm,
        ];
    }

    /**
     * Check if two coordinates are within a specified radius
     * 
     * @param array $coord1 First coordinate
     * @param array $coord2 Second coordinate
     * @param float $radiusInKm Radius in kilometers
     * @return bool True if within radius
     */
    public function isWithinRadius(array $coord1, array $coord2, float $radiusInKm): bool
    {
        $result = $this->calculateDistance($coord1, $coord2);
        return $result['distanceInKm'] <= $radiusInKm;
    }

    /**
     * Format distance for display
     */
    public function formatDistance(float $distanceInKm): string
    {
        if ($distanceInKm < 1) {
            return round($distanceInKm * 1000) . 'm';
        }
        return number_format($distanceInKm, 1) . 'km';
    }
}
