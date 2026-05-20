import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'database_service.dart';
import 'mock_database_service.dart';
import 'firebase_database_service.dart';

class ServiceManager extends ChangeNotifier {
  DatabaseService _activeService = MockDatabaseService();
  bool _isFirebaseMode = false;

  DatabaseService get activeService => _activeService;
  bool get isFirebaseMode => _isFirebaseMode;

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _isFirebaseMode = prefs.getBool('is_firebase_mode') ?? false;

    if (_isFirebaseMode) {
      _activeService = FirebaseDatabaseService();
    } else {
      _activeService = MockDatabaseService();
    }

    await _activeService.init();
    notifyListeners();
  }

  Future<void> setFirebaseMode(bool enabled) async {
    if (_isFirebaseMode == enabled) return;
    _isFirebaseMode = enabled;

    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('is_firebase_mode', enabled);

    // Logout from current before switching
    try {
      await _activeService.logout();
    } catch (_) {}

    if (enabled) {
      _activeService = FirebaseDatabaseService();
    } else {
      _activeService = MockDatabaseService();
    }

    await _activeService.init();
    notifyListeners();
  }
}
