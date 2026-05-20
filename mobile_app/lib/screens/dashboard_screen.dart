import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import '../theme/app_theme.dart';
import '../services/service_manager.dart';
import '../widgets/spending_donut_chart.dart';
import '../widgets/income_trend_chart.dart';
import 'chat_screen.dart';
import 'settings_screen.dart';

class DashboardScreen extends StatefulWidget {
  final ServiceManager serviceManager;

  const DashboardScreen({super.key, required this.serviceManager});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  late Future<Map<String, dynamic>> _dashboardDataFuture;
  Map<String, dynamic>? _userProfile;
  final _phoneController = TextEditingController();
  bool _isLinkingPhone = false;

  @override
  void initState() {
    super.initState();
    _refreshData();
  }

  @override
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  void _refreshData() {
    setState(() {
      _dashboardDataFuture = widget.serviceManager.activeService.getDashboardData();
    });
    _loadUserProfile();
  }

  Future<void> _loadUserProfile() async {
    try {
      final info = await widget.serviceManager.activeService.getUserInfo();
      setState(() {
        _userProfile = info;
        if (info['phone_number'] != null) {
          _phoneController.text = info['phone_number'] as String;
        }
      });
    } catch (_) {}
  }

  Future<void> _updatePhone() async {
    final phone = _phoneController.text.trim();
    if (phone.isEmpty) return;

    setState(() {
      _isLinkingPhone = true;
    });

    try {
      await widget.serviceManager.activeService.updateUserPhone(phone);
      await _loadUserProfile();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('WhatsApp number linked successfully!'),
            backgroundColor: AppTheme.primaryMint,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error linking phone: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      setState(() {
        _isLinkingPhone = false;
      });
    }
  }

  String _formatCurrency(double val) {
    final format = NumberFormat.currency(symbol: 'PKR ', decimalDigits: 0);
    return format.format(val);
  }

  String _formatShortDate(String isoString) {
    try {
      final dt = DateTime.parse(isoString);
      return DateFormat('MMM d').format(dt);
    } catch (_) {
      return isoString;
    }
  }

