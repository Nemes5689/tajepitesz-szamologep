import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { updateDailyQuote } from '../scripts/update-daily-quote.mjs';

const now = new Date('2026-11-29T23:30:00.000Z');
const env = { CITATUM_USERNAME: 'unit test', CITATUM_API_KEY: 'test&key' };
const xml = `<idezetek><idezet><idezetszoveg>Próba &amp; &#x151; &lt;</idezetszoveg>
  <szerzo><![CDATA[Próba szerző]]></szerzo><url>https://www.citatum.hu/idezet/123</url></idezet></idezetek>`;

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'daily-quote-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const messages = [];
  const logger = { log: (message) => messages.push(message), warn: (message) => messages.push(message) };
  return { output: join(directory, 'daily-quote.json'), now, env, logger, messages };
}

test('fetches at most one unrestricted quote per Budapest date and decodes XML', async (t) => {
  const options = await fixture(t);
  let calls = 0;
  const request = async (url, { redirect }) => {
    calls++;
    assert.equal(url.origin + url.pathname, 'https://api.citatum.hu/idezet.php');
    assert.deepEqual(Object.fromEntries(url.searchParams), { f: 'unit test', j: 'test&key' });
    assert.equal(redirect, 'error');
    return new Response(xml);
  };
  assert.equal(await updateDailyQuote({ ...options, request }), 'updated');
  assert.equal(await updateDailyQuote({ ...options, request }), 'current');
  assert.equal(calls, 1);
  assert.deepEqual(JSON.parse(await readFile(options.output, 'utf8')), {
    date: '2026-11-30', text: 'Próba & ő <', author: 'Próba szerző', url: 'https://www.citatum.hu/idezet/123',
  });
});

test('keeps the prior quote when credentials are absent or the service fails', async (t) => {
  const options = await fixture(t);
  const oldQuote = JSON.stringify({ date: '2026-11-29', text: 'Régi', author: 'Szerző', url: 'https://www.citatum.hu/idezet/1' });
  await writeFile(options.output, oldQuote);
  let calls = 0;
  const request = async (url) => { calls++; throw new Error(url.href); };
  assert.equal(await updateDailyQuote({ ...options, env: {}, request }), 'skipped');
  assert.equal(calls, 0);
  assert.equal(await updateDailyQuote({ ...options, request }), 'unavailable');
  assert.equal(calls, 1);
  assert.equal(await readFile(options.output, 'utf8'), oldQuote);
  assert.doesNotMatch(options.messages.join('\n'), /https:|unit\+test|test%26key/);
});

test('rejects responses pointing away from the Citatum site', async (t) => {
  const options = await fixture(t);
  const request = async () => new Response(xml.replace('https://www.citatum.hu', 'https://example.com'));
  assert.equal(await updateDailyQuote({ ...options, request }), 'unavailable');
  await assert.rejects(readFile(options.output), { code: 'ENOENT' });
});
