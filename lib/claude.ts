import Anthropic from '@anthropic-ai/sdk';

let instance: Anthropic | null = null;

function getInstance(): Anthropic {
  if (!instance) {
    instance = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return instance;
}

const claude = new Proxy({} as Anthropic, {
  get(_, key: string) {
    return (getInstance() as any)[key];
  },
});

export default claude;
