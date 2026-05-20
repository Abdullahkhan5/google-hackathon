import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:google_generative_ai/google_generative_ai.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'database_service.dart';

class FirebaseDatabaseService extends DatabaseService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;

  bool _isAuthenticated = false;
  String? _currentUserEmail;
  String? _currentUserId;
  bool _isLoading = false;

  @override
  bool get isAuthenticated => _isAuthenticated;
  @override
  String? get currentUserEmail => _currentUserEmail;
  @override
  String? get currentUserId => _currentUserId;
  @override
  bool get isLoading => _isLoading;

  String? _geminiApiKey;

  @override
  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    _geminiApiKey = prefs.getString('gemini_api_key');

    _auth.authStateChanges().listen((User? user) {
      _isAuthenticated = user != null;
      _currentUserEmail = user?.email;
      _currentUserId = user?.uid;
      notifyListeners();
    });
  }

  @override
  Future<void> login(String email, String password) async {
    _isLoading = true;
    notifyListeners();
    try {
      await _auth.signInWithEmailAndPassword(email: email.trim(), password: password);
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  @override
  Future<void> register(String email, String password) async {
    _isLoading = true;
    notifyListeners();
    try {
      final creds = await _auth.createUserWithEmailAndPassword(
        email: email.trim(),
        password: password,
      );
      if (creds.user != null) {
        await _db.collection('users').doc(creds.user!.uid).set({
          'email': email.toLowerCase(),
          'phone_number': null,
          'phone_verified': false,
          'created_at': FieldValue.serverTimestamp(),
        });
      }
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  @override
  Future<void> logout() async {
    await _auth.signOut();
  }

  @override
  Future<Map<String, dynamic>> getUserInfo() async {
    if (_currentUserId == null) throw Exception('Unauthorized.');
    final doc = await _db.collection('users').doc(_currentUserId).get();
    if (doc.exists) {
      return {
        'id': _currentUserId,
        'email': _currentUserEmail,
        'phone_number': doc.data()?['phone_number'],
        'phone_verified': doc.data()?['phone_verified'] ?? false,
      };
    }
    return {
      'id': _currentUserId,
      'email': _currentUserEmail,
      'phone_number': null,
      'phone_verified': false,
    };
  }

  @override
  Future<void> updateUserPhone(String phoneNumber) async {
    if (_currentUserId == null) throw Exception('Unauthorized.');
    await _db.collection('users').doc(_currentUserId).set({
      'phone_number': phoneNumber,
    }, SetOptions(merge: true));
    notifyListeners();
  }

  @override
  Future<Map<String, dynamic>> getDashboardData() async {
    if (_currentUserId == null) throw Exception('Unauthorized.');
    final snapshot = await _db
        .collection('transactions')
        .where('user_id', isEqualTo: _currentUserId)
        .get();

    final txs = snapshot.docs.map((doc) {
      final data = doc.data();
      return {
        'id': doc.id,
        ...data,
        'transaction_date': data['transaction_date'] ?? DateTime.now().toIso8601String(),
      };
    }).toList();

    final now = DateTime.now();
    double income = 0;
    double expenses = 0;
    final categoriesMap = <String, double>{};
    Map<String, dynamic>? mostExpensive;
    final repeatedMap = <String, int>{};

    final recent = <Map<String, dynamic>>[];

    for (final tx in txs) {
      final txDate = DateTime.parse(tx['transaction_date'] as String);
      if (txDate.year == now.year && txDate.month == now.month) {
        final amt = (tx['amount_pkr'] as num).toDouble();
        if (tx['type'] == 'income') {
          income += amt;
        } else {
          expenses += amt;
          final cat = tx['category'] as String;
          categoriesMap[cat] = (categoriesMap[cat] ?? 0.0) + amt;

          if (mostExpensive == null || amt > (mostExpensive['amount_pkr'] as num).toDouble()) {
            mostExpensive = tx;
          }
        }

        final itemName = tx['item_name'] as String;
        repeatedMap[itemName] = (repeatedMap[itemName] ?? 0) + 1;
      }
    }

    // Sort transactions by date desc for recent list
    final sortedTxs = List<Map<String, dynamic>>.from(txs)
      ..sort((a, b) => b['transaction_date'].toString().compareTo(a['transaction_date'].toString()));

    recent.addAll(sortedTxs.take(6));

    // monthly trend (last 5 months)
    final trendMap = <String, Map<String, double>>{};
    for (int i = 4; i >= 0; i--) {
      final d = DateTime(now.year, now.month - i, 1);
      final key = '${d.year}-${d.month.toString().padLeft(2, '0')}';
      trendMap[key] = {'income': 0.0, 'expenses': 0.0};
    }

    for (final tx in txs) {
      final txDate = DateTime.parse(tx['transaction_date'] as String);
      final key = '${txDate.year}-${txDate.month.toString().padLeft(2, '0')}';
      if (trendMap.containsKey(key)) {
        final amt = (tx['amount_pkr'] as num).toDouble();
        if (tx['type'] == 'income') {
          trendMap[key]!['income'] = trendMap[key]!['income']! + amt;
        } else {
          trendMap[key]!['expenses'] = trendMap[key]!['expenses']! + amt;
        }
      }
    }

    final trendList = trendMap.entries.map((e) {
      return {
        'month': e.key,
        'income': e.value['income'],
        'expenses': e.value['expenses'],
      };
    }).toList();

    // Find most repeated item name
    String? mostRepeatedName;
    int mostRepeatedCount = 0;
    for (final entry in repeatedMap.entries) {
      if (entry.value > mostRepeatedCount) {
        mostRepeatedCount = entry.value;
        mostRepeatedName = entry.key;
      }
    }

    final savings = income - expenses;
    final savingsPct = income > 0 ? (savings / income * 100).round() : null;

    return {
      'total_income': income,
      'total_expenses': expenses,
      'savings': savings,
      'savings_pct': savingsPct,
      'categories': categoriesMap,
      'hot_items': {
        'most_expensive': mostExpensive,
        'most_repeated': mostRepeatedName != null
            ? {'item_name': mostRepeatedName, 'count': mostRepeatedCount}
            : null,
      },
      'recent_transactions': recent,
      'monthly_trend': trendList,
    };
  }

  @override
  Future<void> addTransaction(Map<String, dynamic> tx) async {
    if (_currentUserId == null) throw Exception('Unauthorized.');
    await _db.collection('transactions').add({
      'user_id': _currentUserId,
      'item_name': tx['item_name'],
      'amount_pkr': tx['amount_pkr'],
      'type': tx['type'],
      'category': tx['category'],
      'transaction_date': tx['transaction_date'] ?? DateTime.now().toIso8601String(),
      'created_at': DateTime.now().toIso8601String(),
      'notes': tx['notes'],
    });
    notifyListeners();
  }

  @override
  Future<void> removeTransaction(String id) async {
    if (_currentUserId == null) throw Exception('Unauthorized.');
    await _db.collection('transactions').doc(id).delete();
    notifyListeners();
  }

  @override
  Future<String> processChatMessage(String message, {Uint8List? imageBytes, String? mimeType}) async {
    if (_currentUserId == null) throw Exception('Unauthorized.');

    final prefs = await SharedPreferences.getInstance();
    _geminiApiKey = prefs.getString('gemini_api_key');

    // Parse and execute via Gemini
    if (_geminiApiKey != null && _geminiApiKey!.trim().isNotEmpty) {
      try {
        final model = GenerativeModel(
          model: 'gemini-1.5-flash',
          apiKey: _geminiApiKey!,
        );
        final systemPrompt = '''
You are the AI assistant for Muhassib Khata, a personal finance tracker.
You analyze the user's plain-language message (and optionally any attached image/receipt), extract the intent, and output a raw JSON structure representing the database operation they want to perform.
You MUST output ONLY raw JSON. No Markdown formatting or backticks around the JSON.

JSON output structure:
{
  "intent": "add" | "remove" | "search" | "calculate_total" | "calculate_savings" | "unknown",
  "item_name": "name of item/merchant (e.g. Netflix, Carrefour, Burger Lab, K-Electric, Uber)",
  "amount": number,
  "type": "expense" | "income",
  "category": "grocery" | "subscriptions" | "gym" | "food" | "personal_shopping" | "income" | "utilities" | "miscellaneous",
  "transaction_date": "ISO-8601 date (default to today: ${DateTime.now().toIso8601String()})",
  "time_period": "daily" | "weekly" | "monthly" | "yearly",
  "notes": "any extra context"
}

Category Rules:
- grocery: supermarket, food items, vegetables, Carrefour, Imtiaz
- subscriptions: Netflix, Spotify, iCloud, ChatGPT, SaaS
- gym: workout, membership, protein, sports
- food: restaurants, dining, cafe, Burger, Espresso, Tea, Lunch
- personal_shopping: shopping, clothes, shoes, makeup, electronics
- utilities: electric bill, gas bill, water bill, internet bill, phone bill, utility charges
- miscellaneous: travel, transport, Uber, Careem, petrol, flights, medical, doctor, pharmacy, gifts, transfers, others
- income: salary, freelance, profits, cash-in
- default: if expense, match best category. If income, category MUST be 'income'.

User Message: "$message"
''';
        final response = await model.generateContent([
          imageBytes != null
              ? Content.multi([
                  TextPart(systemPrompt),
                  DataPart(mimeType ?? 'image/jpeg', imageBytes),
                ])
              : Content.text(systemPrompt),
        ]);

        final text = response.text;
        if (text != null) {
          final cleanJsonStr = text.replaceAll('```json', '').replaceAll('```', '').trim();
          final parsed = jsonDecode(cleanJsonStr) as Map<String, dynamic>;
          return await _executeAgentIntent(parsed);
        }
      } catch (e) {
        debugPrint('Gemini Agent Error: $e');
      }
    }

    // Basic rule based fallback for Firebase
    final lower = message.toLowerCase();
    final parsed = <String, dynamic>{
      'intent': 'unknown',
      'item_name': 'Unknown Item',
      'amount': 0.0,
      'type': 'expense',
      'category': 'personal_shopping',
      'transaction_date': DateTime.now().toIso8601String(),
    };

    final amountRegex = RegExp(r'(?:spent|added|rs\.?|pkr)\s*(\d+)');
    final match = amountRegex.firstMatch(lower);
    if (match != null) {
      parsed['amount'] = double.parse(match.group(1)!);
    } else {
      final numberRegex = RegExp(r'\b(\d+)\b');
      final numMatch = numberRegex.firstMatch(lower);
      if (numMatch != null) {
        parsed['amount'] = double.parse(numMatch.group(1)!);
      }
    }

    if (lower.contains('salary') || lower.contains('income') || lower.contains('earned') || lower.contains('received')) {
      parsed['intent'] = 'add';
      parsed['type'] = 'income';
      parsed['category'] = 'income';
      parsed['item_name'] = lower.contains('salary') ? 'Salary' : 'Income Received';
    } else if (lower.contains('spent') || lower.contains('bought') || lower.contains('paid') || lower.contains('cost') || lower.contains('expense')) {
      parsed['intent'] = 'add';
      parsed['type'] = 'expense';

      if (lower.contains('netflix') || lower.contains('spotify') || lower.contains('sub') || lower.contains('cloud')) {
        parsed['category'] = 'subscriptions';
        parsed['item_name'] = 'Subscription';
      } else if (lower.contains('grocery') || lower.contains('store') || lower.contains('market') || lower.contains('carrefour')) {
        parsed['category'] = 'grocery';
        parsed['item_name'] = 'Groceries';
      } else if (lower.contains('gym') || lower.contains('workout') || lower.contains('protein')) {
        parsed['category'] = 'gym';
        parsed['item_name'] = 'Gym Workout';
      } else if (lower.contains('food') || lower.contains('restaurant') || lower.contains('lunch') || lower.contains('dinner') || lower.contains('eat') || lower.contains('burger') || lower.contains('cafe')) {
        parsed['category'] = 'food';
        parsed['item_name'] = 'Food / Restaurant';
      } else if (lower.contains('bill') || lower.contains('electric') || lower.contains('gas') || lower.contains('water') || lower.contains('internet') || lower.contains('phone')) {
        parsed['category'] = 'utilities';
        parsed['item_name'] = 'Utility Bill';
      } else if (lower.contains('uber') || lower.contains('careem') || lower.contains('petrol') || lower.contains('ride') || lower.contains('travel') || lower.contains('medical') || lower.contains('doctor') || lower.contains('pharmacy')) {
        parsed['category'] = 'miscellaneous';
        parsed['item_name'] = 'Miscellaneous';
      } else {
        parsed['category'] = 'personal_shopping';
        parsed['item_name'] = 'Personal Shopping';
      }
    } else if (lower.contains('total') || lower.contains('spending') || lower.contains('spent in total')) {
      parsed['intent'] = 'calculate_total';
    } else if (lower.contains('savings') || lower.contains('save')) {
      parsed['intent'] = 'calculate_savings';
    } else if (lower.contains('remove') || lower.contains('delete')) {
      parsed['intent'] = 'remove';
      final parts = lower.split(' ');
      if (parts.length > 1) {
        parsed['item_name'] = parts.last;
      }
    }

    if (parsed['intent'] == 'add' && parsed['amount'] > 0) {
      return await _executeAgentIntent(parsed);
    } else if (parsed['intent'] == 'calculate_total') {
      final data = await getDashboardData();
      return 'You have spent a total of PKR ${data['total_expenses'].toStringAsFixed(0)} this month.';
    } else if (parsed['intent'] == 'calculate_savings') {
      final data = await getDashboardData();
      return 'You saved PKR ${data['savings'].toStringAsFixed(0)} this month (${data['savings_pct'] ?? 0}% of income).';
    }

    return 'I\'m not sure what you\'d like to do. Try something like "spent 500 on lunch" or configure your Gemini API Key in Settings for advanced AI!';
  }

  Future<String> _executeAgentIntent(Map<String, dynamic> agentOutput) async {
    final intent = agentOutput['intent'] as String;
    if (intent == 'add') {
      final amount = (agentOutput['amount'] as num).toDouble();
      final type = agentOutput['type'] as String;
      final category = agentOutput['category'] as String;
      final itemName = agentOutput['item_name'] as String;
      final notes = agentOutput['notes'] as String?;

      await addTransaction({
        'item_name': itemName,
        'amount_pkr': amount,
        'type': type,
        'category': category,
        'transaction_date': agentOutput['transaction_date'] ?? DateTime.now().toIso8601String(),
        'notes': notes,
      });

      return 'Added "$itemName" — PKR ${amount.toStringAsFixed(0)} ($type / $category)';
    } else if (intent == 'remove') {
      final itemName = agentOutput['item_name'] as String?;
      if (itemName != null) {
        final snapshot = await _db
            .collection('transactions')
            .where('user_id', isEqualTo: _currentUserId)
            .get();
        final doc = snapshot.docs.firstWhere(
          (d) => (d.data()['item_name'] as String).toLowerCase().contains(itemName.toLowerCase()),
        );
        await removeTransaction(doc.id);
        return 'Removed transaction "${doc.data()['item_name']}" (PKR ${doc.data()['amount_pkr']}).';
      }
      return 'I could not find any matching transaction to remove.';
    } else if (intent == 'calculate_total') {
      final data = await getDashboardData();
      return 'Your total expenses this month are PKR ${data['total_expenses'].toStringAsFixed(0)}.';
    } else if (intent == 'calculate_savings') {
      final data = await getDashboardData();
      return 'Your savings this month are PKR ${data['savings'].toStringAsFixed(0)} (${data['savings_pct'] ?? 0}% of income).';
    }

    return 'I parsed the message but couldn\'t perform a specific database action.';
  }
}
