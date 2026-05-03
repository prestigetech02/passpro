import 'dart:async';
import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:url_launcher/url_launcher.dart';

class BannerCarouselWidget extends StatelessWidget {
  final List<Map<String, String>> banners; // List of {imageUrl, linkUrl}
  final double height;
  final Function(String?)? onBannerTap;

  const BannerCarouselWidget({
    super.key,
    required this.banners,
    this.height = 130,
    this.onBannerTap,
  });

  Future<void> _handleTap(BuildContext context, String? linkUrl) async {
    if (onBannerTap != null) {
      onBannerTap!(linkUrl);
      return;
    }

    if (linkUrl == null || linkUrl.isEmpty) {
      return;
    }

    final uri = Uri.tryParse(linkUrl);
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
    // Don't render if no banners
    if (banners.isEmpty) {
      return const SizedBox.shrink();
    }

    // If only one banner, show it without carousel
    if (banners.length == 1) {
      final banner = banners[0];
      final imageUrl = banner['imageUrl'] ?? '';
      final linkUrl = banner['linkUrl'];

      if (imageUrl.isEmpty || imageUrl.trim().isEmpty) {
        return const SizedBox.shrink();
      }

      return GestureDetector(
        onTap: () => _handleTap(context, linkUrl),
        child: Container(
          margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          height: height,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: CachedNetworkImage(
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
          ),
        ),
      );
    }

    // Multiple banners - show carousel
    return _BannerCarouselStateful(
      banners: banners,
      height: height,
      onBannerTap: _handleTap,
    );
  }
}

class _BannerCarouselStateful extends StatefulWidget {
  final List<Map<String, String>> banners;
  final double height;
  final Function(BuildContext, String?) onBannerTap;

  const _BannerCarouselStateful({
    required this.banners,
    required this.height,
    required this.onBannerTap,
  });

  @override
  State<_BannerCarouselStateful> createState() => _BannerCarouselStatefulState();
}

class _BannerCarouselStatefulState extends State<_BannerCarouselStateful> {
  late PageController _pageController;
  int _currentPage = 0;
  Timer? _autoSlideTimer;

  @override
  void initState() {
    super.initState();
    _pageController = PageController();
    _startAutoSlide();
  }

  @override
  void dispose() {
    _autoSlideTimer?.cancel();
    _pageController.dispose();
    super.dispose();
  }

  void _startAutoSlide() {
    // Only auto-slide if there are multiple banners
    if (widget.banners.length <= 1) return;

    _autoSlideTimer = Timer.periodic(const Duration(seconds: 5), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }

      if (_currentPage < widget.banners.length - 1) {
        _currentPage++;
      } else {
        _currentPage = 0; // Loop back to first banner
      }

      if (_pageController.hasClients) {
        _pageController.animateToPage(
          _currentPage,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
    });
  }

  void _onPageChanged(int index) {
    setState(() {
      _currentPage = index;
    });
    // Reset auto-slide timer when user manually swipes
    _autoSlideTimer?.cancel();
    _startAutoSlide();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: widget.height + 16, // Add space for page indicator
      child: Column(
        children: [
          Expanded(
            child:             PageView.builder(
              controller: _pageController,
              itemCount: widget.banners.length,
              onPageChanged: _onPageChanged,
              itemBuilder: (context, index) {
                final banner = widget.banners[index];
                final imageUrl = banner['imageUrl'] ?? '';
                final linkUrl = banner['linkUrl'];

                if (imageUrl.isEmpty || imageUrl.trim().isEmpty) {
                  return const SizedBox.shrink();
                }

                return GestureDetector(
                  onTap: () => widget.onBannerTap(context, linkUrl),
                  child: Container(
                    margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: CachedNetworkImage(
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
                    ),
                  ),
                );
              },
            ),
          ),
          // Page indicator
          if (widget.banners.length > 1)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  widget.banners.length,
                  (index) => Container(
                    width: 6,
                    height: 6,
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _currentPage == index
                          ? AppTheme.primaryColor
                          : AppTheme.primaryColor.withOpacity(0.3),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

