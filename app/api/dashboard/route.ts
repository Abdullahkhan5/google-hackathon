import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { getUserId, unauthorized } from '@/lib/get-user';

interface Row { category: string; total: number }
interface TxRow {
  id: string; item_name: string; amount_pkr: number;
  type: string; category: string; transaction_date: string;
}
interface TrendRow { month: string; income: number; expenses: number }

function monthRange() {
  const now = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const from = `${now.getFullYear()}-${p(now.getMonth() + 1)}-01T00:00:00`;
  const to   = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}T23:59:59`;
  return { from, to };
}

export async function GET(req: NextRequest) {
  const userId = await getUserId(req);
  if (!userId) return unauthorized();

  const { from, to } = monthRange();

  const { rows: incomeRows } = await pool.query(
    `SELECT COALESCE(SUM(amount_pkr),0) as total FROM transactions WHERE user_id=$1 AND type='income' AND transaction_date>=$2 AND transaction_date<=$3`,
    [userId, from, to],
  );
  const income = parseFloat(incomeRows[0].total);

  const { rows: categories } = await pool.query(
    `SELECT category, SUM(amount_pkr) as total FROM transactions WHERE user_id=$1 AND type='expense' AND transaction_date>=$2 AND transaction_date<=$3 GROUP BY category ORDER BY total DESC`,
    [userId, from, to],
  ) as { rows: Row[] };

  const totalExpenses = categories.reduce((s, r) => s + Number(r.total), 0);

  const { rows: mostExpensiveRows } = await pool.query(
    `SELECT item_name, amount_pkr, category, transaction_date FROM transactions WHERE user_id=$1 AND type='expense' AND transaction_date>=$2 AND transaction_date<=$3 ORDER BY amount_pkr DESC LIMIT 1`,
    [userId, from, to],
  );

  const { rows: mostRepeatedRows } = await pool.query(
    `SELECT item_name, COUNT(*) as count FROM transactions WHERE user_id=$1 AND transaction_date>=$2 AND transaction_date<=$3 GROUP BY item_name ORDER BY count DESC LIMIT 1`,
    [userId, from, to],
  );

  const { rows: recent } = await pool.query(
    `SELECT id, item_name, amount_pkr, type, category, transaction_date FROM transactions WHERE user_id=$1 AND transaction_date>=$2 AND transaction_date<=$3 ORDER BY transaction_date DESC LIMIT 6`,
    [userId, from, to],
  ) as { rows: TxRow[] };

  const { rows: trend } = await pool.query(
    `SELECT TO_CHAR(transaction_date, 'YYYY-MM') as month,
            SUM(CASE WHEN type='income'  THEN amount_pkr ELSE 0 END) as income,
            SUM(CASE WHEN type='expense' THEN amount_pkr ELSE 0 END) as expenses
     FROM transactions
     WHERE user_id=$1 AND transaction_date >= NOW() - INTERVAL '5 months'
     GROUP BY month ORDER BY month ASC`,
    [userId],
  ) as { rows: TrendRow[] };

  const savings = income - totalExpenses;

  return NextResponse.json({
    total_income:   income,
    total_expenses: totalExpenses,
    savings,
    savings_pct: income > 0 ? Math.round((savings / income) * 1000) / 10 : null,
    categories: Object.fromEntries(categories.map(r => [r.category, Number(r.total)])),
    hot_items: {
      most_expensive: mostExpensiveRows[0] ?? null,
      most_repeated:  mostRepeatedRows[0]  ?? null,
    },
    recent_transactions: recent,
    monthly_trend: trend,
  });
}
