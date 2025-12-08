/**
 * Service for calculating proximity between coordinates
 * Uses the Haversine formula to calculate distances
 */

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ProximityResult {
  distance: number; // in meters
  distanceInKm: number; // in kilometers
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * @param coord1 First coordinate
 * @param coord2 Second coordinate
 * @returns Distance in meters and kilometers
 */
export function calculateDistance(
  coord1: Coordinates,
  coord2: Coordinates
): ProximityResult {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (coord1.latitude * Math.PI) / 180;
  const φ2 = (coord2.latitude * Math.PI) / 180;
  const Δφ = ((coord2.latitude - coord1.latitude) * Math.PI) / 180;
  const Δλ = ((coord2.longitude - coord1.longitude) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance = R * c; // Distance in meters
  const distanceInKm = distance / 1000; // Distance in kilometers

  return { distance, distanceInKm };
}

/**
 * Check if two coordinates are within a specified radius
 * @param coord1 First coordinate
 * @param coord2 Second coordinate
 * @param radiusInKm Radius in kilometers
 * @returns True if within radius
 */
export function isWithinRadius(
  coord1: Coordinates,
  coord2: Coordinates,
  radiusInKm: number
): boolean {
  const result = calculateDistance(coord1, coord2);
  return result.distanceInKm <= radiusInKm;
}

/**
 * Find users within a radius of a given coordinate
 * Note: This is a simplified version. For production, consider using
 * MySQL spatial indexes or PostGIS for better performance
 */
export interface NearbyUser {
  id: string;
  name: string;
  avatar?: string;
  distance: number; // in meters
  distanceInKm: number; // in kilometers
}

/**
 * Format distance for display
 */
export function formatDistance(distanceInKm: number): string {
  if (distanceInKm < 1) {
    return `${Math.round(distanceInKm * 1000)}m`;
  }
  return `${distanceInKm.toFixed(1)}km`;
}

