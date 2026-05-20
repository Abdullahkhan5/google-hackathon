import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // Color palette
  static const Color primaryMint = Color(0xFF10B981);
  static const Color primaryDark = Color(0xFF059669);
  static const Color secondarySky = Color(0xFF38BDF8);
  static const Color skyDeep = Color(0xFF0EA5E9);
  static const Color warningAmber = Color(0xFFF59E0B);
  static const Color neutralStone = Color(0xFF78716C);
  static const Color textDark = Color(0xFF1C1917);
  static const Color textMuted = Color(0xFFA8A29E);
  static const Color bgLight = Color(0xFFFAFFFE);
  static const Color borderStone = Color(0xFFE7E5E4);

  static const Color cardBg = Colors.white;

  // Category mapping styles
  static Map<String, CategoryStyle> get categories => {
    'grocery': CategoryStyle(
      label: 'Grocery',
      emoji: '🛒',
      color: primaryMint,
      bg: const Color(0x1710B981),
    ),
    'subscriptions': CategoryStyle(
      label: 'Subscriptions',
      emoji: '📱',
      color: secondarySky,
      bg: const Color(0x1738BDF8),
    ),
    'gym': CategoryStyle(
      label: 'Gym',
      emoji: '💪',
      color: primaryDark,
      bg: const Color(0x17059669),
    ),
    'food': CategoryStyle(
      label: 'Food',
      emoji: '🍽️',
      color: warningAmber,
      bg: const Color(0x17F59E0B),
    ),
    'personal_shopping': CategoryStyle(
      label: 'Shopping',
      emoji: '🛍️',
      color: skyDeep,
      bg: const Color(0x170EA5E9),
    ),
    'income': CategoryStyle(
      label: 'Income',
      emoji: '💰',
      color: primaryMint,
      bg: const Color(0x1710B981),
    ),
    'utilities': CategoryStyle(
      label: 'Utilities',
      emoji: '⚡',
      color: const Color(0xFFF59E0B),
      bg: const Color(0x17F59E0B),
    ),
    'miscellaneous': CategoryStyle(
      label: 'Miscellaneous',
      emoji: '📦',
      color: const Color(0xFF8B5CF6),
      bg: const Color(0x178B5CF6),
    ),
  };

  static CategoryStyle getCategoryStyle(String category) {
    return categories[category] ??
        CategoryStyle(
          label: category,
          emoji: '📦',
          color: neutralStone,
          bg: const Color(0x1778716C),
        );
  }

  // Get ThemeData
  static ThemeData get lightTheme {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: bgLight,
      colorScheme: ColorScheme.fromSeed(
        seedColor: primaryMint,
        primary: primaryMint,
        secondary: secondarySky,
        surface: cardBg,
      ),
      textTheme: TextTheme(
        headlineLarge: GoogleFonts.manrope(
          color: textDark,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
        ),
        titleLarge: GoogleFonts.manrope(
          color: textDark,
          fontWeight: FontWeight.bold,
          letterSpacing: 0.0,
        ),
        bodyLarge: GoogleFonts.nunito(
          color: textDark,
          fontSize: 16,
        ),
        bodyMedium: GoogleFonts.nunito(
          color: textDark,
          fontSize: 14,
        ),
        labelLarge: GoogleFonts.manrope(
          fontWeight: FontWeight.bold,
          letterSpacing: 0.5,
        ),
      ),
    );
  }
}

class CategoryStyle {
  final String label;
  final String emoji;
  final Color color;
  final Color bg;

  CategoryStyle({
    required this.label,
    required this.emoji,
    required this.color,
    required this.bg,
  });
}
