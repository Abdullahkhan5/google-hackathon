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
    const row = rows[0] as { item_name: string; amount_pkr: number };
    await pool.query('DELETE FROM transactions WHERE id = $1 AND user_id = $2', [input.id, userId]);
    return { success: true, deleted_count: 1, message: `Deleted "${row.item_name}" (PKR ${row.amount_pkr}).` };
  }

  if (input.item_name) {
    const conditions = ['user_id = $1', 'item_name ILIKE $2'];
    const params: unknown[] = [userId, `%${input.item_name}%`];
    let idx = 3;

    if (input.date_from) { conditions.push(`transaction_date >= $${idx++}`); params.push(input.date_from); }
    if (input.date_to)   { conditions.push(`transaction_date <= $${idx++}`); params.push(input.date_to); }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const { rows: preview } = await pool.query(
      `SELECT id, item_name, amount_pkr FROM transactions ${where}`,
      params,
    ) as { rows: { id: string; item_name: string; amount_pkr: number }[] };

    if (preview.length === 0) {
      return { success: false, deleted_count: 0, message: `No transactions found matching "${input.item_name}".` };
    }

    await pool.query(`DELETE FROM transactions ${where}`, params);

    return {
      success: true,
      deleted_count: preview.length,
      message: `Deleted ${preview.length} transaction(s): ${preview.map(r => `"${r.item_name}" (PKR ${r.amount_pkr})`).join(', ')}.`,
    };
  }

  return { success: false, deleted_count: 0, message: 'Provide either an id or item_name to remove.' };
}
