import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:mobile_app/core/theme/app_theme.dart';
import 'package:geolocator/geolocator.dart';
import 'package:http/http.dart' as http;
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'dart:convert';

class DirectionsWidget extends StatefulWidget {
  final String venue;
  final String address;
  final String city;
  final String state;
  final String country;
  final double? latitude;
  final double? longitude;

  const DirectionsWidget({
    super.key,
    required this.venue,
    required this.address,
    required this.city,
    this.state = '',
    required this.country,
    this.latitude,
    this.longitude,
  });

  @override
  State<DirectionsWidget> createState() => _DirectionsWidgetState();
}

class _DirectionsWidgetState extends State<DirectionsWidget> {
  LatLng? _eventLocation;
  bool _isLoading = true;
  final MapController _mapController = MapController();

  @override
  void initState() {
    super.initState();
    _geocodeAddress();
  }

  Future<void> _geocodeAddress() async {
    try {
      // Use stored coordinates if available (preferred method)
      if (widget.latitude != null && widget.longitude != null) {
        setState(() {
          _eventLocation = LatLng(widget.latitude!, widget.longitude!);
          _isLoading = false;
        });
        
        // Animate map to location after a short delay
        Future.delayed(const Duration(milliseconds: 300), () {
          if (_eventLocation != null && mounted) {
            _mapController.move(_eventLocation!, 15.0);
          }
        });
        return;
      }
      
      // Fallback to geocoding if coordinates not available
      // Build full address, handling cases where address might be empty
      String fullAddress;
      if (widget.address.isNotEmpty && widget.address.trim() != '') {
        fullAddress = widget.state.isNotEmpty
            ? '${widget.address}, ${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.address}, ${widget.city}, ${widget.country}';
      } else if (widget.venue.isNotEmpty) {
        fullAddress = widget.state.isNotEmpty
            ? '${widget.venue}, ${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.venue}, ${widget.city}, ${widget.country}';
      } else {
        fullAddress = widget.state.isNotEmpty
            ? '${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.city}, ${widget.country}';
      }
      
      final encodedAddress = Uri.encodeComponent(fullAddress);
      
      // Using Nominatim (OpenStreetMap) for free geocoding
      // Add proper headers to avoid rate limiting
      final url = 'https://nominatim.openstreetmap.org/search?q=$encodedAddress&format=json&limit=1&addressdetails=1';
      
      final response = await http.get(
        Uri.parse(url),
        headers: {
          'User-Agent': 'Passpro Mobile App',
          'Accept': 'application/json',
        },
      );
      
      if (response.statusCode == 200) {
        final data = json.decode(response.body);
        if (data.isNotEmpty && data[0]['lat'] != null && data[0]['lon'] != null) {
          final lat = double.tryParse(data[0]['lat'].toString());
          final lon = double.tryParse(data[0]['lon'].toString());
          
          if (lat != null && lon != null) {
            setState(() {
              _eventLocation = LatLng(lat, lon);
              _isLoading = false;
            });
            
            // Animate map to location after a short delay
            Future.delayed(const Duration(milliseconds: 300), () {
              if (_eventLocation != null && mounted) {
                _mapController.move(_eventLocation!, 15.0);
              }
            });
            return;
          }
        }
      }
      
      // If we get here, geocoding failed - but we can still show the button
      // The button will use address search instead
      setState(() {
        _isLoading = false;
        // Don't set error message - just allow the button to work with address
      });
    } catch (e) {
      // On error, still allow the button to work
      setState(() {
        _isLoading = false;
        // Don't show error - button will use address string
      });
    }
  }

  Future<void> _openGoogleMaps() async {
    try {
      // Build address string for fallback
      String addressString;
      if (widget.address.isNotEmpty && widget.address.trim() != '') {
        addressString = widget.state.isNotEmpty
            ? '${widget.address}, ${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.address}, ${widget.city}, ${widget.country}';
      } else if (widget.venue.isNotEmpty) {
        addressString = widget.state.isNotEmpty
            ? '${widget.venue}, ${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.venue}, ${widget.city}, ${widget.country}';
      } else {
        addressString = widget.state.isNotEmpty
            ? '${widget.city}, ${widget.state}, ${widget.country}'
            : '${widget.city}, ${widget.country}';
      }
      final encodedAddress = Uri.encodeComponent(addressString);

      // Get user's current location
      Position? userPosition;
      try {
        userPosition = await Geolocator.getCurrentPosition(
          desiredAccuracy: LocationAccuracy.high,
        );
      } catch (e) {
        // If we can't get user location, that's okay
        userPosition = null;
      }

      final String url;
      if (_eventLocation != null && userPosition != null) {
        // Open with directions from user's location using coordinates
        url = 'https://www.google.com/maps/dir/?api=1&destination=${_eventLocation!.latitude},${_eventLocation!.longitude}&origin=${userPosition.latitude},${userPosition.longitude}';
      } else if (_eventLocation != null) {
        // Show event location using coordinates
        url = 'https://www.google.com/maps/search/?api=1&query=${_eventLocation!.latitude},${_eventLocation!.longitude}';
      } else {
        // Fallback to address search
        url = 'https://www.google.com/maps/search/?api=1&query=$encodedAddress';
      }

      final uri = Uri.parse(url);
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Could not open Google Maps')),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Error: ${e.toString()}')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 24, vertical: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppTheme.borderColor.withOpacity(0.2),
          width: 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Map Preview
          ClipRRect(
            borderRadius: const BorderRadius.only(
              topLeft: Radius.circular(16),
              topRight: Radius.circular(16),
            ),
            child: Container(
              height: 200,
              width: double.infinity,
              color: AppTheme.surfaceColor,
              child: _isLoading
                  ? const Center(
                      child: CircularProgressIndicator(),
                    )
                  : _eventLocation != null
                      ? FlutterMap(
                          mapController: _mapController,
                          options: MapOptions(
                            initialCenter: _eventLocation!,
                            initialZoom: 15.0,
                            minZoom: 10.0,
                            maxZoom: 18.0,
                          ),
                          children: [
                            TileLayer(
                              urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                              userAgentPackageName: 'com.passpro.mobileapp',
                              maxZoom: 19,
                            ),
                            MarkerLayer(
                              markers: [
                                Marker(
                                  point: _eventLocation!,
                                  width: 40,
                                  height: 40,
                                  child: Icon(
                                    Icons.location_on,
                                    color: AppTheme.primaryColor,
                                    size: 40,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        )
                      : Center(
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                Icons.map_outlined,
                                size: 48,
                                color: AppTheme.textSecondary.withOpacity(0.5),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                'Map preview unavailable',
                                style: AppTheme.bodySmall.copyWith(
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Tap "Get Directions" to open in Maps',
                                style: AppTheme.bodySmall.copyWith(
                                  color: AppTheme.textSecondary.withOpacity(0.7),
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                        ),
            ),
          ),
          // Get Directions Button
          Padding(
            padding: const EdgeInsets.all(16),
            child: SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _isLoading ? null : _openGoogleMaps,
                icon: const Icon(Icons.directions, size: 20),
                label: const Text('Get Directions'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.primaryColor,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                  elevation: 0,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  @override
  void dispose() {
    _mapController.dispose();
    super.dispose();
  }
}

