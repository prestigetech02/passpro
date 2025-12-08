import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/profile_service.dart';
import 'package:mobile_app/core/services/location_service.dart';
import 'package:mobile_app/core/services/contact_service.dart';
import 'package:mobile_app/core/services/contact_api_service.dart';
import 'package:mobile_app/shared/widgets/minimal_toast.dart';

class NotificationSettingsScreen extends ConsumerStatefulWidget {
  const NotificationSettingsScreen({super.key});

  @override
  ConsumerState<NotificationSettingsScreen> createState() => _NotificationSettingsScreenState();
}

class _NotificationSettingsScreenState extends ConsumerState<NotificationSettingsScreen> with WidgetsBindingObserver {
  final ProfileService _profileService = ProfileService();
  final LocationService _locationService = LocationService();
  final ContactService _contactService = ContactService();
  final ContactApiService _contactApiService = ContactApiService();

  bool _isLoading = true;
  bool _locationSharingEnabled = false;
  bool _contactsSyncEnabled = false;
  bool _hasLocationPermission = false;
  bool _hasContactsPermission = false;
  bool _isUpdating = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadSettings();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    super.didChangeAppLifecycleState(state);
    // Reload settings when app comes back to foreground
    if (state == AppLifecycleState.resumed && mounted) {
      _loadSettings();
    }
  }

  Future<void> _loadSettings() async {
    setState(() {
      _isLoading = true;
    });

    try {
      // Load location settings
      final locationData = await _profileService.getLocation();
      setState(() {
        _locationSharingEnabled = locationData['location_sharing_enabled'] as bool? ?? false;
      });

      // Check location permission
      final hasLocationPerm = await _locationService.hasPermission();
      setState(() {
        _hasLocationPermission = hasLocationPerm;
      });

      // Load contacts sync settings
      final profile = await _profileService.getProfile();
      setState(() {
        _contactsSyncEnabled = profile['contacts_sync_enabled'] as bool? ?? false;
      });

      // Check contacts permission
      final hasContactsPerm = await _contactService.hasPermission();
      setState(() {
        _hasContactsPermission = hasContactsPerm;
      });
    } catch (e) {
      print('Error loading notification settings: $e');
      // If contacts API fails, assume permission not granted
      setState(() {
        _hasContactsPermission = false;
      });
    } finally {
      setState(() {
        _isLoading = false;
      });
    }
  }

  Future<void> _toggleLocationSharing(bool value) async {
    if (_isUpdating) return;

    // If enabling, check permission first
    if (value && !_hasLocationPermission) {
      final permission = await _locationService.requestPermission();
      final granted = permission == LocationPermission.always || permission == LocationPermission.whileInUse;
      if (!granted) {
        if (await _locationService.canRequestPermission()) {
            MinimalToast.showError(
              context,
              message: 'Location permission is required',
              position: ToastPosition.bottom,
            );
          } else {
          // Permission permanently denied, show dialog to open settings
          final shouldOpen = await showDialog<bool>(
            context: context,
            builder: (context) => AlertDialog(
              title: const Text('Location Permission Required'),
              content: const Text(
                'Location permission is required to enable location sharing. Please enable it in app settings.',
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context, false),
                  child: const Text('Cancel'),
                ),
                TextButton(
                  onPressed: () => Navigator.pop(context, true),
                  child: const Text('Open Settings'),
                ),
              ],
            ),
          );

          if (shouldOpen == true) {
            await _locationService.openLocationSettings();
          }
        }
        return;
      }
      setState(() {
        _hasLocationPermission = true;
      });
    }

    setState(() {
      _isUpdating = true;
    });

    try {
      // Get current location if enabling
      if (value) {
        final position = await _locationService.getCurrentLocation();
        if (position != null) {
          await _profileService.updateLocation(
            latitude: position.latitude,
            longitude: position.longitude,
            locationSharingEnabled: value,
          );
        } else {
          throw Exception('Failed to get current location');
        }
      } else {
        await _profileService.toggleLocationSharing(value);
      }

      // Reload settings from backend to ensure we have the latest state
      await _loadSettings();

      MinimalToast.showSuccess(
        context,
        message: value ? 'Location sharing enabled' : 'Location sharing disabled',
        position: ToastPosition.bottom,
      );
    } catch (e) {
      print('Error toggling location sharing: $e');
      // Reload settings even on error to get current state
      await _loadSettings();
      MinimalToast.showError(
        context,
        message: 'Failed to update location sharing',
        position: ToastPosition.bottom,
      );
    } finally {
      setState(() {
        _isUpdating = false;
      });
    }
  }

  Future<void> _toggleContactsSync(bool value) async {
    if (_isUpdating) return;

    setState(() {
      _isUpdating = true;
    });

    try {
      await _contactApiService.toggleContactsSync(value);
      
      // Reload settings from backend to ensure we have the latest state
      await _loadSettings();

      MinimalToast.showSuccess(
        context,
        message: value ? 'Contacts sync enabled' : 'Contacts sync disabled',
        position: ToastPosition.bottom,
      );
    } catch (e) {
      print('Error toggling contacts sync: $e');
      // Reload settings even on error to get current state
      await _loadSettings();
      MinimalToast.showError(
        context,
        message: 'Failed to update contacts sync',
        position: ToastPosition.bottom,
      );
    } finally {
      setState(() {
        _isUpdating = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.backgroundColor,
      appBar: AppBar(
        backgroundColor: AppTheme.backgroundColor,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back, color: AppTheme.textPrimary),
          onPressed: () => Navigator.pop(context),
        ),
        title: Text(
          'Notification Settings',
          style: AppTheme.heading3.copyWith(color: AppTheme.textPrimary),
        ),
        centerTitle: false,
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Location Sharing Section
                  _buildSection(
                    title: 'Location Services',
                    description: 'Share your location to discover events and connect with people nearby',
                    children: [
                      _buildSwitchTile(
                        icon: Icons.location_on_outlined,
                        title: 'Location Sharing',
                        subtitle: _locationSharingEnabled
                            ? 'Your location is being shared'
                            : 'Enable to discover events near you',
                        value: _locationSharingEnabled,
                        onChanged: _isUpdating ? null : _toggleLocationSharing,
                      ),
                      if (!_hasLocationPermission && !_locationSharingEnabled)
                        Padding(
                          padding: const EdgeInsets.only(top: 8, left: 16, right: 16),
                          child: Text(
                            'Location permission is required to enable this feature',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 24),

                  // Contacts Sync Section
                  _buildSection(
                    title: 'Contacts',
                    description: 'Sync your contacts to see which friends are attending events',
                    children: [
                      _buildSwitchTile(
                        icon: Icons.contacts_outlined,
                        title: 'Sync Contacts',
                        subtitle: _contactsSyncEnabled
                            ? 'Your contacts are synced'
                            : 'Enable to see friends on Passpro',
                        value: _contactsSyncEnabled,
                        onChanged: _isUpdating ? null : _toggleContactsSync,
                      ),
                      if (!_hasContactsPermission && !_contactsSyncEnabled)
                        Padding(
                          padding: const EdgeInsets.only(top: 8, left: 16, right: 16),
                          child: Text(
                            'Contacts permission is required to enable this feature',
                            style: AppTheme.bodySmall.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 24),

                  // Proximity Notifications Info
                  _buildInfoCard(
                    icon: Icons.notifications_active_outlined,
                    title: 'Proximity Notifications',
                    description:
                        'When enabled, you\'ll receive notifications about:\n'
                        '• New events near you\n'
                        '• Friends attending events nearby\n'
                        '• People attending the same events as you',
                    note: 'These notifications require location sharing and contacts sync to be enabled',
                  ),
                ],
              ),
            ),
    );
  }

  Widget _buildSection({
    required String title,
    required String description,
    required List<Widget> children,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        const SizedBox(height: 8),
        Text(
          description,
          style: AppTheme.bodyMedium.copyWith(
            color: AppTheme.textSecondary,
          ),
        ),
        const SizedBox(height: 16),
        Container(
          decoration: BoxDecoration(
            color: AppTheme.getCardColor(context),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            children: children,
          ),
        ),
      ],
    );
  }

  Widget _buildSwitchTile({
    required IconData icon,
    required String title,
    required String subtitle,
    required bool value,
    required ValueChanged<bool>? onChanged,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: AppTheme.primaryColor.withOpacity(0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              icon,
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
                  title,
                  style: AppTheme.bodyLarge.copyWith(
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: AppTheme.bodySmall.copyWith(
                    color: AppTheme.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          if (_isUpdating)
            const SizedBox(
              width: 24,
              height: 24,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          else
            Switch(
              value: value,
              onChanged: onChanged,
              activeColor: AppTheme.primaryColor,
            ),
        ],
      ),
    );
  }

  Widget _buildInfoCard({
    required IconData icon,
    required String title,
    required String description,
    String? note,
  }) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppTheme.primaryColor.withOpacity(0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppTheme.primaryColor.withOpacity(0.2),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                icon,
                color: AppTheme.primaryColor,
                size: 24,
              ),
              const SizedBox(width: 12),
              Text(
                title,
                style: AppTheme.bodyLarge.copyWith(
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textPrimary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            description,
            style: AppTheme.bodyMedium.copyWith(
              color: AppTheme.textSecondary,
            ),
          ),
          if (note != null) ...[
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppTheme.getCardColor(context),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.info_outline,
                    size: 16,
                    color: AppTheme.primaryColor,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      note,
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

