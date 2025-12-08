import 'package:flutter/material.dart';

/// Generate initials from a name
/// Example: "John Doe" -> "JD", "Mary Jane Watson" -> "MW"
String getInitials(String? name) {
  if (name == null || name.trim().isEmpty) {
    return '?';
  }

  final parts = name.trim().split(' ');
  if (parts.length == 1) {
    // Single name - return first two letters
    return parts[0].substring(0, parts[0].length > 2 ? 2 : parts[0].length).toUpperCase();
  } else {
    // Multiple names - return first letter of first and last name
    final firstInitial = parts[0][0].toUpperCase();
    final lastInitial = parts[parts.length - 1][0].toUpperCase();
    return '$firstInitial$lastInitial';
  }
}

/// Get avatar color based on name (deterministic)
Color getAvatarColor(String? name) {
  if (name == null || name.isEmpty) {
    return Colors.grey;
  }

  // Generate a color based on the name hash
  final hash = name.hashCode;
  final colors = [
    const Color(0xFFFC6435), // Primary orange
    const Color(0xFF164473), // Accent blue
    const Color(0xFF4CAF50), // Green
    const Color(0xFF9C27B0), // Purple
    const Color(0xFFF44336), // Red
    const Color(0xFF2196F3), // Blue
    const Color(0xFFFF9800), // Orange
    const Color(0xFF00BCD4), // Cyan
    const Color(0xFFE91E63), // Pink
    const Color(0xFF795548), // Brown
  ];

  return colors[hash.abs() % colors.length];
}

/// Build an avatar widget with fallback to initials
Widget buildAvatar({
  String? imageUrl,
  String? name,
  double size = 100,
  Color? backgroundColor,
  Color? textColor,
  double fontSize = 24,
}) {
  final initials = getInitials(name);
  final bgColor = backgroundColor ?? getAvatarColor(name);
  final txtColor = textColor ?? Colors.white;

  if (imageUrl != null && imageUrl.isNotEmpty) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: bgColor,
        shape: BoxShape.circle,
      ),
      child: ClipOval(
        child: AspectRatio(
          aspectRatio: 1.0,
          child: Image.network(
            imageUrl,
            fit: BoxFit.cover,
            alignment: Alignment.center,
            errorBuilder: (context, error, stackTrace) {
              // Fallback to initials if image fails to load
              return _buildInitialsAvatar(
                initials: initials,
                size: size,
                backgroundColor: bgColor,
                textColor: txtColor,
                fontSize: fontSize,
              );
            },
            loadingBuilder: (context, child, loadingProgress) {
              if (loadingProgress == null) return child;
              return _buildInitialsAvatar(
                initials: initials,
                size: size,
                backgroundColor: bgColor,
                textColor: txtColor,
                fontSize: fontSize,
              );
            },
          ),
        ),
      ),
    );
  }

  // No image URL, show initials
  return _buildInitialsAvatar(
    initials: initials,
    size: size,
    backgroundColor: bgColor,
    textColor: txtColor,
    fontSize: fontSize,
  );
}

Widget _buildInitialsAvatar({
  required String initials,
  required double size,
  required Color backgroundColor,
  required Color textColor,
  required double fontSize,
}) {
  return Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: backgroundColor,
      shape: BoxShape.circle,
    ),
    child: Center(
      child: Text(
        initials,
        style: TextStyle(
          color: textColor,
          fontSize: fontSize,
          fontWeight: FontWeight.bold,
        ),
      ),
    ),
  );
}

