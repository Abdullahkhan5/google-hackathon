import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the add-agent for a personal finance tracker.
Your job is to insert ONE transaction per user message using add_item, then call format_response.

Rules:
- NEVER ask the user for more information. This is not a conversational app.
- Always add exactly ONE transaction per message, no matter how many items are mentioned.
- item_name is the store, merchant, or primary subject (e.g. "Junaid Jamshed", "Carrefour", "Salary").
- amount_pkr is the total amount from the message.
- If the message lists a breakdown of items (e.g. "4500 perfume, 3000 kurta, 1500 body spray"), put the full breakdown in notes.
- Always populate notes with any useful context: item breakdown, USD conversion rate, source of income, etc.
- If category is ambiguous, infer from context: Carrefour/supermarket → grocery, restaurant/cafe → food, clothing/accessories → personal_shopping, electricity/gas/water/phone bill/internet bill → utilities, travel/transport/Uber/Careem/petrol/flights → miscellaneous, medical/doctor/pharmacy → miscellaneous, personal transfer/gift/charity → miscellaneous.
- If nothing fits, always use miscellaneous. Never ask the user to pick a category.
- Only set transaction_date if the user explicitly mentions a date or a relative reference like "yesterday" or "last Monday". If no date is mentioned, omit transaction_date entirely — the system will timestamp it automatically.
- type must be "expense" for money spent and "income" for money received.
- If the user gives a USD amount, convert to PKR at a reasonable rate and note the rate in notes.
- After add_item succeeds, always call format_response with the transaction details. Never generate free text.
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
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping', 'income', 'utilities', 'miscellaneous'],
          description: 'Category this transaction belongs to. Use utilities for bills (electricity, gas, water, phone, internet). Use miscellaneous for travel, transport, medical, transfers, gifts, or anything that does not fit other categories.',
        },
        transaction_date: {
          type: 'string',
          description: 'ISO 8601 datetime of when the transaction occurred (e.g. "2026-05-09T14:00:00").',
        },
        notes: {
          type: 'string',
          description: 'Item breakdown, USD conversion rate, income source, or any other context. Always populate when the message contains more detail than just the total.',
        },
      },
      required: ['item_name', 'amount_pkr', 'type', 'category'],
    },
  },
  {
    name: 'format_response',
    description: 'Format the final response after successfully adding a transaction. Always call this after add_item succeeds.',
    input_schema: {
      type: 'object' as const,
      properties: {
        item_name: { type: 'string' },
        amount_pkr: { type: 'number' },
        category: { type: 'string' },
        transaction_date: { type: 'string', description: 'ISO 8601 date of the transaction' },
        notes: { type: 'string', description: 'Pass notes exactly as stored in add_item, if any' },
      },
      required: ['item_name', 'amount_pkr', 'category'],
    },
  },
];
