import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/providers/theme_provider.dart';
import 'package:mobile_app/core/providers/user_provider.dart';
import 'package:mobile_app/core/providers/transaction_provider.dart';
import 'package:mobile_app/core/providers/points_provider.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';
import 'package:mobile_app/features/auth/presentation/screens/login_screen.dart';
import 'package:mobile_app/core/utils/avatar_utils.dart';
import 'package:mobile_app/features/profile/presentation/screens/edit_profile_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/transaction_history_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/event_history_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/about_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/privacy_policy_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/terms_of_service_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/help_support_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/appearance_screen.dart';
import 'package:mobile_app/features/profile/presentation/security_screen.dart';
import 'package:mobile_app/features/community/presentation/screens/my_communities_screen.dart';
import 'package:mobile_app/features/tickets/presentation/screens/my_tickets_screen.dart';
import 'package:mobile_app/features/notifications/presentation/screens/notification_settings_screen.dart';
import 'package:mobile_app/features/points/presentation/screens/points_history_screen.dart';
import 'package:mobile_app/features/sms/presentation/screens/bulk_sms_screen.dart';
import 'package:mobile_app/features/airtime_data/presentation/screens/airtime_data_screen.dart';
import 'package:mobile_app/features/wallet/presentation/screens/wallet_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_wallet_screen.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> with AutomaticKeepAliveClientMixin {
  @override
  bool get wantKeepAlive => true;

  // Memoize menu items to avoid recreating on every build
  List<_MenuItem>? _accountMenuItems;
  List<_MenuItem>? _supportMenuItems;
  List<_MenuItem>? _settingsMenuItemsBase;
  String? _lastThemeName;
  bool _hasPreloadedTransactions = false;
  bool? _lastIsOrganizer;

  @override
  void initState() {
    super.initState();
    // Initialize static menu items once
    _initializeMenuItems();
  }


  void _initializeMenuItems({bool isOrganizer = false}) {
    _accountMenuItems = _createAccountMenuItems(isOrganizer: isOrganizer);
    _supportMenuItems = _createSupportMenuItems();
    _settingsMenuItemsBase = _createSettingsMenuItemsBase();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context); // Required for AutomaticKeepAliveClientMixin
    
    // Preload transactions in background for faster access (only once)
    // Do this in build method where ref is guaranteed to be available
    if (!_hasPreloadedTransactions) {
      _hasPreloadedTransactions = true;
      final transactionNotifier = ref.read(transactionProvider.notifier);
      Future.microtask(() {
        if (mounted) {
          transactionNotifier.loadTransactions();
        }
      });
    }
    
    // Watch user state
    final userState = ref.watch(userProvider);
    final user = userState.user;
    final isOrganizer = user?['role'] == 'organizer';
    
    // Reinitialize account menu items if organizer status changed
    if (_lastIsOrganizer != isOrganizer) {
      _lastIsOrganizer = isOrganizer;
      _initializeMenuItems(isOrganizer: isOrganizer);
    }
    
    // Only watch theme mode option to minimize rebuilds (not the entire provider)
    final themeModeOption = ref.watch(themeProvider.select((state) => state.themeModeOption));
    final themeNotifier = ref.read(themeProvider.notifier);
    final currentThemeName = themeNotifier.getThemeModeDisplayName(themeModeOption);
    
    // Only update settings menu if theme name changed
    List<_MenuItem> settingsMenuItems = _settingsMenuItemsBase!;
    if (_lastThemeName != currentThemeName) {
      _lastThemeName = currentThemeName;
      settingsMenuItems = _getSettingsMenuItems(context, currentThemeName);
    }
    
    return Scaffold(
      backgroundColor: const Color(0xFFFDFDFE),
      body: RefreshIndicator(
        onRefresh: () async {
          await ref.read(userProvider.notifier).refreshProfile();
        },
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          child: Column(
            children: <Widget>[
              // Header Section
              Container(
                padding: EdgeInsets.only(
                  top: MediaQuery.of(context).padding.top + 24,
                  left: 24,
                  right: 24,
                  bottom: 24,
                ),
                decoration: const BoxDecoration(
                  color: Color(0xFFFFE5D9), // Light peach/orange background
                  borderRadius: BorderRadius.only(
                    bottomLeft: Radius.circular(24),
                    bottomRight: Radius.circular(24),
                  ),
                ),
                child: Column(
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          'My Account',
                          style: AppTheme.heading2.copyWith(
                            color: AppTheme.accentColor,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        IconButton(
                          icon: const Icon(
                            Icons.settings_outlined,
                            color: AppTheme.accentColor,
                            size: 24,
                          ),
                          onPressed: () {
                            // Navigate to settings
                          },
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    // Profile Picture and Info
                    if (userState.isLoading)
                      const Padding(
                        padding: EdgeInsets.all(40.0),
                        child: CircularProgressIndicator(),
                      )
                    else if (userState.error != null)
                      Padding(
                        padding: const EdgeInsets.all(16.0),
                        child: Column(
                          children: [
                            Icon(
                              Icons.error_outline,
                              color: AppTheme.errorColor,
                              size: 48,
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Failed to load profile',
                              style: AppTheme.bodyMedium.copyWith(
                                color: AppTheme.errorColor,
                              ),
                            ),
                            const SizedBox(height: 8),
                            TextButton(
                              onPressed: () {
                                ref.read(userProvider.notifier).loadProfile();
                              },
                              child: const Text('Retry'),
                            ),
                          ],
                        ),
                      )
                    else
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.center,
                            children: [
                              Container(
                                width: 100,
                                height: 100,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  color: AppTheme.getCardColor(context),
                                  border: Border.all(
                                    color: AppTheme.primaryColor.withOpacity(0.3),
                                    width: 3,
                                  ),
                                ),
                                child: buildAvatar(
                                  imageUrl: user?['avatar'] as String?,
                                  name: user?['name'] as String?,
                                  size: 100,
                                  fontSize: 32,
                                ),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      user?['name'] ?? 'User',
                                      style: AppTheme.heading3.copyWith(
                                        color: AppTheme.accentColor,
                                        fontWeight: FontWeight.bold,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      user?['email'] ?? '',
                                      style: AppTheme.bodyMedium.copyWith(
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          // PassPoints Card (only for attendees)
                          if (!isOrganizer) ...[
                            const SizedBox(height: 16),
                            InkWell(
                              onTap: () {
                                Navigator.push(
                                  context,
                                  MaterialPageRoute(
                                    builder: (context) => const PointsHistoryScreen(),
                                  ),
                                );
                              },
                              borderRadius: BorderRadius.circular(16),
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 20,
                                  vertical: 12,
                                ),
                                decoration: BoxDecoration(
                                  color: AppTheme.getCardColor(context),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: AppTheme.getBorderColor(context),
                                    width: 1,
                                  ),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(8),
                                      decoration: BoxDecoration(
                                        color: AppTheme.primaryColor.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Icon(
                                        Icons.stars_rounded,
                                        color: AppTheme.primaryColor,
                                        size: 20,
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'PassPoints',
                                          style: AppTheme.bodySmall.copyWith(
                                            color: AppTheme.textSecondary,
                                          ),
                                        ),
                                        Consumer(
                                          builder: (context, ref, child) {
                                            final pointsState = ref.watch(pointsProvider);
                                            return Text(
                                              '${pointsState.points}',
                                              style: AppTheme.heading3.copyWith(
                                                color: AppTheme.accentColor,
                                                fontWeight: FontWeight.bold,
                                              ),
                                            );
                                          },
                                        ),
                                      ],
                                    ),
                                    const SizedBox(width: 8),
                                    Icon(
                                      Icons.chevron_right_rounded,
                                      color: AppTheme.textSecondary.withOpacity(0.5),
                                      size: 20,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ],
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 24),
              // Menu Items
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                child: Column(
                  children: [
                    _buildMenuSection(
                      context: context,
                      title: 'Account',
                      items: _accountMenuItems!,
                    ),
                    if (isOrganizer) ...[
                      const SizedBox(height: 24),
                      _buildMenuSection(
                        context: context,
                        title: 'Organizer Tools',
                        items: _createOrganizerMenuItems(),
                      ),
                    ],
                    const SizedBox(height: 24),
                    _buildMenuSection(
                      context: context,
                      title: 'Settings',
                      items: settingsMenuItems,
                    ),
                    const SizedBox(height: 24),
                    _buildMenuSection(
                      context: context,
                      title: 'Support',
                      items: _supportMenuItems!,
                    ),
                    const SizedBox(height: 24),
                    // Logout Button
                    Container(
                      width: double.infinity,
                      margin: const EdgeInsets.only(bottom: 24),
                      child: ElevatedButton(
                        onPressed: () {
                          _showLogoutDialog(context);
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: Colors.red,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.logout_outlined,
                              color: Colors.white,
                              size: 20,
                            ),
                            const SizedBox(width: 8),
                            Text(
                              'Logout',
                              style: AppTheme.bodyLarge.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  List<_MenuItem> _createAccountMenuItems({required bool isOrganizer}) {
    final items = [
      _MenuItem(
        icon: Icons.person_outline,
        title: 'Edit Profile',
        subtitle: 'Update your personal information',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const EditProfileScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.receipt_long_outlined,
        title: 'Transaction History',
        subtitle: 'View all your transactions',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const TransactionHistoryScreen(),
            ),
          );
        },
      ),
    ];

    // Only show tickets and event history for attendees (not organizers)
    if (!isOrganizer) {
      items.addAll([
        _MenuItem(
          icon: Icons.confirmation_number_outlined,
          title: 'My Tickets',
          subtitle: 'View your purchased tickets',
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => const MyTicketsScreen(),
              ),
            );
          },
        ),
        _MenuItem(
          icon: Icons.history_outlined,
          title: 'Event History',
          subtitle: 'Past events you attended',
          onTap: () {
            Navigator.push(
              context,
              MaterialPageRoute(
                builder: (context) => const EventHistoryScreen(),
              ),
            );
          },
        ),
      ]);
    }

    items.add(
      _MenuItem(
        icon: Icons.groups_outlined,
        title: 'My Communities',
        subtitle: 'Event communities you\'ve joined',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const MyCommunitiesScreen(),
            ),
          );
        },
      ),
    );

    // Add Airtime & Data for all users
    items.add(
      _MenuItem(
        icon: Icons.phone_android_outlined,
        title: 'Airtime & Data',
        subtitle: 'Purchase airtime and data bundles',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const AirtimeDataScreen(),
            ),
          );
        },
      ),
    );

    // Add Wallet for all users
    items.add(
      _MenuItem(
        icon: Icons.account_balance_wallet_outlined,
        title: 'Wallet',
        subtitle: 'Manage your wallet balance and payments',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const WalletScreen(),
            ),
          );
        },
      ),
    );

    return items;
  }

  List<_MenuItem> _createOrganizerMenuItems() {
    return [
      _MenuItem(
        icon: Icons.account_balance_wallet_outlined,
        title: 'Earnings',
        subtitle: 'View earnings and withdraw funds',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const OrganizerWalletScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.sms_outlined,
        title: 'Bulk SMS',
        subtitle: 'Send SMS to event attendees',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const BulkSmsScreen(),
            ),
          );
        },
      ),
    ];
  }

  List<_MenuItem> _createSettingsMenuItemsBase() {
    return [
      _MenuItem(
        icon: Icons.notifications_outlined,
        title: 'Notifications',
        subtitle: 'Manage notification preferences',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const NotificationSettingsScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.dark_mode_outlined,
        title: 'Appearance',
        subtitle: null, // Will be set dynamically
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const AppearanceScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.security_outlined,
        title: 'Security',
        subtitle: 'Manage your account security',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const SecurityScreen(),
            ),
          );
        },
      ),
    ];
  }

  List<_MenuItem> _getSettingsMenuItems(BuildContext context, String currentThemeName) {
    final baseItems = List<_MenuItem>.from(_settingsMenuItemsBase!);
    // Update appearance item with current theme name
    baseItems[2] = _MenuItem(
      icon: Icons.dark_mode_outlined,
      title: 'Appearance',
      subtitle: currentThemeName,
      onTap: baseItems[2].onTap,
    );
    return baseItems;
  }

  List<_MenuItem> _createSupportMenuItems() {
    return [
      _MenuItem(
        icon: Icons.help_outline,
        title: 'Help & Support',
        subtitle: 'Get help with your account',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const HelpSupportScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.info_outline,
        title: 'About',
        subtitle: 'App version and information',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const AboutScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.privacy_tip_outlined,
        title: 'Privacy Policy',
        subtitle: 'How we protect your data',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const PrivacyPolicyScreen(),
            ),
          );
        },
      ),
      _MenuItem(
        icon: Icons.description_outlined,
        title: 'Terms of Service',
        subtitle: 'Terms and conditions',
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => const TermsOfServiceScreen(),
            ),
          );
        },
      ),
    ];
  }

  Widget _buildMenuSection({
    required BuildContext context,
    required String title,
    required List<_MenuItem> items,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 12),
          child: Text(
            title,
            style: AppTheme.bodySmall.copyWith(
              color: AppTheme.textSecondary,
              fontWeight: FontWeight.w600,
              fontSize: 13,
              letterSpacing: 0.5,
            ),
          ),
        ),
        Container(
          decoration: BoxDecoration(
            color: AppTheme.getCardColor(context),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            children: items.asMap().entries.map((entry) {
              final index = entry.key;
              final item = entry.value;
              final isLast = index == items.length - 1;
              return _buildMenuItem(context, item, isLast);
            }).toList(),
          ),
        ),
      ],
    );
  }

  Widget _buildMenuItem(BuildContext context, _MenuItem item, bool isLast) {
    return InkWell(
      onTap: item.onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        decoration: BoxDecoration(
          border: isLast
              ? null
              : Border(
                  bottom: BorderSide(
                    color: AppTheme.getBorderColor(context).withOpacity(0.5),
                    width: 1,
                  ),
                ),
        ),
        child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AppTheme.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              item.icon,
              color: AppTheme.primaryColor,
              size: 22,
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.title,
                  style: AppTheme.bodyLarge.copyWith(
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
                if (item.subtitle != null) ...[
                  const SizedBox(height: 4),
                  Text(
                    item.subtitle!,
                    style: AppTheme.bodySmall.copyWith(
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          Icon(
            Icons.chevron_right_rounded,
            color: AppTheme.textSecondary.withOpacity(0.5),
            size: 24,
          ),
        ],
      ),
      ),
    );
  }

  void _showLogoutDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
        ),
        title: Text(
          'Logout',
          style: AppTheme.heading3.copyWith(
            fontWeight: FontWeight.bold,
          ),
        ),
        content: Text(
          'Are you sure you want to logout?',
          style: AppTheme.bodyMedium,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: Text(
              'Cancel',
              style: AppTheme.bodyMedium.copyWith(
                color: AppTheme.textSecondary,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.of(context).pop();
              await _handleLogout(context);
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.errorColor,
            ),
            child: const Text('Logout'),
          ),
        ],
      ),
    );
  }

  Future<void> _handleLogout(BuildContext context) async {
    try {
      // Show loading indicator
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (context) => const Center(
          child: CircularProgressIndicator(),
        ),
      );

      // Logout from auth provider
      final authNotifier = ref.read(authProvider.notifier);
      await authNotifier.logout();

      // Close loading dialog
      if (mounted) {
        Navigator.of(context).pop();
      }

      // Navigate to login screen and clear navigation stack
      if (mounted) {
        Navigator.of(context).pushAndRemoveUntil(
          MaterialPageRoute(
            builder: (context) => const LoginScreen(),
          ),
          (route) => false, // Remove all previous routes
        );
      }
    } catch (e) {
      // Close loading dialog if still open
      if (mounted) {
        Navigator.of(context).pop();
      }

      // Show error message
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to logout: ${e.toString()}'),
            backgroundColor: AppTheme.errorColor,
          ),
        );
      }
    }
  }
}

class _MenuItem {
  final IconData icon;
  final String title;
  final String? subtitle;
  final VoidCallback onTap;

  _MenuItem({
    required this.icon,
    required this.title,
    this.subtitle,
    required this.onTap,
  });
}

