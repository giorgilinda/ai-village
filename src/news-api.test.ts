import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../api/news';

const item = (title: string, outlet: string, date: string, link = 'https://news.google.com/rss/articles/abc?oc=5') =>
  `<item><title>${title} - ${outlet}</title><link>${link}</link><pubDate>${date}</pubDate><source url="https://outlet.example">${outlet}</source></item>`;

const feed = (...items: string[]) => `<?xml version="1.0"?><rss><channel><title>"Roma" - Google News</title>${items.join('')}</channel></rss>`;

/** Stands in for Google News, and keeps the addresses asked. */
function google(body: string, status = 200): string[] {
  const asked: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => (asked.push(url), new Response(body, { status })));
  return asked;
}

const ask = (query: string) => GET(new Request(`http://village.test/api/news?${query}`));

afterEach(() => vi.unstubAllGlobals());

describe('the news function', () => {
  it('gives the headlines of the city, the newest first, each with its outlet and link', async () => {
    google(feed(
      item('Vecchia notizia', 'Il Post', 'Mon, 21 Dec 2026 08:00:00 GMT'),
      item('L&#39;apertura del &quot;Caffè&quot; &amp; altro', 'RomaToday', 'Tue, 22 Dec 2026 09:00:00 GMT'),
    ));
    const answer = await ask('city=Roma&language=it');

    expect(await answer.json()).toEqual({
      headlines: [
        { title: 'L\'apertura del "Caffè" & altro', source: 'RomaToday', link: 'https://news.google.com/rss/articles/abc?oc=5', published: '2026-12-22T09:00:00.000Z' },
        { title: 'Vecchia notizia', source: 'Il Post', link: 'https://news.google.com/rss/articles/abc?oc=5', published: '2026-12-21T08:00:00.000Z' },
      ],
    });
    expect(answer.headers.get('cache-control')).toBe('public, s-maxage=1800');
  });

  it.each([
    ['it', 'it', 'IT', 'IT:it', 'mostra OR museo OR festa OR concerto OR teatro OR biblioteca OR scuola OR parco'],
    ['en', 'en-GB', 'GB', 'GB:en', 'exhibition OR museum OR festival OR concert OR theatre OR library OR school OR park'],
  ])('asks for the last week’s gentle news of the city in %s', async (language, hl, gl, ceid, topics) => {
    const asked = google(feed());
    await ask(`city=Reggio%20Emilia&language=${language}`);

    const url = new URL(asked[0]!);
    expect(url.origin + url.pathname).toBe('https://news.google.com/rss/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: `"Reggio Emilia" (${topics}) when:7d`, hl, gl, ceid });
  });

  it('gives the few Google ranks first, the newest first, none twice', async () => {
    const items = Array.from({ length: 9 }, (_, i) => item(`Notizia ${i}`, 'Il Post', `Tue, 22 Dec 2026 0${i}:00:00 GMT`));
    google(feed(items[0]!, ...items));
    const { headlines } = await (await ask('city=Roma&language=it')).json();

    expect(headlines.map(({ title }: { title: string }) => title)).toEqual(['Notizia 5', 'Notizia 4', 'Notizia 3', 'Notizia 2', 'Notizia 1', 'Notizia 0']);
  });

  it.each([
    'Uomo ucciso al parco',
    'Trovata morta in casa',
    'Violenze davanti alla scuola',
    'Festa finisce a coltellate',
    'Mostra sul sesso al museo',
    'Bomba carta vicino al teatro',
    'La guerra in una mostra',
    'Incidente davanti alla biblioteca',
    'Teenager stabbed near school',
    'Two dead after concert crash',
    'Sex offender seen in park',
    'Gunman shot at festival',
    'Mostra erotica al museo',
    'Rissa alla festa di paese',
    'Ha perso la vita nel parco',
    'Travolto davanti al teatro',
    'Furto in biblioteca',
    'Bullismo a scuola',
    'Body found in park',
    'Fight breaks out at concert',
    'Cannabis seized at school',
    'Theft from the museum',
  ])('leaves out a headline not for children: %s', async (title) => {
    google(feed(item(title, 'Il Post', 'Tue, 22 Dec 2026 09:00:00 GMT'), item('Apre la nuova biblioteca', 'Il Post', 'Mon, 21 Dec 2026 09:00:00 GMT')));
    const { headlines } = await (await ask('city=Roma&language=it')).json();

    expect(headlines.map((headline: { title: string }) => headline.title)).toEqual(['Apre la nuova biblioteca']);
  });

  it.each(['Warm welcome for the Sussex museum', 'Explore the armchair exhibition', 'Il sipario sulla mostra delle armonie', 'Diego Sessa dirige il concerto', 'Sanguineti, una mostra', 'A stable home for the library', 'Scampi festival in the park', 'Il maestro Bombino in concerto', 'Robbie Williams in concert'])('keeps a headline that only looks like one: %s', async (title) => {
    google(feed(item(title, 'Il Post', 'Tue, 22 Dec 2026 09:00:00 GMT')));

    expect((await (await ask('city=Roma&language=it')).json()).headlines).toHaveLength(1);
  });

  it('does not take the city’s own name for one of those words', async () => {
    google(feed(item('Killarney library reopens', 'Il Post', 'Tue, 22 Dec 2026 09:00:00 GMT')));

    expect((await (await ask('city=Killarney&language=en')).json()).headlines).toHaveLength(1);
  });

  it('cuts the outlet’s name only from the end of a title', async () => {
    google(feed(item('Roma - ANSA.it: le notizie', 'ANSA', 'Tue, 22 Dec 2026 09:00:00 GMT')));
    const { headlines } = await (await ask('city=Roma&language=it')).json();

    expect(headlines[0].title).toBe('Roma - ANSA.it: le notizie');
  });

  it('fails, uncached, when the answer is not a feed', async () => {
    google('<html>Before you continue</html>');
    const answer = await ask('city=Roma&language=it');

    expect(answer.status).toBe(502);
    expect(answer.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['the feed is empty', feed()],
    ['no entry is complete', feed('<item><title>Senza fonte</title></item>', item('Insicura', 'X', 'Tue, 22 Dec 2026 09:00:00 GMT', 'http://x.example/'))],
  ])('says the newspaper is not available when %s', async (_, body) => {
    google(body);
    expect(await (await ask('city=Roma&language=it')).json()).toEqual({ unavailable: true });
  });

  it('fails, uncached, when the feed cannot be had', async () => {
    google('Too many requests', 429);
    const answer = await ask('city=Roma&language=it');

    expect(answer.status).toBe(502);
    expect(answer.headers.get('cache-control')).toBe('no-store');
  });

  it.each(['city=Roma&language=fr', 'language=it', 'city=%20&language=it', `city=${'a'.repeat(61)}&language=it`])('refuses %s without asking anyone', async (query) => {
    const asked = google(feed());

    expect((await ask(query)).status).toBe(400);
    expect(asked).toEqual([]);
  });
});
