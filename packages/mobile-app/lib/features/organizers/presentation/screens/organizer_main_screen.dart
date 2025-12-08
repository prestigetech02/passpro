import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mobile_app/shared/widgets/organizer_bottom_nav_bar.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_home_screen.dart';
import 'package:mobile_app/features/organizers/presentation/screens/my_events_screen.dart';
import 'package:mobile_app/features/community/presentation/screens/my_communities_screen.dart';
import 'package:mobile_app/features/profile/presentation/screens/profile_screen.dart';

class OrganizerMainScreen extends ConsumerStatefulWidget {
  const OrganizerMainScreen({super.key});

  @override
  ConsumerState<OrganizerMainScreen> createState() => _OrganizerMainScreenState();
}

class _OrganizerMainScreenState extends ConsumerState<OrganizerMainScreen> {
  OrganizerNavItem _currentIndex = OrganizerNavItem.home;

  final List<Widget> _screens = [
    const OrganizerHomeScreen(),
    const MyEventsScreen(),
    const MyCommunitiesScreen(),
    const ProfileScreen(),
  ];

  void _onNavItemTapped(OrganizerNavItem index) {
    setState(() {
      _currentIndex = index;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _currentIndex.index,
        children: _screens,
      ),
      bottomNavigationBar: OrganizerBottomNavBar(
        currentIndex: _currentIndex,
        onTap: _onNavItemTapped,
      ),
    );
  }
}

