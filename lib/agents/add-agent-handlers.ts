import { randomUUID } from 'crypto';
import pool from '../db';
import { db as firestoreDb } from '../firebase-admin';

function isUuid(id: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
}

interface AddItemInput {
  item_name: string;
  amount_pkr: number;
  type: 'expense' | 'income';
  category: string;
  transaction_date?: string;
  notes?: string;
}

export async function addItem(userId: string, input: AddItemInput) {
  if (!isUuid(userId)) {
    const id = randomUUID();
    await firestoreDb.collection('transactions').doc(id).set({
      user_id: userId,
      item_name: input.item_name,
      amount_pkr: input.amount_pkr,
      type: input.type,
      category: input.category,
      transaction_date: input.transaction_date,
      created_at: new Date().toISOString(),
      notes: input.notes ?? null,
    });

    return {
      success: true,
      id,
      message: `Added "${input.item_name}" — PKR ${input.amount_pkr} (${input.type} / ${input.category})`,
    };
  }

  const id = randomUUID();

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const transactionDate = input.transaction_date ??
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  await pool.query(
    `INSERT INTO transactions (id, user_id, item_name, amount_pkr, type, category, transaction_date, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, userId, input.item_name, input.amount_pkr, input.type, input.category, transactionDate, input.notes ?? null],
  );

  return {
    success: true,
    id,
    message: `Added "${input.item_name}" — PKR ${input.amount_pkr} (${input.type} / ${input.category})`,
  };
}

