// Runs on Supabase Edge Functions (Deno). Wires the handler to the database.

import { handleSaveBriefing } from './handler.ts';

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

Deno.serve((request) =>
  handleSaveBriefing(request, {
    secret: Deno.env.get('BRIEFING_SECRET'),
    save: async (content) => {
      const databaseKey = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
      const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/briefings`, {
        method: 'POST',
        headers: { apikey: databaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ content }),
      });
      if (!response.ok) throw new Error(`Saving failed: ${response.status} ${await response.text()}`);
    },
  }),
);
