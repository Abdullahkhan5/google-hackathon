import type { MessageParam, ToolResultBlockParam, ToolUseBlock, TextBlockParam } from '@anthropic-ai/sdk/resources/messages';
import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import claude from '@/lib/claude';
import {
  orchestrator,
  addAgent,
  removeAgent,
  searchAgent,
  calculationAgent,
  addItem,
  removeItem,
  searchItem,
  searchItemByTimePeriod,
  calculateTotalCost,
  calculateSavings,
} from '@/lib/agents';

const MODEL = 'claude-haiku-4-5-20251001';

type ToolHandler = (input: Record<string, unknown>) => Promise<unknown>;

function fmtPKR(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

function fmtShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function formatAddResponse(input: Record<string, unknown>): string {
  const lines = [
    `Added: ${input.item_name}`,
    `Amount: ${fmtPKR(input.amount_pkr as number)}`,
    `Category: ${input.category}`,
    `Date: ${input.transaction_date ? fmtDate(input.transaction_date as string) : 'Today'}`,
  ];
  if (input.notes) lines.push(`Details: ${input.notes}`);
  return lines.join('\n');
}

function formatRemoveResponse(input: Record<string, unknown>): string {
  const count = input.deleted_count as number;
  const items = (input.items as Array<{ item_name: string; amount_pkr: number; category: string; transaction_date: string }>) ?? [];

  if (count === 0) return 'No matching transaction found.';
  if (count === 1 && items.length >= 1) {
    const item = items[0];
    return [
      `Removed: ${item.item_name}`,
      `Amount: ${fmtPKR(item.amount_pkr)}`,
      `Category: ${item.category}`,
      `Date: ${fmtDate(item.transaction_date)}`,
    ].join('\n');
  }
  const lines = [`Removed ${count} transactions:`];
  for (const item of items) {
    lines.push(`- ${item.item_name} | ${fmtPKR(item.amount_pkr)} | ${item.category} | ${fmtShortDate(item.transaction_date)}`);
  }
  return lines.join('\n');
}

function formatSearchResponse(input: Record<string, unknown>): string {
  const items = (input.items as Array<{ item_name: string; amount_pkr: number; category: string; transaction_date: string; notes?: string }>) ?? [];
  const total = (input.total as number) ?? 0;
  const periodLabel = input.period_label as string | undefined;

  if (items.length === 0) {
    return periodLabel ? `No transactions found for ${periodLabel}.` : 'No transactions found.';
  }

  const header = `Found ${items.length} transaction${items.length !== 1 ? 's' : ''}${periodLabel ? ` for ${periodLabel}` : ''}:`;

  const byCategory = new Map<string, typeof items>();
  for (const item of items) {
    if (!byCategory.has(item.category)) byCategory.set(item.category, []);
    byCategory.get(item.category)!.push(item);
  }

  const lines = [header, ''];
  for (const [category, catItems] of byCategory) {
    lines.push(category.replace(/_/g, ' ').toUpperCase());
    for (const item of catItems) {
      lines.push(`  ${item.item_name} | ${fmtPKR(item.amount_pkr)} | ${fmtShortDate(item.transaction_date)}`);
      if (item.notes) lines.push(`    ${item.notes}`);
    }
    lines.push('');
  }
  lines.push(`Total: ${fmtPKR(total)}`);
  return lines.join('\n');
}

function formatCalculationResponse(input: Record<string, unknown>): string {
  const responseType = input.response_type as string;
  const period = input.period_label as string;
  const breakdown = (input.breakdown as Array<{ category: string; amount: number }>) ?? [];

  if (responseType === 'savings') {
    const income = (input.total_income as number) ?? 0;
    const expenses = (input.total_expenses as number) ?? 0;
    const savings = (input.net_savings as number) ?? income - expenses;
    const pct = input.savings_percentage as number | null;
    const lines = [
      `${period} summary:`,
      `Income: ${fmtPKR(income)}`,
      `Expenses: ${fmtPKR(expenses)}`,
    ];
    if (savings >= 0) {
      lines.push(`Net savings: ${fmtPKR(savings)}${pct != null ? ` (${pct}%)` : ''}`);
    } else {
      lines.push(`Overspent by: ${fmtPKR(Math.abs(savings))}`);
    }
    return lines.join('\n');
  }

  const totalExpenses = (input.total_expenses as number) ?? 0;
  const lines = [`Total spent in ${period}: ${fmtPKR(totalExpenses)}`];
  if (breakdown.length > 0) {
    lines.push('');
    for (const item of breakdown) {
      lines.push(`${item.category.replace(/_/g, ' ')}: ${fmtPKR(item.amount)}`);
    }
  }
  return lines.join('\n');
}

function cachedSystem(text: string): TextBlockParam[] {
  return [{ type: 'text', text, cache_control: { type: 'ephemeral' } }];
}

function cachedTools(tools: Tool[]): Tool[] {
  if (tools.length === 0) return tools;
  return [
    ...tools.slice(0, -1),
    { ...tools[tools.length - 1], cache_control: { type: 'ephemeral' } },
  ];
}

interface ImagePayload {
  base64: string;
  mimeType: string;
}

async function runSubAgent(
  systemPrompt: string,
  tools: Tool[],
  userMessage: string,
  handlers: Record<string, ToolHandler>,
  formatFn: (input: Record<string, unknown>) => string,
  image?: ImagePayload,
): Promise<string> {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const datedPrompt = `Today's date: ${today}. Use this as transaction_date when the user does not mention a date.\n\n${systemPrompt}`;

  const userContent: MessageParam['content'] = image
    ? [
        { type: 'image', source: { type: 'base64', media_type: image.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp', data: image.base64 } },
        { type: 'text', text: userMessage || 'Please read this receipt and log the transaction.' },
      ]
    : userMessage;

  const messages: MessageParam[] = [{ role: 'user', content: userContent }];

  while (true) {
    const response = await claude.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: cachedSystem(datedPrompt),
      tools: cachedTools(tools),
      messages,
    });

    if (response.stop_reason === 'end_turn') {
      const text = response.content.find(b => b.type === 'text');
      return text?.text ?? '';
    }

    if (response.stop_reason === 'tool_use') {
      const toolBlocks = response.content.filter((b): b is ToolUseBlock => b.type === 'tool_use');
      messages.push({ role: 'assistant', content: response.content });

      const formatBlock = toolBlocks.find(b => b.name === 'format_response');
      if (formatBlock) {
        return formatFn(formatBlock.input as Record<string, unknown>);
      }

      const results: ToolResultBlockParam[] = await Promise.all(
        toolBlocks.map(async block => ({
          type: 'tool_result' as const,
          tool_use_id: block.id,
          content: JSON.stringify(
            await (handlers[block.name]?.(block.input as Record<string, unknown>) ?? { error: `Unknown tool: ${block.name}` })
          ),
        }))
      );

      messages.push({ role: 'user', content: results });
    } else {
      break;
    }
  }

  return "I couldn't process that request.";
}

export async function processMessage(userId: string, message: string, image?: ImagePayload): Promise<string> {
  const orchContent: MessageParam['content'] = image
    ? [
        { type: 'image', source: { type: 'base64', media_type: image.mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp', data: image.base64 } },
        { type: 'text', text: message || 'What transaction is shown in this receipt?' },
      ]
    : message;

  const orchResponse = await claude.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: cachedSystem(orchestrator.systemPrompt),
    tools: cachedTools(orchestrator.tools),
    messages: [{ role: 'user', content: orchContent }],
  });

  const intentBlock = orchResponse.content.find(
    (b): b is ToolUseBlock => b.type === 'tool_use' && b.name === 'classify_intent'
  );

  if (!intentBlock) return "Sorry, I couldn't understand that.";

  const { intent } = intentBlock.input as { intent: string };

  switch (intent) {
    case 'add':
      return runSubAgent(addAgent.systemPrompt, addAgent.tools, message, {
        add_item: input => addItem(userId, input as unknown as Parameters<typeof addItem>[1]),
      }, formatAddResponse, image);

    case 'remove':
      return runSubAgent(removeAgent.systemPrompt, removeAgent.tools, message, {
        remove_item: input => removeItem(userId, input as unknown as Parameters<typeof removeItem>[1]),
      }, formatRemoveResponse, image);

    case 'search':
    case 'search_by_time':
      return runSubAgent(searchAgent.systemPrompt, searchAgent.tools as Tool[], message, {
        search_item: input => searchItem(userId, input as unknown as Parameters<typeof searchItem>[1]),
        search_item_by_time_period: input => searchItemByTimePeriod(userId, input as unknown as Parameters<typeof searchItemByTimePeriod>[1]),
      }, formatSearchResponse, image);

    case 'calculate_total':
    case 'calculate_savings':
      return runSubAgent(calculationAgent.systemPrompt, calculationAgent.tools, message, {
        calculate_total_cost: input => calculateTotalCost(userId, input as unknown as Parameters<typeof calculateTotalCost>[1]),
        calculate_savings: input => calculateSavings(userId, input as unknown as Parameters<typeof calculateSavings>[1]),
      }, formatCalculationResponse, image);

    default:
      return "I'm not sure what you'd like to do. Try something like \"I spent 500 at Carrefour\" or \"show me this month's expenses\".";
  }
}
