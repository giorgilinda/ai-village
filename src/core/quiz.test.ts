import { describe, expect, it } from 'vitest';
import { quizSource, type Question } from './quiz';

const TOKEN = { response_code: 0, token: 'abc' };

const multiple = {
  response_code: 0,
  results: [{ type: 'multiple', question: 'Who%20sang%20%22Jolene%22%3F', correct_answer: 'Dolly%20Parton', incorrect_answers: ['Cher', 'Madonna', 'Bj%C3%B6rk'] }],
};
const trueFalse = { response_code: 0, results: [{ type: 'boolean', question: 'Bach%20was%20German.', correct_answer: 'True', incorrect_answers: ['False'] }] };

/** A source answering from a script, one answer per request, with a clock that only waiting moves. */
function scripted(answers: unknown[], random = () => 0) {
  const urls: string[] = [];
  const times: number[] = [];
  let now = 1_000_000;
  const next = quizSource(
    async (url) => {
      urls.push(url);
      times.push(now);
      const answer = answers.shift();
      if (answer instanceof Error || answer === undefined) throw answer;
      return answer;
    },
    { now: () => now, wait: async (ms) => void (now += ms), random },
  );
  return { next, urls, times };
}

const texts = (question: Question | null) => question?.choices.map(({ en }) => en);

describe('the quiz questions', () => {
  it('asks for one music question with a session token', async () => {
    const { next, urls } = scripted([TOKEN, multiple]);

    await next();

    expect(urls).toEqual(['https://opentdb.com/api_token.php?command=request', 'https://opentdb.com/api.php?amount=1&category=12&encode=url3986&token=abc']);
  });

  it('decodes a multiple choice question and keeps track of the right answer among the shuffled four', async () => {
    const question = await scripted([TOKEN, multiple]).next();

    expect(question!.text).toBe('Who sang "Jolene"?');
    expect(texts(question)).toEqual(['Cher', 'Madonna', 'Björk', 'Dolly Parton']);
    expect(question!.correct).toBe(3);
  });

  it('shuffles by the randomness it is given', async () => {
    const question = await scripted([TOKEN, multiple], () => 0.999).next();

    expect(texts(question)).toEqual(['Dolly Parton', 'Cher', 'Madonna', 'Björk']);
    expect(question!.correct).toBe(0);
  });

  it('gives True and False, in that order, in the words of each language', async () => {
    const question = await scripted([TOKEN, trueFalse]).next();

    expect(question!.choices).toEqual([
      { it: 'Vero', en: 'True' },
      { it: 'Falso', en: 'False' },
    ]);
    expect(question!.correct).toBe(0);
  });

  it('keeps the token, and leaves five seconds between questions', async () => {
    const { next, urls, times } = scripted([TOKEN, multiple, trueFalse]);

    await next();
    await next();

    expect(urls.filter((url) => url.includes('api_token'))).toHaveLength(1);
    expect(times[2]! - times[1]!).toBeGreaterThanOrEqual(5000);
  });

  it('starts the questions over when they have all been asked', async () => {
    const { next, urls } = scripted([TOKEN, { response_code: 4 }, { response_code: 0 }, multiple]);

    expect(await next()).not.toBeNull();
    expect(urls[2]).toBe('https://opentdb.com/api_token.php?command=reset&token=abc');
  });

  it('gets a new token when the old one has expired', async () => {
    const { next, urls } = scripted([TOKEN, { response_code: 3 }, { response_code: 0, token: 'def' }, multiple]);

    expect(await next()).not.toBeNull();
    expect(urls[3]).toContain('token=def');
  });

  it('waits and asks again when told it asks too often', async () => {
    const { next, times } = scripted([TOKEN, { response_code: 5 }, multiple]);

    expect(await next()).not.toBeNull();
    expect(times[2]! - times[1]!).toBeGreaterThanOrEqual(5000);
  });

  it.each([
    ['the request fails', [TOKEN, new Error('offline')]],
    ['no token is given', [{ response_code: 5 }]],
    ['the answer is not a question', [TOKEN, { response_code: 0, results: [] }]],
    ['the text cannot be decoded', [TOKEN, { response_code: 0, results: [{ type: 'boolean', question: '%', correct_answer: 'True' }] }]],
    ['it keeps refusing', [TOKEN, { response_code: 5 }, { response_code: 5 }, { response_code: 5 }]],
  ])('has no question when %s', async (_why, answers) => {
    expect(await scripted(answers).next()).toBeNull();
  });

  it('asks again from the start after a failure', async () => {
    const { next } = scripted([new Error('offline'), TOKEN, multiple]);

    expect(await next()).toBeNull();
    expect(await next()).not.toBeNull();
  });
});
