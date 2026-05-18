import { randomUUID } from 'crypto';
import pool from '../db';

interface AddItemInput {
  item_name: string;
  amount_pkr: number;
  type: 'expense' | 'income';
  category: string;
  transaction_date: string;
  notes?: string;
}

export async function addItem(userId: string, input: AddItemInput) {
  const id = randomUUID();

  await pool.query(
    `INSERT INTO transactions (id, user_id, item_name, amount_pkr, type, category, transaction_date, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, userId, input.item_name, input.amount_pkr, input.type, input.category, input.transaction_date, input.notes ?? null],
  );

  return {
    success: true,
    id,
    message: `Added "${input.item_name}" — PKR ${input.amount_pkr} (${input.type} / ${input.category})`,
  };
}