  Future<void> _showAddTransactionDialog() async {
    final nameController = TextEditingController();
    final amountController = TextEditingController();
    final notesController = TextEditingController();
    String type = 'expense';
    String category = 'grocery';
    DateTime selectedDate = DateTime.now();

    await showDialog(
      context: context,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            return AlertDialog(
              title: Text(
                'Add Transaction',
                style: GoogleFonts.manrope(fontWeight: FontWeight.bold),
              ),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Type Row
                    Row(
                      children: [
                        Expanded(
                          child: ChoiceChip(
                            label: const Center(child: Text('Expense')),
                            selected: type == 'expense',
                            selectedColor: const Color(0x30EF4444),
                            onSelected: (val) {
                              if (val) {
                                setDialogState(() {
                                  type = 'expense';
                                  category = 'grocery';
                                });
                              }
                            },
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: ChoiceChip(
                            label: const Center(child: Text('Income')),
                            selected: type == 'income',
                            selectedColor: const Color(0x3010B981),
                            onSelected: (val) {
                              if (val) {
                                setDialogState(() {
                                  type = 'income';
                                  category = 'income';
                                });
                              }
                            },
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),

                    // Name
                    TextField(
                      controller: nameController,
                      decoration: const InputDecoration(
                        labelText: 'Merchant / Item Name',
                        border: OutlineInputBorder(),
                        contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Amount
                    TextField(
                      controller: amountController,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: const InputDecoration(
                        labelText: 'Amount (PKR)',
                        border: OutlineInputBorder(),
                        contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Category (Expenses only)
                    if (type == 'expense') ...[
                      DropdownButtonFormField<String>(
                        value: category,
                        decoration: const InputDecoration(
                          labelText: 'Category',
                          border: OutlineInputBorder(),
                          contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                        ),
                        items: AppTheme.categories.entries
                            .where((e) => e.key != 'income')
                            .map((e) {
                          return DropdownMenuItem(
                            value: e.key,
                            child: Text('${e.value.emoji} ${e.value.label}'),
                          );
                        }).toList(),
                        onChanged: (val) {
                          if (val != null) {
                            setDialogState(() {
                              category = val;
                            });
                          }
                        },
                      ),
                      const SizedBox(height: 12),
                    ],

                    // Notes
                    TextField(
                      controller: notesController,
                      decoration: const InputDecoration(
                        labelText: 'Notes (Optional)',
                        border: OutlineInputBorder(),
                        contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Date selector
                    OutlinedButton.icon(
                      icon: const Icon(Icons.calendar_today, size: 16),
                      label: Text('Date: ${DateFormat('yyyy-MM-dd').format(selectedDate)}'),
                      onPressed: () async {
                        final picked = await showDatePicker(
                          context: context,
                          initialDate: selectedDate,
                          firstDate: DateTime(2020),
                          lastDate: DateTime(2030),
                        );
                        if (picked != null) {
                          setDialogState(() {
                            selectedDate = picked;
                          });
                        }
                      },
                    ),
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Cancel'),
                ),
                ElevatedButton(
                  onPressed: () async {
                    final name = nameController.text.trim();
                    final amt = double.tryParse(amountController.text.trim()) ?? 0;
                    if (name.isEmpty || amt <= 0) return;

                    await widget.serviceManager.activeService.addTransaction({
                      'item_name': name,
                      'amount_pkr': amt,
                      'type': type,
                      'category': category,
                      'transaction_date': selectedDate.toIso8601String(),
                      'notes': notesController.text.trim(),
                    });

                    if (context.mounted) {
                      Navigator.pop(context);
                      _refreshData();
                    }
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primaryMint,
                    foregroundColor: Colors.white,
                  ),
                  child: const Text('Add'),
                ),
              ],
            );
          },
        );
      },
    );
  }

  Future<void> _deleteTransaction(String id) async {
    await widget.serviceManager.activeService.removeTransaction(id);
    _refreshData();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Transaction deleted.'),
          backgroundColor: Colors.black87,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.serviceManager.activeService,
      builder: (context, _) {
        return Scaffold(
          backgroundColor: AppTheme.bgLight,
          appBar: AppBar(
            backgroundColor: Colors.white,
            elevation: 0,
            title: Text(
              'Muhassib Khata',
              style: GoogleFonts.manrope(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: AppTheme.textDark,
                letterSpacing: -0.5,
              ),
            ),
            actions: [
              IconButton(
                icon: const Icon(Icons.chat_bubble_outline_rounded, color: AppTheme.textDark),
                onPressed: () {
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ChatScreen(serviceManager: widget.serviceManager),
                    ),
                  );
                },
              ),
              IconButton(
                icon: const Icon(Icons.settings_outlined, color: AppTheme.textDark),
                onPressed: () async {
                  await Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => SettingsScreen(serviceManager: widget.serviceManager),
                    ),
                  );
                  _refreshData();
                },
              ),
              const SizedBox(width: 8),
            ],
          ),
          floatingActionButton: FloatingActionButton(
            backgroundColor: AppTheme.primaryMint,
            foregroundColor: Colors.white,
            shape: const CircleBorder(),
            onPressed: _showAddTransactionDialog,
            child: const Icon(Icons.add, size: 28),
          ),
          body: RefreshIndicator(
            onRefresh: () async {
              _refreshData();
            },
            color: AppTheme.primaryMint,
            child: FutureBuilder<Map<String, dynamic>>(
              future: _dashboardDataFuture,
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Center(
                    child: CircularProgressIndicator(color: AppTheme.primaryMint),
                  );
                }

                if (snapshot.hasError) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24.0),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.error_outline, size: 48, color: Colors.red),
                          const SizedBox(height: 16),
                          Text(
                            'Error loading dashboard: ${snapshot.error}',
                            textAlign: TextAlign.center,
                            style: GoogleFonts.nunito(color: AppTheme.textDark),
                          ),
                          const SizedBox(height: 16),
                          ElevatedButton(
                            onPressed: _refreshData,
                            child: const Text('Try Again'),
                          ),
                        ],
                      ),
                    ),
                  );
                }

                final data = snapshot.data!;
                final recentTxs = data['recent_transactions'] as List<dynamic>;
                final monthlyTrend = data['monthly_trend'] as List<dynamic>;

                final totalIncome = (data['total_income'] as num).toDouble();
                final totalExpenses = (data['total_expenses'] as num).toDouble();
                final savings = (data['savings'] as num).toDouble();
                final savingsPct = data['savings_pct'] as int?;

                final hotItems = data['hot_items'] as Map<String, dynamic>?;
                final mostExpensive = hotItems?['most_expensive'] as Map<String, dynamic>?;
                final mostRepeated = hotItems?['most_repeated'] as Map<String, dynamic>?;

                final hasPhoneLinked = _userProfile?['phone_number'] != null;

                return SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Mode indicator banner
                      _buildModeIndicator(),
                      const SizedBox(height: 16),

                      // WhatsApp Link Banner
                      if (!hasPhoneLinked) _buildWhatsAppBanner(),
                      const SizedBox(height: 16),

                      // Summary Cards (Grid)
                      _buildSummaryCards(totalIncome, totalExpenses, savings, savingsPct),
                      const SizedBox(height: 24),

                      // Charts Section
                      _buildChartsSection(data['categories'] as Map<String, double>, monthlyTrend),
                      const SizedBox(height: 24),

                      // Hot Items Section
                      _buildHotItemsSection(mostExpensive, mostRepeated),
                      const SizedBox(height: 24),

                      // Recent Transactions Section
                      _buildRecentTransactionsSection(recentTxs),
                      const SizedBox(height: 80), // extra padding for fab
                    ],
                  ),
                );
              },
            ),
          ),
        );
      },
    );
  }

  Widget _buildModeIndicator() {
    final isFirebase = widget.serviceManager.isFirebaseMode;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: isFirebase ? const Color(0xFFEFF6FF) : const Color(0xFFECFDF5),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: isFirebase ? const Color(0xFFBFDBFE) : const Color(0xFFA7F3D0),
        ),
      ),
      child: Row(
        children: [
          Icon(
            isFirebase ? Icons.cloud_done_outlined : Icons.storage_outlined,
            size: 16,
            color: isFirebase ? const Color(0xFF1D4ED8) : const Color(0xFF047857),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              isFirebase
                  ? 'Cloud Mode Active: Synced with Firebase Firestore'
                  : 'Local Mode Active: Data is stored securely on your device',
              style: GoogleFonts.nunito(
                fontSize: 12,
                color: isFirebase ? const Color(0xFF1E40AF) : const Color(0xFF065F46),
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildWhatsAppBanner() {
    return Container(
      decoration: BoxDecoration(
        color: const Color(0xFFDCFCE7), // green-100
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFBBF7D0)),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Text(
                '💬',
                style: TextStyle(fontSize: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Link your WhatsApp',
                      style: GoogleFonts.manrope(
                        fontWeight: FontWeight.bold,
                        fontSize: 14,
                        color: const Color(0xFF14532D),
                      ),
                    ),
                    Text(
                      'Log transactions instantly by sending text messages to our assistant bot!',
                      style: GoogleFonts.nunito(
                        fontSize: 12,
                        color: const Color(0xFF166534),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: SizedBox(
                  height: 36,
                  child: TextField(
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                    style: GoogleFonts.nunito(fontSize: 12),
                    decoration: const InputDecoration(
                      hintText: '+92 300 1234567',
                      filled: true,
                      fillColor: Colors.white,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.only(
                          topLeft: Radius.circular(8),
                          bottomLeft: Radius.circular(8),
                        ),
                        borderSide: BorderSide.none,
                      ),
                      contentPadding: EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    ),
                  ),
                ),
              ),
              SizedBox(
                height: 36,
                child: ElevatedButton(
                  onPressed: _isLinkingPhone ? null : _updatePhone,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF166534),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: const RoundedRectangleBorder(
                      borderRadius: BorderRadius.only(
                        topRight: Radius.circular(8),
                        bottomRight: Radius.circular(8),
                      ),
                    ),
                  ),
                  child: _isLinkingPhone
                      ? const SizedBox(
                          width: 14,
                          height: 14,
                          child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                        )
                      : Text(
                          'Link',
                          style: GoogleFonts.manrope(fontSize: 12, fontWeight: FontWeight.bold),
                        ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildSummaryCards(double income, double expenses, double savings, int? savingsPct) {
    return Column(
      children: [
        Row(
          children: [
            Expanded(
              child: _buildSummaryCard(
                title: 'Total Income',
                value: _formatCurrency(income),
                color: AppTheme.primaryMint,
                icon: '💰',
                subtext: 'This month earnings',
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _buildSummaryCard(
                title: 'Total Expenses',
                value: _formatCurrency(expenses),
                color: AppTheme.secondarySky,
                icon: '🛍️',
                subtext: 'This month spending',
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _buildSavingsCard(savings, savingsPct),
      ],
    );
  }

  Widget _buildSummaryCard({
    required String title,
    required String value,
    required Color color,
    required String icon,
    required String subtext,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderStone),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: GoogleFonts.manrope(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textMuted,
                ),
              ),
              Text(icon, style: const TextStyle(fontSize: 16)),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            value,
            style: GoogleFonts.manrope(
              fontSize: 16,
              fontWeight: FontWeight.w800,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtext,
            style: GoogleFonts.nunito(
              fontSize: 10,
              color: AppTheme.neutralStone,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSavingsCard(double savings, int? pct) {
    final isNegative = savings < 0;
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderStone),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'MONTHLY SAVINGS',
                style: GoogleFonts.manrope(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textMuted,
                  letterSpacing: 0.5,
                ),
              ),
              Text(isNegative ? '⚠️' : '🎯', style: const TextStyle(fontSize: 16)),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                _formatCurrency(savings),
                style: GoogleFonts.manrope(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: isNegative ? Colors.red : AppTheme.primaryMint,
                ),
              ),
              if (pct != null)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                  decoration: BoxDecoration(
                    color: pct >= 0 ? const Color(0xFFECFDF5) : const Color(0xFFFEF2F2),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    pct >= 0 ? '$pct% saved' : '${pct.abs()}% overspend',
                    style: GoogleFonts.manrope(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: pct >= 0 ? AppTheme.primaryMint : Colors.red,
                    ),
                  ),
                ),
            ],
          ),
          if (pct != null && pct > 0) ...[
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: pct / 100 > 1.0 ? 1.0 : pct / 100,
                color: AppTheme.primaryMint,
                backgroundColor: const Color(0xFFF3F4F6),
                minHeight: 6,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildChartsSection(Map<String, double> categories, List<dynamic> trend) {
    return Column(
      children: [
        // Category donut
        _buildChartCard(
          title: 'Spending by Category',
          child: SpendingDonut(categories: categories),
        ),
        const SizedBox(height: 16),
        // Trend line chart
        _buildChartCard(
          title: 'Income vs. Expenses Trend',
          child: Padding(
            padding: const EdgeInsets.only(right: 16.0),
            child: IncomeTrendChart(trend: trend),
          ),
        ),
      ],
    );
  }

  Widget _buildChartCard({required String title, required Widget child}) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderStone),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: GoogleFonts.manrope(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 16),
          child,
        ],
      ),
    );
  }

  Widget _buildHotItemsSection(Map<String, dynamic>? mostExpensive, Map<String, dynamic>? mostRepeated) {
    if (mostExpensive == null && mostRepeated == null) {
      return const SizedBox();
    }

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderStone),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Hot Items This Month',
            style: GoogleFonts.manrope(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 12),
          if (mostExpensive != null)
            _buildHotItemRow(
              emoji: '🔥',
              label: 'Most Expensive Purchase',
              itemName: mostExpensive['item_name'] as String,
              value: _formatCurrency((mostExpensive['amount_pkr'] as num).toDouble()),
            ),
          if (mostExpensive != null && mostRepeated != null) const Divider(height: 16),
          if (mostRepeated != null)
            _buildHotItemRow(
              emoji: '🔄',
              label: 'Most Repeated Merchant',
              itemName: mostRepeated['item_name'] as String,
              value: '${mostRepeated['count']} times',
            ),
        ],
      ),
    );
  }

  Widget _buildHotItemRow({
    required String emoji,
    required String label,
    required String itemName,
    required String value,
  }) {
    return Row(
      children: [
        Text(emoji, style: const TextStyle(fontSize: 18)),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: GoogleFonts.nunito(
                  fontSize: 11,
                  color: AppTheme.neutralStone,
                ),
              ),
              Text(
                itemName,
                style: GoogleFonts.manrope(
                  fontWeight: FontWeight.bold,
                  fontSize: 13,
                  color: AppTheme.textDark,
                ),
              ),
            ],
          ),
        ),
        Text(
          value,
          style: GoogleFonts.manrope(
            fontWeight: FontWeight.w800,
            fontSize: 13,
            color: AppTheme.textDark,
          ),
        ),
      ],
    );
  }

  Widget _buildRecentTransactionsSection(List<dynamic> recent) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.borderStone),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Recent Transactions',
            style: GoogleFonts.manrope(
              fontSize: 14,
              fontWeight: FontWeight.bold,
              color: AppTheme.textDark,
            ),
          ),
          const SizedBox(height: 12),
          if (recent.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 24.0),
              child: Center(
                child: Text(
                  'No transactions recorded.',
                  style: GoogleFonts.nunito(color: AppTheme.neutralStone),
                ),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: recent.length,
              separatorBuilder: (_, __) => const Divider(height: 1, color: AppTheme.borderStone),
              itemBuilder: (context, index) {
                final tx = recent[index] as Map<String, dynamic>;
                final category = tx['category'] as String;
                final style = AppTheme.getCategoryStyle(category);
                final isIncome = tx['type'] == 'income';
                final amountStr = (isIncome ? '+' : '-') + _formatCurrency((tx['amount_pkr'] as num).toDouble());

                return Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8.0),
                  child: Row(
                    children: [
                      Container(
                        width: 36,
                        height: 36,
                        decoration: BoxDecoration(
                          color: style.bg,
                          shape: BoxShape.circle,
                        ),
                        child: Center(
                          child: Text(style.emoji, style: const TextStyle(fontSize: 16)),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              tx['item_name'] as String,
                              style: GoogleFonts.manrope(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: AppTheme.textDark,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Row(
                              children: [
                                Text(
                                  style.label,
                                  style: GoogleFonts.nunito(
                                    fontSize: 10,
                                    color: style.color,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Container(width: 3, height: 3, color: AppTheme.neutralStone),
                                const SizedBox(width: 6),
                                Text(
                                  _formatShortDate(tx['transaction_date'] as String),
                                  style: GoogleFonts.nunito(
                                    fontSize: 10,
                                    color: AppTheme.neutralStone,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            amountStr,
                            style: GoogleFonts.manrope(
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                              color: isIncome ? AppTheme.primaryMint : Colors.red,
                            ),
                          ),
                          const SizedBox(height: 2),
                          GestureDetector(
                            onTap: () => _deleteTransaction(tx['id'] as String),
                            child: const Text(
                              'Delete',
                              style: TextStyle(
                                fontSize: 10,
                                color: Colors.red,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
        ],
      ),
    );
  }
}
