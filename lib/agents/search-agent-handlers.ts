import pool from '../db';

interface SearchItemInput {
  item_name?: string;
  category?: string;
  type?: string;
  limit?: number;
}

interface SearchByTimeInput {
  period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
  date_from?: string;
  date_to?: string;
  category?: string;
  type?: string;
}

interface Transaction {
  id: string;
  item_name: string;
  amount_pkr: number;
  type: string;
  category: string;
  transaction_date: string;
  created_at: string;
  notes: string | null;
}

function getDateRange(period: SearchByTimeInput['period'], date_from?: string, date_to?: string) {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  switch (period) {
    case 'daily':
      return { from: `${today}T00:00:00`, to: `${today}T23:59:59`, label: `Today (${today})` };
    case 'weekly': {
      const weekAgo = new Date(now);
      weekAgo.setDate(weekAgo.getDate() - 6);
      const weekStart = `${weekAgo.getFullYear()}-${pad(weekAgo.getMonth() + 1)}-${pad(weekAgo.getDate())}`;
      return { from: `${weekStart}T00:00:00`, to: `${today}T23:59:59`, label: `Last 7 days (${weekStart} → ${today})` };
    }
    case 'monthly': {
      const monthStart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
      return { from: `${monthStart}T00:00:00`, to: `${today}T23:59:59`, label: `${now.toLocaleString('default', { month: 'long' })} ${now.getFullYear()}` };
    }
    case 'yearly':
      return { from: `${now.getFullYear()}-01-01T00:00:00`, to: `${today}T23:59:59`, label: `Year ${now.getFullYear()}` };
    case 'custom':
      return { from: date_from!, to: date_to ?? `${today}T23:59:59`, label: `${date_from} → ${date_to ?? today}` };
  }
}

export async function searchItem(userId: string, input: SearchItemInput) {
  const conditions = ['user_id = $1'];
  const params: unknown[] = [userId];
  let idx = 2;

  if (input.item_name) {
    conditions.push(`(item_name ILIKE $${idx} OR notes ILIKE $${idx})`);
    params.push(`%${input.item_name}%`);
    idx++;
  }
  if (input.category)  { conditions.push(`category = $${idx++}`);      params.push(input.category); }
  if (input.type)      { conditions.push(`type = $${idx++}`);           params.push(input.type); }

  params.push(input.limit ?? 20);
  const { rows } = await pool.query(
    `SELECT * FROM transactions WHERE ${conditions.join(' AND ')} ORDER BY transaction_date DESC LIMIT $${idx}`,
    params,
  );

  return { results: rows as Transaction[], total_found: rows.length };
}

export async function searchItemByTimePeriod(userId: string, input: SearchByTimeInput) {
  const { from, to, label } = getDateRange(input.period, input.date_from, input.date_to);

  const conditions = ['user_id = $1', 'transaction_date >= $2', 'transaction_date <= $3'];
  const params: unknown[] = [userId, from, to];
  let idx = 4;

  if (input.category) { conditions.push(`category = $${idx++}`); params.push(input.category); }
  if (input.type)     { conditions.push(`type = $${idx++}`);     params.push(input.type); }

  const { rows: transactions } = await pool.query(
    `SELECT * FROM transactions WHERE ${conditions.join(' AND ')} ORDER BY transaction_date ASC`,
    params,
  ) as { rows: Transaction[] };

  const breakdown: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type === 'expense') breakdown[t.category] = (breakdown[t.category] ?? 0) + t.amount_pkr;
  }

  const mostExpensive = transactions.filter(t => t.type === 'expense').sort((a, b) => b.amount_pkr - a.amount_pkr)[0] ?? null;

  const nameCounts: Record<string, number> = {};
  for (const t of transactions) nameCounts[t.item_name] = (nameCounts[t.item_name] ?? 0) + 1;
  const top = Object.entries(nameCounts).sort((a, b) => b[1] - a[1])[0];
  const mostRepeated = top ? { item_name: top[0], count: top[1] } : null;

  return {
    period_label: label,
    date_from: from,
    date_to: to,
    transactions,
    breakdown_by_category: breakdown,
    hot_items: { most_expensive: mostExpensive, most_repeated: mostRepeated },
  };
}
