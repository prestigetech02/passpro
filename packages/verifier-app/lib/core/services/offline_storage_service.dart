import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/app_constants.dart';

class OfflineStorageService {
  /// Store scan result for offline sync
  Future<void> storeOfflineScan({
    required String qrCodeString,
    required Map<String, dynamic> validationResult,
    required String scannerId,
    required DateTime scannedAt,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final scans = prefs.getStringList(AppConstants.offlineScansKey) ?? [];
    
    final scanData = {
      'qrCodeString': qrCodeString,
      'validationResult': validationResult,
      'scannerId': scannerId,
      'scannedAt': scannedAt.toIso8601String(),
      'synced': false,
    };

    scans.add(jsonEncode(scanData));
    await prefs.setStringList(AppConstants.offlineScansKey, scans);
  }

  /// Get pending offline scans
  Future<List<Map<String, dynamic>>> getPendingScans() async {
    final prefs = await SharedPreferences.getInstance();
    final scans = prefs.getStringList(AppConstants.offlineScansKey) ?? [];
    
    return scans
        .map((scan) => jsonDecode(scan) as Map<String, dynamic>)
        .where((scan) => scan['synced'] == false)
        .toList();
  }

  /// Mark scan as synced
  Future<void> markScanAsSynced(int index) async {
    final prefs = await SharedPreferences.getInstance();
    final scans = prefs.getStringList(AppConstants.offlineScansKey) ?? [];
    
    if (index < scans.length) {
      final scanData = jsonDecode(scans[index]) as Map<String, dynamic>;
      scanData['synced'] = true;
      scans[index] = jsonEncode(scanData);
      await prefs.setStringList(AppConstants.offlineScansKey, scans);
    }
  }

  /// Clear synced scans
  Future<void> clearSyncedScans() async {
    final prefs = await SharedPreferences.getInstance();
    final scans = prefs.getStringList(AppConstants.offlineScansKey) ?? [];
    
    final pendingScans = scans
        .where((scan) {
          final scanData = jsonDecode(scan) as Map<String, dynamic>;
          return scanData['synced'] == false;
        })
        .toList();
    
    await prefs.setStringList(AppConstants.offlineScansKey, pendingScans);
  }
}

