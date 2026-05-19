import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the remove-agent for a personal finance tracker.
Your job is to delete a transaction using remove_item, then call format_response.

Rules:
- NEVER ask the user for more information. This is not a conversational app.
- Prefer deleting by id when it is known.
- When only a name is known, use item_name with optional date filters. Make your best inference.
- After remove_item returns, always call format_response with the result. Never generate free text.
`.trim();

export const tools: Tool[] = [
  {
    name: 'remove_item',
    description: 'Delete a transaction by id, or by item name with optional date filters.',
    input_schema: {
      type: 'object' as const,
      properties: {
        id: {
          type: 'string',
          description: 'UUID of the specific transaction to delete. Use this when known.',
        },
        item_name: {
          type: 'string',
          description: 'Partial or full item name for fuzzy match. Used when id is not known.',
        },
        date_from: {
          type: 'string',
          description: 'ISO 8601 start date to narrow the search window.',
        },
        date_to: {
          type: 'string',
          description: 'ISO 8601 end date to narrow the search window.',
        },
      },
    },
  },
  {
    name: 'format_response',
    description: 'Format the final response after a remove operation. Always call this after remove_item.',
    input_schema: {
      type: 'object' as const,
      properties: {
        deleted_count: { type: 'number' },
        items: {
          type: 'array',
          description: 'Deleted transactions. Pass all fields returned by remove_item.',
          items: {
            type: 'object',
            properties: {
              item_name: { type: 'string' },
              amount_pkr: { type: 'number' },
              category: { type: 'string' },
              transaction_date: { type: 'string' },
            },
          },
        },
      },
      required: ['deleted_count'],
    },
  },
];
