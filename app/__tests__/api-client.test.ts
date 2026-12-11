// Respons palsu sengaja bukan instanceof Response, seperti fetch di HP.
const reply = (status: number, data: unknown) => ({
  ok: status < 400,
  status,
  headers: new Headers(),
  text: async () => JSON.stringify(data),
  json: async () => data,
});

it('mengirim request lewat openapi-fetch dan menormalkan galat', async () => {
  const sent: Request[] = [];
  globalThis.fetch = jest.fn(async (req: Request) => {
    sent.push(req);
    return sent.length === 1
      ? reply(200, { ok: 1 })
      : reply(401, { error: { code: 'unauthorized', message: 'salah' } });
  }) as unknown as typeof fetch;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const api = require('@/api/endpoints');

  await expect(api.getQuiz('t k', 'tok')).resolves.toEqual({ ok: 1 });
  await expect(api.login('e', 'p')).rejects.toMatchObject({ status: 401, kind: 'unauthorized' });

  expect(sent[0]!.url).toContain('/api/v1/quizzes/tok');
  expect(sent[1]!.method).toBe('POST');
  expect(await sent[1]!.text()).toBe('{"email":"e","password":"p"}');
});
