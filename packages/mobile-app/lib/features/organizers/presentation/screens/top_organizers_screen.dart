import 'package:flutter/material.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:mobile_app/core/services/organizer_service.dart';
import 'package:mobile_app/core/utils/event_mapper.dart';
import 'package:mobile_app/features/organizers/presentation/screens/organizer_profile_screen.dart';
import 'package:mobile_app/shared/widgets/home_search_bar.dart';
import 'package:mobile_app/core/utils/avatar_utils.dart' show getInitials, getAvatarColor;
import 'package:cached_network_image/cached_network_image.dart';
import 'package:intl/intl.dart';

class TopOrganizersScreen extends StatefulWidget {
  const TopOrganizersScreen({super.key});

  @override
  State<TopOrganizersScreen> createState() => _TopOrganizersScreenState();
}

class _TopOrganizersScreenState extends State<TopOrganizersScreen> {
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final OrganizerService _organizerService = OrganizerService();
  
  List<Map<String, dynamic>> _allOrganizers = [];
  List<Map<String, dynamic>> _displayedOrganizers = [];
  String _searchQuery = '';
  bool _isLoading = false;
  bool _hasError = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _loadOrganizers();
    _searchController.addListener(_onSearchChanged);
  }

  @override
  void dispose() {
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onSearchChanged() {
    setState(() {
      _searchQuery = _searchController.text.toLowerCase();
      _filterOrganizers();
    });
  }

  void _filterOrganizers() {
    if (_searchQuery.isEmpty) {
      _displayedOrganizers = List.from(_allOrganizers);
    } else {
      _displayedOrganizers = _allOrganizers
          .where((organizer) =>
              organizer['name'].toString().toLowerCase().contains(_searchQuery))
          .toList();
    }
  }

  Future<void> _loadOrganizers() async {
    setState(() {
      _isLoading = true;
      _hasError = false;
      _errorMessage = null;
    });

    try {
      // Load a larger set of organizers (50 for the full screen)
      final organizers = await _organizerService.getTopOrganizers(limit: 50);
      
      // Map to UI format
      final mappedOrganizers = organizers.map((org) => EventMapper.mapToOrganizer(org)).toList();
      
      // Add stats to the mapped data
      for (int i = 0; i < mappedOrganizers.length && i < organizers.length; i++) {
        if (organizers[i]['stats'] != null) {
          mappedOrganizers[i]['stats'] = organizers[i]['stats'];
        }
      }

      setState(() {
        _allOrganizers = mappedOrganizers;
        _displayedOrganizers = List.from(_allOrganizers);
        _isLoading = false;
      });
    } catch (e) {
      setState(() {
        _isLoading = false;
        _hasError = true;
        _errorMessage = e.toString();
      });
    }
  }

  String _formatCurrency(double amount) {
    final formatter = NumberFormat.currency(symbol: '₦', decimalDigits: 0);
    return formatter.format(amount);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF5F5F5),
      appBar: AppBar(
        backgroundColor: Colors.white,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          color: AppTheme.textPrimary,
          onPressed: () => Navigator.pop(context),
        ),
        leadingWidth: 48,
        title: Text(
          'Top Organizers',
          style: AppTheme.heading3.copyWith(
            color: AppTheme.textPrimary,
            fontWeight: FontWeight.bold,
          ),
        ),
        centerTitle: false,
        titleSpacing: 0,
      ),
      body: Column(
        children: [
          // Search Bar (matching home screen design)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
            child: HomeSearchBar(
              hint: 'Search organizers...',
              controller: _searchController,
              onChanged: (value) {
                _onSearchChanged();
              },
            ),
          ),
          // Organizers List
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(),
                  )
                : _hasError
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(24.0),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.error_outline,
                                size: 64,
                                color: AppTheme.errorColor,
                              ),
                              const SizedBox(height: 16),
                              Text(
                                'Failed to load organizers',
                                style: AppTheme.bodyLarge.copyWith(
                                  color: AppTheme.textPrimary,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                _errorMessage ?? 'Unknown error',
                                style: AppTheme.bodyMedium.copyWith(
                                  color: AppTheme.textSecondary,
                                ),
                                textAlign: TextAlign.center,
                              ),
                              const SizedBox(height: 24),
                              ElevatedButton(
                                onPressed: _loadOrganizers,
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppTheme.primaryColor,
                                  foregroundColor: Colors.white,
                                ),
                                child: const Text('Retry'),
                              ),
                            ],
                          ),
                        ),
                      )
                    : _displayedOrganizers.isEmpty
                        ? Center(
                            child: Text(
                              _searchQuery.isNotEmpty
                                  ? 'No organizers found'
                                  : 'No organizers available',
                              style: AppTheme.bodyLarge.copyWith(
                                color: AppTheme.textSecondary,
                              ),
                            ),
                          )
                        : RefreshIndicator(
                            onRefresh: _loadOrganizers,
                            child: GridView.builder(
                              controller: _scrollController,
                              padding: const EdgeInsets.all(16),
                              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 2,
                                crossAxisSpacing: 16,
                                mainAxisSpacing: 16,
                                childAspectRatio: 0.65,
                              ),
                              itemCount: _displayedOrganizers.length,
                              itemBuilder: (context, index) {
                                final organizer = _displayedOrganizers[index];
                                final stats = organizer['stats'] as Map<String, dynamic>?;
                                
                                // Safely convert values to correct types
                                final eventCountRaw = stats?['eventCount'];
                                final ticketsSoldRaw = stats?['totalTicketsSold'];
                                final totalRevenueRaw = stats?['totalRevenue'];
                                
                                final eventCount = eventCountRaw is int 
                                    ? eventCountRaw 
                                    : (eventCountRaw is num ? eventCountRaw.toInt() : 0);
                                final ticketsSold = ticketsSoldRaw is int
                                    ? ticketsSoldRaw
                                    : (ticketsSoldRaw is num ? ticketsSoldRaw.toInt() : 0);
                                final totalRevenue = totalRevenueRaw is double
                                    ? totalRevenueRaw
                                    : (totalRevenueRaw is num ? totalRevenueRaw.toDouble() : 0.0);

                                return _buildOrganizerCard(
                                  organizer: organizer,
                                  eventCount: eventCount,
                                  ticketsSold: ticketsSold,
                                  totalRevenue: totalRevenue,
                                  rank: index + 1,
                                );
                              },
                            ),
                          ),
          ),
        ],
      ),
    );
  }

  Widget _buildOrganizerCard({
    required Map<String, dynamic> organizer,
    required int eventCount,
    required int ticketsSold,
    required double totalRevenue,
    required int rank,
  }) {
    final name = organizer['name'] as String;
    final avatarUrl = organizer['avatarUrl'] as String?;
    final id = organizer['id'] as String;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder: (context) => OrganizerProfileScreen(
                organizerId: id,
              ),
            ),
          );
        },
        borderRadius: BorderRadius.circular(16),
        child: Container(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.center,
              mainAxisAlignment: MainAxisAlignment.center,
              mainAxisSize: MainAxisSize.min,
              children: [
                // Rank Badge (top center)
                Container(
                  width: 20,
                  height: 20,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5F5F5),
                    shape: BoxShape.circle,
                  ),
                  child: Center(
                    child: Text(
                      '$rank',
                      style: AppTheme.bodySmall.copyWith(
                        color: AppTheme.textSecondary,
                        fontWeight: FontWeight.w600,
                        fontSize: 9,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                // Avatar
                Container(
                  width: 70,
                  height: 70,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                  ),
                  child: ClipOval(
                    child: avatarUrl != null && avatarUrl.isNotEmpty
                        ? CachedNetworkImage(
                            imageUrl: avatarUrl,
                            fit: BoxFit.cover,
                            placeholder: (context, url) => Container(
                              color: AppTheme.surfaceColor,
                              child: const Center(
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              ),
                            ),
                            errorWidget: (context, url, error) {
                              final initials = getInitials(name);
                              return Container(
                                color: getAvatarColor(name),
                                child: Center(
                                  child: Text(
                                    initials,
                                    style: AppTheme.heading3.copyWith(
                                      color: Colors.white,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 22,
                                    ),
                                  ),
                                ),
                              );
                            },
                          )
                        : Container(
                            color: getAvatarColor(name),
                            child: Center(
                              child: Text(
                                getInitials(name),
                                style: AppTheme.heading3.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.bold,
                                  fontSize: 22,
                                ),
                              ),
                            ),
                          ),
                  ),
                ),
                const SizedBox(height: 8),
                // Organizer Name
                Text(
                  name,
                  style: AppTheme.heading3.copyWith(
                    color: AppTheme.textPrimary,
                    fontWeight: FontWeight.bold,
                    fontSize: 13,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                // Stats
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _buildStatItem(
                      icon: Icons.event,
                      value: '$eventCount',
                      label: 'Events',
                    ),
                    const SizedBox(height: 4),
                    _buildStatItem(
                      icon: Icons.confirmation_number,
                      value: '$ticketsSold',
                      label: 'Tickets',
                    ),
                    if (totalRevenue > 0) ...[
                      const SizedBox(height: 4),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.attach_money,
                            size: 11,
                            color: AppTheme.primaryColor,
                          ),
                          const SizedBox(width: 2),
                          Flexible(
                            child: Text(
                              _formatCurrency(totalRevenue),
                              style: AppTheme.bodySmall.copyWith(
                                color: AppTheme.primaryColor,
                                fontWeight: FontWeight.w600,
                                fontSize: 10,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildStatItem({
    required IconData icon,
    required String value,
    required String label,
  }) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(
          icon,
          size: 12,
          color: AppTheme.textSecondary,
        ),
        const SizedBox(width: 4),
        Text(
          '$value $label',
          style: AppTheme.bodySmall.copyWith(
            color: AppTheme.textSecondary,
            fontSize: 11,
          ),
        ),
      ],
    );
  }
}

