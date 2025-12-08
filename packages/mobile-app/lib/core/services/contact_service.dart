import 'package:flutter_contacts/flutter_contacts.dart';
import 'package:permission_handler/permission_handler.dart';
import 'dart:convert';
import 'package:crypto/crypto.dart';

class ContactService {
  /// Check if contacts permission is granted
  Future<bool> hasPermission() async {
    final status = await Permission.contacts.status;
    return status.isGranted;
  }

  /// Request contacts permission
  Future<bool> requestPermission() async {
    final status = await Permission.contacts.request();
    return status.isGranted;
  }

  /// Check if permission can be requested (not permanently denied)
  Future<bool> canRequestPermission() async {
    final status = await Permission.contacts.status;
    return status != PermissionStatus.permanentlyDenied;
  }

  /// Open app settings to enable contacts permission
  Future<bool> openContactsSettings() async {
    return await openAppSettings();
  }

  /// Hash a phone number for privacy (SHA-256)
  String hashPhoneNumber(String phoneNumber) {
    // Normalize phone number (remove spaces, dashes, etc.)
    final normalized = phoneNumber.replaceAll(RegExp(r'[\s\-\(\)]'), '');
    // Hash using SHA-256
    final bytes = utf8.encode(normalized);
    final digest = sha256.convert(bytes);
    return digest.toString();
  }

  /// Get all contacts from device
  Future<List<Map<String, dynamic>>> getContacts() async {
    try {
      // Check permission
      if (!await hasPermission()) {
        final granted = await requestPermission();
        if (!granted) {
          throw Exception('Contacts permission denied');
        }
      }

      // Fetch contacts
      final contacts = await FlutterContacts.getContacts(
        withProperties: true,
        withThumbnail: false, // We don't need thumbnails for syncing
      );

      // Extract phone numbers and names
      final contactsList = <Map<String, dynamic>>[];

      for (final contact in contacts) {
        // Get all phone numbers for this contact
        if (contact.phones.isNotEmpty) {
          for (final phone in contact.phones) {
            // Only include contacts with valid phone numbers
            if (phone.number.trim().isNotEmpty) {
              contactsList.add({
                'phoneNumber': phone.number,
                'name': contact.name.first.isNotEmpty
                    ? contact.name.first
                    : contact.displayName,
                'contactName': contact.displayName,
              });
            }
          }
        }
      }

      return contactsList;
    } catch (e) {
      print('Error getting contacts: $e');
      rethrow;
    }
  }

  /// Get contacts count
  Future<int> getContactsCount() async {
    try {
      if (!await hasPermission()) {
        return 0;
      }

      final contacts = await FlutterContacts.getContacts();
      return contacts.length;
    } catch (e) {
      print('Error getting contacts count: $e');
      return 0;
    }
  }

  /// Prepare contacts for syncing (hash phone numbers)
  List<Map<String, dynamic>> prepareContactsForSync(
    List<Map<String, dynamic>> contacts,
  ) {
    return contacts.map((contact) {
      return {
        'phoneNumber': contact['phoneNumber'] as String,
        'name': contact['name'] as String? ?? contact['contactName'] as String?,
      };
    }).toList();
  }
}

