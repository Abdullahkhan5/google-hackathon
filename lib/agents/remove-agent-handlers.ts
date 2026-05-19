import pool from '../db';

interface RemoveItemInput {
  id?: string;
  item_name?: string;
  date_from?: string;
  date_to?: string;
}

export async function removeItem(userId: string, input: RemoveItemInput) {
  if (input.id) {
    const { rows } = await pool.query(
      'SELECT * FROM transactions WHERE id = $1 AND user_id = $2',
      [input.id, userId],
    );
    if (rows.length === 0) {
      return { success: false, deleted_count: 0, message: 'No transaction found with that id.' };
    }
    const row = rows[0] as { item_name: string; amount_pkr: number; category: string; transaction_date: string };
    await pool.query('DELETE FROM transactions WHERE id = $1 AND user_id = $2', [input.id, userId]);
    return { success: true, deleted_count: 1, deleted_items: [{ item_name: row.item_name, amount_pkr: row.amount_pkr, category: row.category, transaction_date: row.transaction_date }] };
  }

  if (input.item_name) {
    const conditions = ['user_id = $1', 'item_name ILIKE $2'];
    const params: unknown[] = [userId, `%${input.item_name}%`];
    let idx = 3;

    if (input.date_from) { conditions.push(`transaction_date >= $${idx++}`); params.push(input.date_from); }
    if (input.date_to)   { conditions.push(`transaction_date <= $${idx++}`); params.push(input.date_to); }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const { rows: preview } = await pool.query(
      `SELECT id, item_name, amount_pkr, category, transaction_date FROM transactions ${where}`,
      params,
    ) as { rows: { id: string; item_name: string; amount_pkr: number; category: string; transaction_date: string }[] };

    if (preview.length === 0) {
      return { success: false, deleted_count: 0, deleted_items: [] };
    }

    await pool.query(`DELETE FROM transactions ${where}`, params);

    return {
      success: true,
      deleted_count: preview.length,
      deleted_items: preview.map(r => ({ item_name: r.item_name, amount_pkr: r.amount_pkr, category: r.category, transaction_date: r.transaction_date })),
    };
  }

  return { success: false, deleted_count: 0, message: 'Provide either an id or item_name to remove.' };
}
