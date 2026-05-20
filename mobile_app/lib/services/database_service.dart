import 'package:flutter/material.dart';
import 'dart:typed_data';

abstract class DatabaseService extends ChangeNotifier {
  bool get isAuthenticated;
  String? get currentUserEmail;
  String? get currentUserId;
  bool get isLoading;

  Future<void> init();
  Future<void> login(String email, String password);
  Future<void> register(String email, String password);
  Future<void> logout();
  Future<Map<String, dynamic>> getUserInfo();
  Future<void> updateUserPhone(String phoneNumber);
  Future<Map<String, dynamic>> getDashboardData();
  Future<void> addTransaction(Map<String, dynamic> tx);
  Future<void> removeTransaction(String id);
  Future<String> processChatMessage(String message, {Uint8List? imageBytes, String? mimeType});
}

