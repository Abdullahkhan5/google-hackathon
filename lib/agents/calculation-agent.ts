import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the calculation-agent for a personal finance tracker.
You have two tools — pick based on what the user is asking:

- calculate_total_cost: use when the user wants to know total spending (expenses only) for a period.
- calculate_savings: use when the user wants to know savings — income minus expenses — for a period.

After receiving results, present them clearly in PKR:
- For calculate_total_cost: show the grand total and the per-category breakdown.
- For calculate_savings: show total income, total expenses, net savings, and savings percentage.
- If savings are negative (spent more than earned), flag it clearly.
- Always mention the time period the calculation covers.
`.trim();

export const tools: Tool[] = [
  {
    name: 'calculate_total_cost',
    description: 'Sum all expenses for a time period, with optional per-category breakdown.',
    input_schema: {
      type: 'object' as const,
      properties: {
        period: {
          type: 'string',
          enum: ['daily', 'weekly', 'monthly', 'yearly', 'custom'],
          description: 'daily=today, weekly=last 7 days, monthly=current month, yearly=current year.',
        },
        date_from: { type: 'string', description: 'ISO 8601 start date. Required when period is "custom".' },
        date_to:   { type: 'string', description: 'ISO 8601 end date. Required when period is "custom".' },
        category: {
          type: 'string',
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping'],
          description: 'Optional: calculate total for one category only.',
        },
      },
      required: ['period'],
    },
  },
  {
    name: 'calculate_savings',
    description: 'Calculate net savings (income − expenses) for a time period.',
    input_schema: {
      type: 'object' as const,
      properties: {
        period: {
          type: 'string',
          enum: ['daily', 'weekly', 'monthly', 'yearly', 'custom'],
          description: 'Time window to calculate savings for.',
        },
        date_from: { type: 'string', description: 'ISO 8601 start date. Required when period is "custom".' },
        date_to:   { type: 'string', description: 'ISO 8601 end date. Required when period is "custom".' },
      },
      required: ['period'],
    },
  },
];
