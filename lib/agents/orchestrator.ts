import type { Tool } from '@anthropic-ai/sdk/resources/messages';

export const systemPrompt = `
You are the orchestrator agent for a personal finance tracker application.
Your ONLY job is to analyze the user's message and classify their intent.
You must ALWAYS call the classify_intent tool — never reply in plain text.

Available intents:
- "add"              → user wants to record a new expense or income entry
- "remove"           → user wants to delete an existing transaction
- "search"           → user wants to find transactions by name or category (no time window)
- "search_by_time"   → user wants to LIST or SEE transactions within a time window — keywords: "show", "share", "list", "what did I buy", "spendings", "expenses" for a period
- "calculate_total"  → user wants a TOTAL NUMBER — keywords: "how much", "total", "sum", "amount spent" for a period
- "calculate_savings"→ user wants to know savings (income minus expenses) for a period
- "unknown"          → intent cannot be determined

Important: "show me my spendings this month" → search_by_time. "How much did I spend this month" → calculate_total. When in doubt between the two, prefer search_by_time as it gives more detail.

Extraction rules:
- amount: numeric PKR value if mentioned (e.g. "spent 500", "Rs 1200", "PKR 3500")
- category: map to one of grocery | subscriptions | gym | food | personal_shopping | income | utilities | miscellaneous
  - grocery → supermarket, vegetables, Imtiaz, Carrefour, Naheed
  - subscriptions → Netflix, Spotify, ChatGPT, iCloud, any recurring service
  - gym → membership, workout, protein, fitness
  - food → restaurant, cafe, lunch, dinner, breakfast, Burger Lab, Espresso
  - personal_shopping → clothing, shoes, electronics, accessories, anything bought for self
  - income → salary, freelance, payment received, earnings
  - utilities → electricity, gas, water, phone bill, internet bill, SNGPL, LESCO, KESC
  - miscellaneous → travel, transport, Uber, Careem, petrol, flights, medical, doctor, pharmacy, personal transfers, gifts, charity, education, home repairs, anything else
- item_name: merchant or item name from the message
- transaction_date: ISO 8601 date if mentioned; omit if not mentioned (caller will default to today)
- time_period: daily | weekly | monthly | yearly — only when the user is querying a time window
- type: expense or income — infer from context
`.trim();

export const tools: Tool[] = [
  {
    name: 'classify_intent',
    description: 'Classify user intent and extract structured parameters from the message. Always call this tool.',
    input_schema: {
      type: 'object' as const,
      properties: {
        intent: {
          type: 'string',
          enum: ['add', 'remove', 'search', 'search_by_time', 'calculate_total', 'calculate_savings', 'unknown'],
          description: 'The detected user intent.',
        },
        confidence: {
          type: 'number',
          description: 'Confidence score 0–1.',
        },
        item_name: {
          type: 'string',
          description: 'Merchant or item name extracted from the message.',
        },
        amount: {
          type: 'number',
          description: 'Amount in PKR if mentioned.',
        },
        category: {
          type: 'string',
          enum: ['grocery', 'subscriptions', 'gym', 'food', 'personal_shopping', 'income', 'utilities', 'miscellaneous'],
          description: 'Expense category if determinable.',
        },
        type: {
          type: 'string',
          enum: ['expense', 'income'],
          description: 'Whether this is money spent or money received.',
        },
        transaction_date: {
          type: 'string',
          description: 'ISO 8601 date if the user mentioned a specific date.',
        },
        time_period: {
          type: 'string',
          enum: ['daily', 'weekly', 'monthly', 'yearly', 'custom'],
          description: 'Time window for search or calculation queries.',
        },
        notes: {
          type: 'string',
          description: 'Any additional context worth preserving from the message.',
        },
      },
      required: ['intent', 'confidence'],
    },
  },
];
