import pool from '../db';
import { db as firestoreDb } from '../firebase-admin';

function isUuid(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

interface PeriodInput {
  period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  date_from?: string;
  date_to?: string;
}

interface TotalCostInput extends PeriodInput {
  category?: string;
}

function getDateRange(period: PeriodInput['period'], date_from?: string, date_to?: string) {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  switch (period) {
    case 'daily':
      return { from: `${today}T00:00:00`, to: `${today}T23:59:59`, label: `Today (${today})` };
    case 'weekly': {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      const start = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
      return { from: `${start}T00:00:00`, to: `${today}T23:59:59`, label: `Last 7 days` };
    }
    case 'monthly': {
      const start = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
      return { from: `${start}T00:00:00`, to: `${today}T23:59:59`, label: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}` };
    }
    case 'yearly':
      return { from: `${now.getFullYear()}-01-01T00:00:00`, to: `${today}T23:59:59`, label: `Year ${now.getFullYear()}` };
    case 'custom':
      return { from: date_from!, to: date_to ?? `${today}T23:59:59`, label: `${date_from} → ${date_to ?? today}` };
  }
}

function formatPKR(amount: number) {
  return `PKR ${amount.toLocaleString('en-PK', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export async function calculateTotalCost(userId: string, input: TotalCostInput) {
  if (!isUuid(userId)) {
    const { from, to, label } = getDateRange(input.period, input.date_from, input.date_to);
    let query = firestoreDb.collection('transactions')
      .where('user_id', '==', userId)
      .where('type', '==', 'expense');
    
    const snapshot = await query.get();
    let txs = snapshot.docs.map(doc => doc.data());

    // Filter in JS
    const fromTime = new Date(from).getTime();
    const toTime = new Date(to).getTime();
    txs = txs.filter(t => {
      const tTime = new Date(t.transaction_date).getTime();
      return tTime >= fromTime && tTime <= toTime;
    });

    if (input.category) {
      txs = txs.filter(t => t.category === input.category);
    }

    const breakdown: Record<string, number> = {};
    for (const t of txs) {
      breakdown[t.category] = (breakdown[t.category] ?? 0) + Number(t.amount_pkr);
    }

    const total = txs.reduce((sum, r) => sum + Number(r.amount_pkr), 0);

    return {
      period_label: label,
      total,
      total_formatted: formatPKR(total),
      breakdown_by_category: breakdown,
      transaction_count: txs.length,
    };
  }

  const { from, to, label } = getDateRange(input.period, input.date_from, input.date_to);

  const conditions = [`user_id = $1`, `type = 'expense'`, `transaction_date >= $2`, `transaction_date <= $3`];
  const params: unknown[] = [userId, from, to];
  let idx = 4;

  if (input.category) { conditions.push(`category = $${idx++}`); params.push(input.category); }

  const where = `WHERE ${conditions.join(' AND ')}`;

  const { rows: breakdown } = await pool.query(
    `SELECT category, SUM(amount_pkr) as total FROM transactions ${where} GROUP BY category`,
    params,
  ) as { rows: { category: string; total: number }[] };

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*) as n FROM transactions ${where}`,
    params,
  );

  const total = breakdown.reduce((sum, r) => sum + r.total, 0);

  return {
    period_label: label,
    total,
    total_formatted: formatPKR(total),
    breakdown_by_category: Object.fromEntries(breakdown.map(r => [r.category, r.total])),
    transaction_count: parseInt(countRows[0].n, 10),
  };
}

export async function calculateSavings(userId: string, input: PeriodInput) {
  if (!isUuid(userId)) {
    const { from, to, label } = getDateRange(input.period, input.date_from, input.date_to);
    let query = firestoreDb.collection('transactions')
      .where('user_id', '==', userId);
    
    const snapshot = await query.get();
    let txs = snapshot.docs.map(doc => doc.data());

    // Filter in JS
    const fromTime = new Date(from).getTime();
    const toTime = new Date(to).getTime();
    txs = txs.filter(t => {
      const tTime = new Date(t.transaction_date).getTime();
      return tTime >= fromTime && tTime <= toTime;
    });

    const incomeTxs = txs.filter(t => t.type === 'income');
    const expenseTxs = txs.filter(t => t.type === 'expense');

    const totalIncome = incomeTxs.reduce((sum, r) => sum + Number(r.amount_pkr), 0);
    const totalExpense = expenseTxs.reduce((sum, r) => sum + Number(r.amount_pkr), 0);
    const savings = totalIncome - totalExpense;
    const savingsPct = totalIncome > 0 ? Math.round((savings / totalIncome) * 100 * 10) / 10 : null;

    const breakdown: Record<string, number> = {};
    for (const t of expenseTxs) {
      breakdown[t.category] = (breakdown[t.category] ?? 0) + Number(t.amount_pkr);
    }

    return {
      period_label: label,
      total_income: totalIncome,
      total_income_formatted: formatPKR(totalIncome),
      total_expense: totalExpense,
      total_expense_formatted: formatPKR(totalExpense),
      savings,
      savings_formatted: formatPKR(savings),
      savings_percentage: savingsPct,
      breakdown_by_category: breakdown,
    };
  }

  const { from, to, label } = getDateRange(input.period, input.date_from, input.date_to);
  const params = [userId, from, to];

  const { rows: incomeRows } = await pool.query(
    `SELECT COALESCE(SUM(amount_pkr), 0) as total FROM transactions WHERE user_id = $1 AND type = 'income' AND transaction_date >= $2 AND transaction_date <= $3`,
    params,
  );
  const { rows: expenseRows } = await pool.query(
    `SELECT COALESCE(SUM(amount_pkr), 0) as total FROM transactions WHERE user_id = $1 AND type = 'expense' AND transaction_date >= $2 AND transaction_date <= $3`,
    params,
  );
  const { rows: breakdown } = await pool.query(
    `SELECT category, SUM(amount_pkr) as total FROM transactions WHERE user_id = $1 AND type = 'expense' AND transaction_date >= $2 AND transaction_date <= $3 GROUP BY category`,
    params,
  ) as { rows: { category: string; total: number }[] };

  const totalIncome  = parseFloat(incomeRows[0].total);
  const totalExpense = parseFloat(expenseRows[0].total);
  const savings      = totalIncome - totalExpense;
  const savingsPct   = totalIncome > 0 ? Math.round((savings / totalIncome) * 100 * 10) / 10 : null;

  return {
    period_label: label,
    total_income: totalIncome,
    total_income_formatted: formatPKR(totalIncome),
    total_expense: totalExpense,
    total_expense_formatted: formatPKR(totalExpense),
    savings,
    savings_formatted: formatPKR(savings),
    savings_percentage: savingsPct,
    breakdown_by_category: Object.fromEntries(breakdown.map(r => [r.category, r.total])),
  };
}
