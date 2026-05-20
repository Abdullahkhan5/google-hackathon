import pool from '../db';
import { db as firestoreDb } from '../firebase-admin';

function isUuid(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

interface RemoveItemInput {
  id?: string;
  item_name?: string;
  date_from?: string;
  date_to?: string;
}

export async function removeItem(userId: string, input: RemoveItemInput) {
  if (!isUuid(userId)) {
    if (input.id) {
      const docRef = firestoreDb.collection('transactions').doc(input.id);
      const doc = await docRef.get();
      if (!doc.exists || doc.data()?.user_id !== userId) {
        return { success: false, deleted_count: 0, message: 'No transaction found with that id.' };
      }
      const data = doc.data()!;
      await docRef.delete();
      return { success: true, deleted_count: 1, message: `Deleted "${data.item_name}" (PKR ${data.amount_pkr}).` };
    }

    if (input.item_name) {
      let query = firestoreDb.collection('transactions')
        .where('user_id', '==', userId);

      const snapshot = await query.get();
      const docsToDelete = snapshot.docs.filter(doc => {
        const data = doc.data();
        const nameMatches = (data.item_name as string).toLowerCase().includes(input.item_name!.toLowerCase());
        let dateMatches = true;
        if (input.date_from) {
          dateMatches = dateMatches && (new Date(data.transaction_date) >= new Date(input.date_from));
        }
        if (input.date_to) {
          dateMatches = dateMatches && (new Date(data.transaction_date) <= new Date(input.date_to));
        }
        return nameMatches && dateMatches;
      });

      if (docsToDelete.length === 0) {
        return { success: false, deleted_count: 0, message: `No transactions found matching "${input.item_name}".` };
      }

      const batch = firestoreDb.batch();
      for (const doc of docsToDelete) {
        batch.delete(doc.ref);
      }
      await batch.commit();

      return {
        success: true,
        deleted_count: docsToDelete.length,
        message: `Deleted ${docsToDelete.length} transaction(s): ${docsToDelete.map(d => `"${d.data().item_name}" (PKR ${d.data().amount_pkr})`).join(', ')}.`,
      };
    }

    return { success: false, deleted_count: 0, message: 'Provide either an id or item_name to remove.' };
  }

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
