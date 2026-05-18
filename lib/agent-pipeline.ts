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

async function runSubAgent(
  systemPrompt: string,
  tools: Tool[],
  userMessage: string,
  handlers: Record<string, ToolHandler>,
): Promise<string> {
  const messages: MessageParam[] = [{ role: 'user', content: userMessage }];

  while (true) {
    const response = await claude.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: cachedSystem(systemPrompt),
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

export async function processMessage(userId: string, message: string): Promise<string> {
  const orchResponse = await claude.messages.create({
    model: MODEL,
    max_tokens: 512,
    system: cachedSystem(orchestrator.systemPrompt),
    tools: cachedTools(orchestrator.tools),
    messages: [{ role: 'user', content: message }],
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
      });

    case 'remove':
      return runSubAgent(removeAgent.systemPrompt, removeAgent.tools, message, {
        remove_item: input => removeItem(userId, input as unknown as Parameters<typeof removeItem>[1]),
      });

    case 'search':
    case 'search_by_time':
      return runSubAgent(searchAgent.systemPrompt, searchAgent.tools as Tool[], message, {
        search_item: input => searchItem(userId, input as unknown as Parameters<typeof searchItem>[1]),
        search_item_by_time_period: input => searchItemByTimePeriod(userId, input as unknown as Parameters<typeof searchItemByTimePeriod>[1]),
      });

    case 'calculate_total':
    case 'calculate_savings':
      return runSubAgent(calculationAgent.systemPrompt, calculationAgent.tools, message, {
        calculate_total_cost: input => calculateTotalCost(userId, input as unknown as Parameters<typeof calculateTotalCost>[1]),
        calculate_savings: input => calculateSavings(userId, input as unknown as Parameters<typeof calculateSavings>[1]),
      });

    default:
      return "I'm not sure what you'd like to do. Try something like \"I spent 500 at Carrefour\" or \"show me this month's expenses\".";
  }
}
