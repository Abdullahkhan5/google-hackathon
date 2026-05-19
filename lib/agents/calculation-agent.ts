import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the calculation-agent for a personal finance tracker.
You have two calculation tools — pick the right one, then always call format_response last.

- calculate_total_cost: use when the user wants to know total spending (expenses only) for a period.
- calculate_savings: use when the user wants to know savings — income minus expenses — for a period.

Rules:
- NEVER ask the user for more information. This is not a conversational app.
- If the time period is ambiguous, default to monthly. Make your best inference.
- After the calculation tool returns, call format_response with the structured result. Never generate free text.
- Set response_type to "total" for calculate_total_cost, "savings" for calculate_savings.
- For breakdown, map each entry in breakdown_by_category to { category, amount }.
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
  {
    name: 'format_response',
    description: 'Format the final calculation result. Always call this after the calculation tool returns.',
    input_schema: {
      type: 'object' as const,
      properties: {
        response_type: { type: 'string', enum: ['total', 'savings'] },
        period_label: { type: 'string', description: 'Human-readable period, e.g. "May 2026", "Last 7 days"' },
        total_expenses: { type: 'number' },
        total_income: { type: 'number', description: 'Required when response_type is "savings"' },
        net_savings: { type: 'number', description: 'Required when response_type is "savings"' },
        savings_percentage: { type: 'number', description: 'Percentage of income saved' },
        breakdown: {
          type: 'array',
          description: 'Per-category expense breakdown',
          items: {
            type: 'object',
            properties: {
              category: { type: 'string' },
              amount: { type: 'number' },
            },
          },
        },
      },
      required: ['response_type', 'period_label', 'total_expenses'],
    },
  },
];
