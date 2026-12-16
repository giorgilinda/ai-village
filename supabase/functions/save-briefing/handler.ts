// The one thing the scheduled task can do to the store: add a briefing. No Deno here, so it can be tested.

const MAX_BYTES = 64 * 1024;

export interface Dependencies {
  /** The key the task sends. Unset means nothing is accepted. */
  secret: string | undefined;
  save: (briefing: Record<string, unknown>) => Promise<void>;
}

export async function handleSaveBriefing(request: Request, { secret, save }: Dependencies): Promise<Response> {
  if (!secret || request.headers.get('Authorization') !== `Bearer ${secret}`) return reply(401);
  if (request.method !== 'POST') return reply(405);

  const body = await request.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return reply(413);
  const briefing = parseObject(new TextDecoder().decode(body));
  if (!briefing) return reply(400);

  try {
    await save(briefing);
  } catch (error) {
    console.error(error);
    return reply(500);
  }
  return reply(201);
}

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** Never a body: the caller learns only whether it worked. */
function reply(status: number): Response {
  return new Response(null, { status });
}
