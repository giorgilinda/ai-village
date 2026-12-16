import { describe, expect, it } from 'vitest';
import { handleSaveBriefing } from './handler';

const secret = 'test-secret';

function setup(options: { secret?: string; fails?: boolean } = {}) {
  const saved: unknown[] = [];
  const send = (init: RequestInit & { key?: string | null } = {}) => {
    const { key = secret, ...rest } = init;
    const headers = key === null ? undefined : { Authorization: `Bearer ${key}` };
    const request = new Request('https://example.test/save-briefing', {
      method: 'POST',
      body: JSON.stringify({ sample: true }),
      headers,
      ...rest,
    });
    return handleSaveBriefing(request, {
      secret: 'secret' in options ? options.secret : secret,
      save: async (briefing) => {
        if (options.fails) throw new Error('database detail');
        saved.push(briefing);
      },
    });
  };
  return { saved, send };
}

describe('saving a briefing', () => {
  it('saves a JSON object sent with the key, and returns nothing stored', async () => {
    const { saved, send } = setup();
    const response = await send();
    expect(response.status).toBe(201);
    expect(await response.text()).toBe('');
    expect(saved).toEqual([{ sample: true }]);
  });

  it.each([
    ['no key', null],
    ['a wrong key', 'guess'],
  ])('rejects a request with %s', async (_, key) => {
    const { saved, send } = setup();
    expect((await send({ key })).status).toBe(401);
    expect(saved).toEqual([]);
  });

  it.each([undefined, ''])('rejects everything when the key is not set up (%j)', async (configured) => {
    const { saved, send } = setup({ secret: configured });
    expect((await send({ key: '' })).status).toBe(401);
    expect(saved).toEqual([]);
  });

  it.each(['GET', 'PUT', 'PATCH', 'DELETE'])('offers no %s', async (method) => {
    const { saved, send } = setup();
    expect((await send({ method, body: undefined })).status).toBe(405);
    expect(saved).toEqual([]);
  });

  it.each(['not json', '[]', '"text"', 'null'])('refuses %s as a briefing', async (body) => {
    const { saved, send } = setup();
    expect((await send({ body })).status).toBe(400);
    expect(saved).toEqual([]);
  });

  it('refuses an oversized briefing', async () => {
    const { saved, send } = setup();
    const response = await send({ body: JSON.stringify({ text: 'x'.repeat(100_000) }) });
    expect(response.status).toBe(413);
    expect(saved).toEqual([]);
  });

  it('reports a failed save without database details', async () => {
    const response = await setup({ fails: true }).send();
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('database detail');
  });
});
