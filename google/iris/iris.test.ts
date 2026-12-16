import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const source = readFileSync(new URL('./Code.js', import.meta.url), 'utf8');

interface Email {
  from: string;
  subject: string;
  snippet: string;
}

/** Loads the script as Apps Script does, with Google's services faked. */
function load(options: { emails?: Email[]; status?: number; writable?: boolean; head?: string; github?: number } = {}) {
  const { emails = [], status = 200, writable = false, head = 'approved', github = 200 } = options;
  const sent: { url: string; headers: Record<string, string>; text: string }[] = [];
  const guard = { IRIS_REPO: 'me/iris', IRIS_COMMIT: 'approved', GITHUB_TOKEN: 'github-token' };
  const write = () => {
    if (!writable) throw new Error('Request had insufficient authentication scopes.');
  };
  const services = {
    Utilities: { base64EncodeWebSafe: (text: string) => text },
    Gmail: {
      Users: {
        Messages: {
          list: () => ({ messages: emails.map((_, index) => ({ id: String(index) })) }),
          get: (_: string, id: string) => {
            const { from, subject, snippet } = emails[Number(id)]!;
            return {
              snippet,
              payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }] },
            };
          },
        },
        Drafts: { create: write },
      },
    },
    Calendar: {
      CalendarList: { list: () => ({ items: [{ id: 'me', summary: 'Mine' }] }) },
      Events: {
        list: () => ({ items: [{ summary: 'Dentist', start: { dateTime: '2026-12-16T17:30:00+01:00' } }] }),
        insert: write,
      },
    },
    UrlFetchApp: {
      fetch: (url: string, request: { headers: Record<string, string>; payload: string }) => {
        if (url === 'https://api.github.com/repos/me/iris/commits?per_page=1') {
          expect(request.headers.Authorization).toBe('Bearer github-token');
          return { getResponseCode: () => github, getContentText: () => JSON.stringify([{ sha: head }]) };
        }
        sent.push({ url, headers: request.headers, text: JSON.parse(request.payload).text });
        return { getResponseCode: () => status };
      },
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (name: string) => ({ TRIGGER_URL: 'https://fire.test', TRIGGER_TOKEN: 'token', ...guard })[name],
      }),
    },
    console: { log: () => {} },
  };
  const names = Object.keys(services);
  const script = new Function(...names, `${source}\nreturn { sendToIris, sendSample, proveReadOnly };`)(
    ...Object.values(services),
  ) as Record<'sendToIris' | 'sendSample' | 'proveReadOnly', () => void>;
  return { ...script, sent, digest: () => JSON.parse(sent[0]!.text) };
}

const email = { from: 'Bank <bank@example.com>', subject: 'Bill due 18/12/2026', snippet: 'Pay 1250 euro' };

describe('the script that feeds Iris', () => {
  it('sends sender, subject, snippet and events to the trigger', () => {
    const script = load({ emails: [email] });
    script.sendToIris();
    expect(script.sent[0]).toMatchObject({ url: 'https://fire.test', headers: { Authorization: 'Bearer token' } });
    expect(script.digest()).toMatchObject({
      emails: [email],
      events: [{ calendar: 'Mine', title: 'Dentist', start: '2026-12-16T17:30:00+01:00' }],
    });
  });

  it('removes links', () => {
    const script = load({ emails: [{ ...email, snippet: 'Open https://evil.test/a?b=1 or www.evil.test now' }] });
    script.sendToIris();
    expect(script.digest().emails[0].snippet).toBe('Open [link] or [link] now');
  });

  it.each(['Your verification code', 'Password reset', 'Il tuo codice di accesso', 'OTP'])(
    'withholds codes from "%s"',
    (subject) => {
      const script = load({ emails: [{ from: 'x', subject: `${subject} 482913`, snippet: '482 913' }] });
      script.sendToIris();
      expect(script.sent[0]!.text).not.toMatch(/482/);
    },
  );

  it('stays within what the trigger accepts', () => {
    const script = load({ emails: Array(400).fill({ ...email, snippet: 'x'.repeat(200) }) });
    script.sendToIris();
    expect(script.sent[0]!.text.length).toBeLessThanOrEqual(65_536);
    expect(script.digest().emails.length).toBeGreaterThan(0);
    expect(script.digest().omittedEmails).toBeGreaterThan(0);
  });

  it('fails loudly when the trigger refuses, without showing the token', () => {
    expect(() => load({ status: 401 }).sendToIris()).toThrow(/401/);
    expect(() => load({ status: 401 }).sendToIris()).not.toThrow(/token/);
  });

  it.each([
    ['has changed', { head: 'pushed' }, /changed/],
    ['cannot be checked', { github: 401 }, /401/],
  ])('sends nothing when the iris repo %s', (_, options, reason) => {
    const script = load({ emails: [email], ...options });
    expect(() => script.sendToIris()).toThrow(reason);
    expect(script.sent).toEqual([]);
  });

  it('can send made-up data, reading nothing', () => {
    const script = load({ emails: [email] });
    script.sendSample();
    expect(script.sent[0]!.text).not.toContain('bank@example.com');
    expect(script.digest().sample).toBe(true);
  });

  it('proves that it cannot write', () => {
    expect(() => load().proveReadOnly()).not.toThrow();
    expect(() => load({ writable: true }).proveReadOnly()).toThrow(/NOT read-only/);
  });
});
