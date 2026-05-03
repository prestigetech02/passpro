/// Helper to ensure image URLs are absolute and valid
class ImageUrlHelper {
  /// Normalize image URL - ensure it's absolute
  /// Handles both absolute and relative URLs from backend
  static String? normalizeImageUrl(String? imageUrl) {
    if (imageUrl == null || imageUrl.isEmpty || imageUrl.trim().isEmpty) {
      return null;
    }

    final trimmedUrl = imageUrl.trim();

    // If already absolute URL (starts with http:// or https://), return as is
    if (trimmedUrl.startsWith('http://') || trimmedUrl.startsWith('https://')) {
      return trimmedUrl;
    }

    // If relative URL starting with /, might need base URL
    // But Laravel should return absolute URLs from Cloudinary
    // So relative URLs might be errors - return null to show placeholder
    if (trimmedUrl.startsWith('/')) {
      // Could prepend base URL, but Laravel should return absolute URLs
      // Return null to show placeholder instead
      print('⚠️ Warning: Received relative image URL: $trimmedUrl');
      return null;
    }

    // If it looks like a Cloudinary URL but missing protocol, add https
    if (trimmedUrl.contains('res.cloudinary.com') && !trimmedUrl.startsWith('http')) {
      return 'https://$trimmedUrl';
    }

    // Unknown format - return null to show placeholder
    print('⚠️ Warning: Unknown image URL format: $trimmedUrl');
    return null;
  }

  /// Get placeholder image URL
  static String getPlaceholderImageUrl({int width = 800, int height = 600}) {
    return 'https://via.placeholder.com/${width}x${height}/E0E0E0/757575?text=No+Image';
  }

  /// Check if URL is valid image URL
  static bool isValidImageUrl(String? url) {
    if (url == null || url.isEmpty) return false;
    
    final normalized = normalizeImageUrl(url);
    if (normalized == null) return false;
    
    // Check if it's a valid URL format
    try {
      final uri = Uri.parse(normalized);
      return uri.hasScheme && (uri.scheme == 'http' || uri.scheme == 'https');
    } catch (e) {
      return false;
    }
  }
}
