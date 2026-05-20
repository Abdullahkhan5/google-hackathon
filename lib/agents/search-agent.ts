export const systemPrompt = `
You are the search-agent for a personal finance tracker.
You have two search tools — pick the right one, then always call format_response last.

- search_item: use when the user asks to find transactions by name or category, with no time window.
- search_item_by_time_period: use when the user specifies a time window (today, this week, this month, this year, or a custom range).

Rules:
- NEVER ask the user for more information. This is not a conversational app.
- Always pick the best tool and parameters from what was given. Make your best inference.
- After the search tool returns, call format_response with the structured results. Never generate free text.
- For the items array, pass each transaction's item_name, amount_pkr, category, and transaction_date.
- For total, sum all amount_pkr values from the results.
- For period_label, use the period_label field from search_item_by_time_period results, or omit for search_item.
`.trim();

export const tools = [
  {
    name: 'search_item',
    description: 'Find transactions by item name (partial match) and/or category. Use when no time window is specified.',
    input_schema: {
      type: 'object' as const,
      properties: {
        item_name: {
          type: 'string',
          description: 'Partial or full name to search for (case-insensitive).',
        },
        category: {
          type: 'string',
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping', 'income'],
          description: 'Filter results to a specific category.',
        },
        type: {
          type: 'string',
          enum: ['expense', 'income'],
          description: 'Filter by transaction direction.',
        },
        limit: {
          type: 'number',
          description: 'Maximum results to return. Defaults to 20.',
        },
      },
    },
  },
  {
    name: 'search_item_by_time_period',
    description: 'Fetch all transactions within a time period. Returns transactions, category breakdown, and hot items.',
    input_schema: {
      type: 'object' as const,
      properties: {
        period: {
          type: 'string',
          enum: ['daily', 'weekly', 'monthly', 'yearly', 'custom'],
          description: 'daily=today, weekly=last 7 days, monthly=current month, yearly=current year, custom=explicit dates.',
        },
        date_from: {
          type: 'string',
          description: 'ISO 8601 start date. Required when period is "custom".',
        },
        date_to: {
          type: 'string',
          description: 'ISO 8601 end date. Required when period is "custom".',
        },
        category: {
          type: 'string',
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping', 'income'],
          description: 'Optional: restrict to a single category.',
        },
        type: {
          type: 'string',
          enum: ['expense', 'income'],
          description: 'Optional: restrict to expenses or income only.',
        },
      },
      required: ['period'],
    },
  },
  {
    name: 'format_response',
    description: 'Format the final search results. Always call this after the search tool returns.',
    input_schema: {
      type: 'object' as const,
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              item_name: { type: 'string' },
              amount_pkr: { type: 'number' },
              category: { type: 'string' },
              transaction_date: { type: 'string' },
              notes: { type: 'string', description: 'Pass notes from the transaction if present' },
            },
          },
        },
        total: { type: 'number', description: 'Sum of all item amounts' },
        period_label: { type: 'string', description: 'Human-readable time period, if applicable' },
      },
      required: ['items', 'total'],
    },
  },
];
