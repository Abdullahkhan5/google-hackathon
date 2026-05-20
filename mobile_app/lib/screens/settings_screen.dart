import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../theme/app_theme.dart';
import '../services/service_manager.dart';
import '../services/mock_database_service.dart';
import 'login_screen.dart';

class SettingsScreen extends StatefulWidget {
  final ServiceManager serviceManager;

  const SettingsScreen({super.key, required this.serviceManager});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _geminiKeyController = TextEditingController();
  bool _isFirebaseMode = false;

  @override
  void initState() {
    super.initState();
    _isFirebaseMode = widget.serviceManager.isFirebaseMode;
    _loadApiKey();
  }

  Future<void> _loadApiKey() async {
    final prefs = await SharedPreferences.getInstance();
    setState(() {
      _geminiKeyController.text = prefs.getString('gemini_api_key') ?? '';
    });
  }

  Future<void> _saveApiKey() async {
    final key = _geminiKeyController.text.trim();
    final prefs = await SharedPreferences.getInstance();
    if (key.isEmpty) {
      await prefs.remove('gemini_api_key');
      if (widget.serviceManager.activeService is MockDatabaseService) {
        await (widget.serviceManager.activeService as MockDatabaseService).setGeminiApiKey(null);
      }
    } else {
      await prefs.setString('gemini_api_key', key);
      if (widget.serviceManager.activeService is MockDatabaseService) {
        await (widget.serviceManager.activeService as MockDatabaseService).setGeminiApiKey(key);
      }
    }

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Gemini API Key saved successfully!'),
          backgroundColor: AppTheme.primaryMint,
        ),
      );
    }
  }

  Future<void> _toggleFirebaseMode(bool val) async {
    setState(() {
      _isFirebaseMode = val;
    });
    await widget.serviceManager.setFirebaseMode(val);

    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(val
              ? 'Switched to Firebase Database Mode!'
              : 'Switched to Local Mock Database Mode!'),
          backgroundColor: AppTheme.primaryMint,
        ),
      );
    }
  }

  Future<void> _handleLogout() async {
    await widget.serviceManager.activeService.logout();
    if (mounted) {
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(
          builder: (_) => LoginScreen(serviceManager: widget.serviceManager),
        ),
        (route) => false,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          'Settings',
          style: GoogleFonts.manrope(
            fontWeight: FontWeight.bold,
            color: AppTheme.textDark,
          ),
        ),
        backgroundColor: Colors.white,
        elevation: 0,
        iconTheme: const IconThemeData(color: AppTheme.textDark),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // DB switch card
            _buildSectionHeader('Database Settings'),
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: const BorderSide(color: AppTheme.borderStone),
              ),
              color: Colors.white,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
                child: Column(
                  children: [
                    SwitchListTile(
                      title: Text(
                        'Firebase Mode',
                        style: GoogleFonts.manrope(
                          fontWeight: FontWeight.bold,
                          color: AppTheme.textDark,
                        ),
                      ),
                      subtitle: Text(
                        'Store transactions in Cloud Firestore. Requires credentials.',
                        style: GoogleFonts.nunito(
                          fontSize: 12,
                          color: AppTheme.neutralStone,
                        ),
                      ),
                      activeColor: AppTheme.primaryMint,
                      value: _isFirebaseMode,
                      onChanged: _toggleFirebaseMode,
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // AI settings card
            _buildSectionHeader('AI Agent Settings'),
            Card(
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: const BorderSide(color: AppTheme.borderStone),
              ),
              color: Colors.white,
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'Gemini API Key',
                      style: GoogleFonts.manrope(
                        fontWeight: FontWeight.bold,
                        color: AppTheme.textDark,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Provide an API key to enable high-quality natural language parsing of transactions in chat.',
                      style: GoogleFonts.nunito(
                        fontSize: 12,
                        color: AppTheme.neutralStone,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: _geminiKeyController,
                      obscureText: true,
                      decoration: InputDecoration(
                        hintText: 'AIzaSy...',
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(8),
                          borderSide: const BorderSide(color: AppTheme.borderStone),
                        ),
                        focusedBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(8),
                          borderSide: const BorderSide(color: AppTheme.primaryMint, width: 2),
                        ),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      ),
                    ),
                    const SizedBox(height: 12),
                    ElevatedButton(
                      onPressed: _saveApiKey,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.primaryMint,
                        foregroundColor: Colors.white,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                        elevation: 0,
                      ),
                      child: Text(
                        'Save Key',
                        style: GoogleFonts.manrope(fontWeight: FontWeight.bold),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 40),

            // Logout Button
            OutlinedButton(
              onPressed: _handleLogout,
              style: OutlinedButton.styleFrom(
                foregroundColor: Colors.red,
                side: const BorderSide(color: Colors.red),
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: Text(
                'Log Out',
                style: GoogleFonts.manrope(
                  fontWeight: FontWeight.bold,
                  fontSize: 14,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Padding(
      padding: const EdgeInsets.only(left: 4.0, bottom: 8.0),
      child: Text(
        title.toUpperCase(),
        style: GoogleFonts.manrope(
          fontSize: 11,
          fontWeight: FontWeight.bold,
          color: AppTheme.textMuted,
          letterSpacing: 1.0,
        ),
      ),
    );
  }
}
