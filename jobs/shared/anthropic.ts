// The slice of the Anthropic SDK the AI jobs use, so tests can pass a mock and the jobs stay optional
// (constitution I: usage-billed APIs are off unless the owner opts in via AI_ENABLED).

export const DEFAULT_MODEL = 'claude-sonnet-5';

export interface AnthropicLike {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      system?: string;
      messages: { role: 'user' | 'assistant'; content: string }[];
    }): Promise<{ content: Array<{ type: string; text?: string }> }>;
  };
}

/** Joins the text blocks of a response and parses the first JSON object in it. */
export function parseJsonReply(reply: { content: Array<{ type: string; text?: string }> }): unknown {
  const text = reply.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('model reply has no JSON object');
  return JSON.parse(text.slice(start, end + 1));
}

export function aiEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.AI_ENABLED === 'true';
}
