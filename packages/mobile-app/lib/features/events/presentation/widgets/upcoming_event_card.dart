import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/constants/app_constants.dart';
import 'package:intl/intl.dart';

class UpcomingEventCard extends StatelessWidget {
  final String id;
  final String title;
  final String coverImageUrl;
  final DateTime startDate;
  final String venue;
  final String city;
  final int attendeeCount;
  final List<String>? attendeeAvatars;
  final bool isBookmarked;
  final bool showDate;
  final bool showBookmark;
  final bool showAttendees;
  final VoidCallback? onTap;
  final VoidCallback? onBookmarkTap;

  const UpcomingEventCard({
    super.key,
    required this.id,
    required this.title,
    required this.coverImageUrl,
    required this.startDate,
    required this.venue,
    required this.city,
    this.attendeeCount = 0,
    this.attendeeAvatars,
    this.isBookmarked = false,
    this.showDate = true,
    this.showBookmark = true,
    this.showAttendees = true,
    this.onTap,
    this.onBookmarkTap,
  });

  @override
  Widget build(BuildContext context) {
    final day = DateFormat('d').format(startDate);
    final month = DateFormat('MMM').format(startDate).toUpperCase();
    final time = DateFormat('h a').format(startDate).toUpperCase();

    return GestureDetector(
      onTap: onTap,
      child: Container(
        width: 260,
        margin: const EdgeInsets.only(right: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: AppTheme.borderColor,
            width: 1,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Event Banner with Overlay
            Stack(
              children: [
                // Event Image/Banner
                ClipRRect(
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(16),
                    topRight: Radius.circular(16),
                  ),
                  child: Container(
                    height: 180,
                    width: double.infinity,
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Colors.black.withOpacity(0.7),
                          Colors.black.withOpacity(0.5),
                        ],
                      ),
                    ),
                    child: Stack(
                      children: [
                        // Background Image
                        (coverImageUrl.isNotEmpty && coverImageUrl.trim().isNotEmpty)
                            ? CachedNetworkImage(
                                imageUrl: coverImageUrl.trim(),
                                width: double.infinity,
                                height: 180,
                                fit: BoxFit.cover,
                          placeholder: (context, url) => Container(
                            height: 180,
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                                colors: [
                                  AppTheme.accentColor,
                                  AppTheme.accentColor.withOpacity(0.7),
                                ],
                              ),
                            ),
                            child: const Center(
                              child: CircularProgressIndicator(
                                color: Colors.white,
                              ),
                      ),
                    ),
                    errorWidget: (context, url, error) => Container(
                            height: 180,
                            decoration: BoxDecoration(
                              gradient: LinearGradient(
                                begin: Alignment.topLeft,
                                end: Alignment.bottomRight,
                                colors: [
                                  AppTheme.accentColor,
                                  AppTheme.accentColor.withOpacity(0.7),
                                ],
                              ),
                            ),
                      child: Icon(
                        Icons.event,
                        size: 48,
                              color: Colors.white.withOpacity(0.5),
                            ),
                          ),
                        )
                            : CachedNetworkImage(
                                imageUrl: AppConstants.eventPlaceholderImage,
                                width: double.infinity,
                                height: 180,
                                fit: BoxFit.cover,
                                placeholder: (context, url) => Container(
                                  height: 180,
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                        AppTheme.accentColor,
                                        AppTheme.accentColor.withOpacity(0.7),
                                      ],
                                    ),
                                  ),
                                  child: const Center(
                                    child: CircularProgressIndicator(
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                                errorWidget: (context, url, error) => Container(
                                  height: 180,
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(
                                      begin: Alignment.topLeft,
                                      end: Alignment.bottomRight,
                                      colors: [
                                        AppTheme.accentColor,
                                        AppTheme.accentColor.withOpacity(0.7),
                                      ],
                                    ),
                                  ),
                                  child: Icon(
                                    Icons.event,
                                    size: 48,
                                    color: Colors.white.withOpacity(0.5),
                                  ),
                                ),
                              ),
                        // Dark Overlay
                        Container(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [
                                Colors.black.withOpacity(0.3),
                                Colors.black.withOpacity(0.6),
                              ],
                            ),
                          ),
                        ),
                        // Banner Content Overlay (optional - can be customized per event)
                        if (showDate)
                          Positioned(
                            bottom: 16,
                            left: 16,
                            right: 16,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  time,
                                  style: AppTheme.bodySmall.copyWith(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
                // Date Tag (Top Left)
                if (showDate)
                  Positioned(
                    top: 12,
                    left: 12,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.95),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            day,
                            style: AppTheme.heading3.copyWith(
                              fontSize: 24,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.textPrimary,
                              height: 1.0,
                            ),
                          ),
                          Text(
                            month,
                            style: AppTheme.bodySmall.copyWith(
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              color: AppTheme.primaryColor,
                              letterSpacing: 0.5,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                // Bookmark Icon (Top Right)
                if (showBookmark)
                  Positioned(
                    top: 12,
                    right: 12,
                    child: GestureDetector(
                      onTap: onBookmarkTap,
                      behavior: HitTestBehavior.opaque,
                      child: Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.95),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(
                          isBookmarked ? Icons.bookmark : Icons.bookmark_border,
                          color: isBookmarked ? AppTheme.primaryColor : AppTheme.textSecondary,
                          size: 20,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            // Event Details
            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Title
                  Text(
                    title,
                    style: AppTheme.bodyLarge.copyWith(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: AppTheme.accentColor,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 10),
                  // Attendees
                  if (showAttendees && (attendeeCount > 0 || (attendeeAvatars != null && attendeeAvatars!.isNotEmpty)))
                    Row(
                      children: [
                        // Profile Pictures (Overlapping)
                        if (attendeeAvatars != null && attendeeAvatars!.isNotEmpty) ...[
                          SizedBox(
                            width: 28 + (attendeeAvatars!.length > 1 ? 20.0 * (attendeeAvatars!.length - 1).clamp(0, 2) : 0),
                            height: 28,
                            child: Stack(
                              children: [
                                ...attendeeAvatars!.take(3).toList().asMap().entries.map((entry) {
                                  final index = entry.key;
                                  final avatar = entry.value;
                                  return Positioned(
                                    left: index * 20.0,
                                    child: Container(
                                      width: 28,
                                      height: 28,
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        border: Border.all(color: Colors.white, width: 2),
                                      ),
                                      child: CircleAvatar(
                                        radius: 12,
                                        backgroundImage: (avatar.isNotEmpty && avatar.trim().isNotEmpty)
                                            ? CachedNetworkImageProvider(avatar.trim())
                                            : null,
                                        backgroundColor: AppTheme.surfaceColor,
                                      ),
                                    ),
                                  );
                                }),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                        ],
                        Flexible(
                          child: Text(
                            '+$attendeeCount Going',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.primaryColor,
                              fontWeight: FontWeight.w600,
                              fontSize: 12,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    )
                  else if (showAttendees)
                    const SizedBox.shrink(),
                  if (showAttendees) const SizedBox(height: 10),
                  // Location
                  Row(
                    children: [
                      Icon(
                        Icons.location_on_outlined,
                        size: 14,
                        color: AppTheme.textSecondary,
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          '$venue · $city',
                          style: AppTheme.bodySmall.copyWith(
                            color: AppTheme.textSecondary,
                            fontSize: 12,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

