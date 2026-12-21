import { describe, expect, it } from 'vitest';
import { paragraphsOf, passageFrom, passageSource } from './books';

const answer = { title: 'Pinocchio', author: 'Collodi', language: 'it', text: 'C’era una volta…\n\nUn re.', words: 5, source: 'wikisource', link: 'https://it.wikisource.org/wiki/x', credit: 'Testo da Wikisource (CC BY-SA 4.0)' };

describe('the passages to read', () => {
  it('asks for another book than the last one it gave', async () => {
    const urls: string[] = [];
    const source = passageSource(async (url) => {
      urls.push(url);
      return { title: 'Pinocchio', author: 'Collodi', language: 'it', text: 'Testo', source: 'wikisource', link: 'https://it.wikisource.org/wiki/x', credit: 'c' };
    });
    await source('it', 5);
    await source('it', 10);

    expect(urls[0]).toBe('/api/books?language=it&minutes=5');
    expect(urls[1]).toBe('/api/books?language=it&minutes=10&not=Pinocchio');
  });

  it('are asked of the village’s own server function, in the language and for the minutes', async () => {
    const asked: string[] = [];
    const passage = await passageSource(async (url) => (asked.push(url), answer))('it', 10);

    expect(asked).toEqual(['/api/books?language=it&minutes=10']);
    expect(passage).toEqual(answer);
  });

  it('keep a cover when the answer has one, and none when it has not', () => {
    expect(passageFrom({ ...answer, cover: 'https://covers.example/1.jpg' })?.cover).toBe('https://covers.example/1.jpg');
    expect(passageFrom(answer)).not.toHaveProperty('cover');
  });

  it.each([[{ ...answer, link: 'javascript:alert(1)' }], [{ ...answer, link: 'http://insecure.example/' }]])('are none when the link is %j', (bad) => {
    expect(passageFrom(bad)).toBeNull();
  });

  it('drop a cover that is not a secure address, and keep the passage', () => {
    expect(passageFrom({ ...answer, cover: 'javascript:alert(1)' })).not.toHaveProperty('cover');
  });

  it('divide into paragraphs at blank lines', () => {
    expect(paragraphsOf(passageFrom(answer)!)).toEqual(['C’era una volta…', 'Un re.']);
  });

  it.each([[{ unavailable: true }], [null], ['text'], [{ ...answer, text: ' ' }], [{ ...answer, source: 'elsewhere' }], [{ ...answer, language: 'fr' }]])(
    'are none when the answer is %j',
    async (bad) => {
      expect(await passageSource(async () => bad)('en', 5)).toBeNull();
    },
  );

  it('are none when the request fails', async () => {
    expect(await passageSource(() => Promise.reject(new Error('offline')))('en', 5)).toBeNull();
  });
});
