import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:url_launcher/url_launcher.dart';

class BannerWidget extends StatelessWidget {
  final String imageUrl;
  final String? linkUrl;
  final String position;
  final VoidCallback? onTap;

  const BannerWidget({
    super.key,
    required this.imageUrl,
    this.linkUrl,
    this.position = 'top',
    this.onTap,
  });

  Future<void> _handleTap(BuildContext context) async {
    if (onTap != null) {
      onTap!();
      return;
    }

    if (linkUrl == null || linkUrl!.isEmpty) {
      return;
    }

    final uri = Uri.tryParse(linkUrl!);
    if (uri == null) {
      return;
    }

    // Check if it's an event ID (UUID format) or external URL
    if (uri.scheme.isEmpty || uri.scheme == 'http' || uri.scheme == 'https') {
      // External URL - try to launch
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } else {
      // Could be an event ID - navigate to event details
      // This would need to be handled by the parent widget
      // For now, we'll just show a snackbar
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Event navigation not implemented yet'),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    // Don't render if imageUrl is empty
    if (imageUrl.isEmpty || imageUrl.trim().isEmpty) {
      return const SizedBox.shrink();
    }

    return GestureDetector(
      onTap: () => _handleTap(context),
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
        height: 130,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Stack(
            fit: StackFit.expand,
            children: [
              // Banner Image
              CachedNetworkImage(
                imageUrl: imageUrl.trim(),
                fit: BoxFit.cover,
                placeholder: (context, url) => Container(
                  color: AppTheme.surfaceColor,
                  child: const Center(
                    child: CircularProgressIndicator(),
                  ),
                ),
                errorWidget: (context, url, error) => Container(
                  color: AppTheme.surfaceColor,
                  child: const Icon(
                    Icons.image_not_supported,
                    color: AppTheme.textSecondary,
                    size: 48,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

