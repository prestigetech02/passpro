import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/shared/widgets/bottom_nav_bar.dart';
import 'package:mobile_app/features/home/presentation/screens/home_screen.dart';
import 'package:mobile_app/features/favorites/presentation/screens/favorites_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/profile_screen.dart';
import 'package:mobile_app/features/events/presentation/screens/explore_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_main_screen.dart';
import 'package:mobile_app/core/providers/auth_provider.dart';

class MainNavigationScreen extends ConsumerStatefulWidget {
  const MainNavigationScreen({super.key});

  @override
  ConsumerState<MainNavigationScreen> createState() => _MainNavigationScreenState();
}

class _MainNavigationScreenState extends ConsumerState<MainNavigationScreen> {
  int _currentIndex = 0;
  final PageController _pageController = PageController();

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _onNavTap(NavItem item) {
    final index = _getIndex(item);
    if (index != _currentIndex) {
      setState(() {
        _currentIndex = index;
      });
      // Instant page switch - no animation delay
      _pageController.jumpToPage(index);
    }
  }

  void _onPageChanged(int index) {
    setState(() {
      _currentIndex = index;
    });
  }

  int _getIndex(NavItem item) {
    switch (item) {
      case NavItem.home:
        return 0;
      case NavItem.favorites:
        return 1;
      case NavItem.explore:
        return 2;
      case NavItem.profile:
        return 3;
    }
  }

  NavItem _getNavItem(int index) {
    switch (index) {
      case 0:
        return NavItem.home;
      case 1:
        return NavItem.favorites;
      case 2:
        return NavItem.explore;
      case 3:
        return NavItem.profile;
      default:
        return NavItem.home;
    }
  }

  @override
  Widget build(BuildContext context) {
    // Check user role
    final authState = ref.watch(authProvider);
    final userRole = authState.user?['role'] ?? 'user';
    final isOrganizer = userRole == 'organizer' || userRole == 'admin';

    // If organizer, show organizer main screen (which has its own nav bar)
    if (isOrganizer) {
      return const OrganizerMainScreen();
    }

    // Regular user navigation
    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      resizeToAvoidBottomInset: true,
      body: PageView(
        controller: _pageController,
        onPageChanged: _onPageChanged,
        physics: const NeverScrollableScrollPhysics(), // Disable swipe
        children: [
          const HomeScreen(),
          const FavoritesScreen(),
          const ExploreScreen(),
          const ProfileScreen(),
        ],
      ),
      bottomNavigationBar: AppBottomNavBar(
        currentIndex: _getNavItem(_currentIndex),
        onTap: _onNavTap,
      ),
    );
  }

}

