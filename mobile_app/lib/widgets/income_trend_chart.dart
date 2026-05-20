import 'package:flutter/material.dart';
import 'package:fl_chart/fl_chart.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../theme/app_theme.dart';

class IncomeTrendChart extends StatelessWidget {
  final List<dynamic> trend;

  const IncomeTrendChart({super.key, required this.trend});

  String _formatMonth(String yyyyMm) {
    try {
      final parts = yyyyMm.split('-');
      final date = DateTime(int.parse(parts[0]), int.parse(parts[1]));
      return DateFormat('MMM').format(date);
    } catch (_) {
      return yyyyMm;
    }
  }

  String _formatK(double value) {
    if (value >= 1000000) {
      return '${(value / 1000000).toStringAsFixed(1)}M';
    } else if (value >= 1000) {
      return '${(value / 1000).toStringAsFixed(0)}K';
    }
    return value.toStringAsFixed(0);
  }

  @override
  Widget build(BuildContext context) {
    if (trend.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 40.0),
          child: Text(
            'No trend data yet.',
            style: GoogleFonts.nunito(
              color: AppTheme.neutralStone,
              fontSize: 15,
            ),
          ),
        ),
      );
    }

    final List<FlSpot> incomeSpots = [];
    final List<FlSpot> expenseSpots = [];

    double maxY = 10000; // default minimum max height

    for (int i = 0; i < trend.length; i++) {
      final item = trend[i];
      final inc = (item['income'] as num).toDouble();
      final exp = (item['expenses'] as num).toDouble();

      incomeSpots.add(FlSpot(i.toDouble(), inc));
      expenseSpots.add(FlSpot(i.toDouble(), exp));

      if (inc > maxY) maxY = inc;
      if (exp > maxY) maxY = exp;
    }

    // Add some padding to maxY
    maxY = maxY * 1.15;

    return Column(
      children: [
        SizedBox(
          height: 180,
          child: LineChart(
            LineChartData(
              gridData: const FlGridData(
                show: true,
                drawVerticalLine: false,
                horizontalInterval: null,
              ),
              titlesData: FlTitlesData(
                show: true,
                rightTitles: const AxisTitles(
                  sideTitles: SideTitles(showTitles: false),
                ),
                topTitles: const AxisTitles(
                  sideTitles: SideTitles(showTitles: false),
                ),
                bottomTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    reservedSize: 30,
                    interval: 1,
                    getTitlesWidget: (double value, TitleMeta meta) {
                      final index = value.toInt();
                      if (index >= 0 && index < trend.length) {
                        return Padding(
                          padding: const EdgeInsets.only(top: 8.0),
                          child: Text(
                            _formatMonth(trend[index]['month']),
                            style: GoogleFonts.nunito(
                              fontSize: 10,
                              color: AppTheme.neutralStone,
                            ),
                          ),
                        );
                      }
                      return const SizedBox();
                    },
                  ),
                ),
                leftTitles: AxisTitles(
                  sideTitles: SideTitles(
                    showTitles: true,
                    reservedSize: 40,
                    getTitlesWidget: (double value, TitleMeta meta) {
                      return Text(
                        _formatK(value),
                        style: GoogleFonts.nunito(
                          fontSize: 10,
                          color: AppTheme.neutralStone,
                        ),
                      );
                    },
                  ),
                ),
              ),
              borderData: FlBorderData(
                show: false,
              ),
              minX: 0,
              maxX: (trend.length - 1).toDouble(),
              minY: 0,
              maxY: maxY,
              lineBarsData: [
                LineChartBarData(
                  spots: incomeSpots,
                  isCurved: true,
                  color: AppTheme.primaryMint,
                  barWidth: 3,
                  isStrokeCapRound: true,
                  dotData: const FlDotData(show: true),
                  belowBarData: BarAreaData(show: false),
                ),
                LineChartBarData(
                  spots: expenseSpots,
                  isCurved: true,
                  color: AppTheme.secondarySky,
                  barWidth: 3,
                  isStrokeCapRound: true,
                  dotData: const FlDotData(show: true),
                  belowBarData: BarAreaData(show: false),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        // Chart legend
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              children: [
                Container(
                  width: 10,
                  height: 3,
                  color: AppTheme.primaryMint,
                ),
                const SizedBox(width: 4),
                Text(
                  'Income',
                  style: GoogleFonts.nunito(
                    fontSize: 12,
                    color: const Color(0xFF57534E),
                  ),
                ),
              ],
            ),
            const SizedBox(width: 24),
            Row(
              children: [
                Container(
                  width: 10,
                  height: 3,
                  color: AppTheme.secondarySky,
                ),
                const SizedBox(width: 4),
                Text(
                  'Expenses',
                  style: GoogleFonts.nunito(
                    fontSize: 12,
                    color: const Color(0xFF57534E),
                  ),
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }
}
