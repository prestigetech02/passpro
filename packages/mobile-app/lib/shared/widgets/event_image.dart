import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';

/// Reusable widget for displaying event images with consistent aspect ratios
/// 
/// This widget:
/// - Preserves the original image aspect ratio (never crops the source image)
/// - Uses AspectRatio container to define the display frame shape
/// - Uses BoxFit.cover with Alignment.center to fill the frame without distortion
/// - Supports both network images and asset images
/// - Handles placeholders and error states
class EventImage extends StatelessWidget {
  /// The image URL (for network images) or asset path (for asset images)
  final String? imageUrl;
  
  /// The aspect ratio for the display frame (e.g., 16/9 for banners, 1.0 for square)
  final double aspectRatio;
  
  /// Border radius for the image container
  final double borderRadius;
  
  /// Optional fixed width (if provided, height will be calculated from aspectRatio)
  final double? width;
  
  /// Optional fixed height (if provided, width will be calculated from aspectRatio)
  final double? height;
  
  /// Whether this is an asset image (true) or network image (false)
  final bool isAsset;
  
  /// Custom placeholder widget (optional)
  final Widget? placeholder;
  
  /// Custom error widget (optional)
  final Widget? errorWidget;

  const EventImage({
    super.key,
    required this.imageUrl,
    required this.aspectRatio,
    this.borderRadius = 0,
    this.width,
    this.height,
    this.isAsset = false,
    this.placeholder,
    this.errorWidget,
  });

  @override
  Widget build(BuildContext context) {
    // Build the image widget
    Widget imageWidget;
    
    if (imageUrl == null || imageUrl!.isEmpty) {
      // No image URL provided - show placeholder
      imageWidget = _buildPlaceholder();
    } else if (isAsset) {
      // Asset image
      imageWidget = Image.asset(
        imageUrl!,
        fit: BoxFit.cover,
        alignment: Alignment.center,
        errorBuilder: (context, error, stackTrace) {
          return errorWidget ?? _buildErrorWidget();
        },
      );
    } else {
      // Network image
      imageWidget = CachedNetworkImage(
        imageUrl: imageUrl!,
        fit: BoxFit.cover,
        alignment: Alignment.center,
        placeholder: (context, url) => placeholder ?? _buildPlaceholder(),
        errorWidget: (context, url, error) => errorWidget ?? _buildErrorWidget(),
      );
    }

    // Wrap in AspectRatio to maintain frame shape
    Widget aspectRatioWidget = AspectRatio(
      aspectRatio: aspectRatio,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(borderRadius),
        child: imageWidget,
      ),
    );

    // Apply width/height constraints if provided
    if (width != null) {
      return SizedBox(
        width: width,
        child: aspectRatioWidget,
      );
    } else if (height != null) {
      return SizedBox(
        height: height,
        child: aspectRatioWidget,
      );
    }

    return aspectRatioWidget;
  }

  Widget _buildPlaceholder() {
    return Container(
      width: double.infinity,
      height: double.infinity,
      color: AppTheme.borderColor,
      child: const Center(
        child: CircularProgressIndicator(),
      ),
    );
  }

  Widget _buildErrorWidget() {
    return Container(
      width: double.infinity,
      height: double.infinity,
      color: AppTheme.borderColor,
      child: Icon(
        Icons.image_not_supported,
        size: 48,
        color: AppTheme.textSecondary,
      ),
    );
  }
}

