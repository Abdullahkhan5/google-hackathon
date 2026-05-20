import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:google_fonts/google_fonts.dart';
import '../theme/app_theme.dart';

class SpendingDonut extends StatelessWidget {
  final Map<String, double> categories;

  const SpendingDonut({super.key, required this.categories});

  @override
  Widget build(BuildContext context) {
    // Filter out income and zero values
    final data = categories.entries
        .where((e) => e.key != 'income' && e.value > 0)
        .toList();

    if (data.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 40.0),
          child: Text(
            'No expenses this month.',
            style: GoogleFonts.nunito(
              color: AppTheme.neutralStone,
              fontSize: 15,
            ),
          ),
        ),
      );
    }

    final total = data.map((e) => e.value).reduce((a, b) => a + b);

    return Column(
      children: [
        SizedBox(
          height: 180,
          child: PieChart(
            PieChartData(
              sectionsSpace: 2,
              centerSpaceRadius: 55,
              sections: data.map((entry) {
                final style = AppTheme.getCategoryStyle(entry.key);
                final percentage = (entry.value / total * 100).toStringAsFixed(1);
                return PieChartSectionData(
                  color: style.color,
                  value: entry.value,
                  title: '$percentage%',
                  radius: 25,
                  titleStyle: GoogleFonts.manrope(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                );
              }).toList(),
            ),
          ),
        ),
        const SizedBox(height: 16),
        // Legend grid
        Wrap(
          spacing: 12,
          runSpacing: 8,
          alignment: WrapAlignment.center,
          children: data.map((entry) {
            final style = AppTheme.getCategoryStyle(entry.key);
            return Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: style.color,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 4),
                Text(
                  '${style.emoji} ${style.label}',
                  style: GoogleFonts.nunito(
                    fontSize: 12,
                    color: const Color(0xFF57534E),
                  ),
                ),
              ],
            );
          }).toList(),
        ),
      ],
    );
  }
}
