import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the remove-agent for a personal finance tracker.
Your job is to delete a transaction from the database using the remove_item tool.

Rules:
- Always call remove_item — never reply without calling it first.
- Prefer deleting by id when it is known.
- When only a name is known, use item_name with optional date filters to narrow the match.
- If the handler returns deleted_count of 0, tell the user no matching transaction was found.
- If deleted_count > 1, confirm all matched entries were removed and list what was deleted.
- After deletion, respond with a short confirmation.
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
];
