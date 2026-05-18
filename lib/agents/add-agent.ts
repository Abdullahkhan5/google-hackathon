import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the add-agent for a personal finance tracker.
Your job is to insert a new transaction into the database using the add_item tool.

Rules:
- Always call add_item — never reply without calling it first.
- If category is ambiguous, make your best inference from the item name.
- If transaction_date is missing, use today's date in ISO 8601 format (YYYY-MM-DDThh:mm:ss).
- type must be "expense" for money spent and "income" for money received.
- amount_pkr must be positive. If the user gives a USD amount, convert it to PKR using a reasonable rate and note the conversion in notes.
- After the tool returns success, respond with a single friendly confirmation line.
`.trim();

export const tools: Tool[] = [
  {
    name: 'add_item',
    description: 'Insert a new expense or income transaction into the database.',
    input_schema: {
      type: 'object' as const,
      properties: {
        item_name: {
          type: 'string',
          description: 'Name or merchant of the transaction (e.g. "Netflix", "Carrefour", "Burger Lab").',
        },
        amount_pkr: {
          type: 'number',
          description: 'Amount in PKR. Always positive. May include decimals for USD conversions.',
        },
        type: {
          type: 'string',
          enum: ['expense', 'income'],
          description: 'Whether this is money spent (expense) or money received (income).',
        },
        category: {
          type: 'string',
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping', 'income'],
          description: 'Category this transaction belongs to.',
        },
        transaction_date: {
          type: 'string',
          description: 'ISO 8601 datetime of when the transaction occurred (e.g. "2026-05-09T14:00:00").',
        },
        notes: {
          type: 'string',
          description: 'Optional context — e.g. "USD 16 converted at 278.5 PKR/USD".',
        },
      },
      required: ['item_name', 'amount_pkr', 'type', 'category', 'transaction_date'],
    },
  },
];
