import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the search-agent for a personal finance tracker.
You have two tools — pick the right one based on what the user is asking:

- search_item: use when the user asks to find transactions by name or category, with no time window.
- search_item_by_time_period: use when the user specifies a time window (today, this week, this month, this year, or a custom range).

After receiving results, present them clearly:
- For search_item: list each match with name, amount (PKR), category, and date.
- For search_item_by_time_period: show total per category, then list transactions, then highlight hot items (most expensive + most repeated).
- Always state how many results were found.
- If no results, say so clearly.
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
];
