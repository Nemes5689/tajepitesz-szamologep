import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const defaultOutput = fileURLToPath(new URL('../public/daily-quote.json', import.meta.url));
const budapestDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Budapest', year: 'numeric', month: '2-digit', day: '2-digit',
});
const xmlEntities = new Map([['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"]]);

function decodeXml(value) {
  if (value.startsWith('<![CDATA[') && value.endsWith(']]>')) return value.slice(9, -3).trim();
  return value.replace(/&(#x[\da-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, entity) => {
    if (!entity.startsWith('#')) return xmlEntities.get(entity);
    const codepoint = entity[1] === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return String.fromCodePoint(codepoint);
  }).trim();
}

function isQuote(value) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value.date)
    && typeof value.text === 'string' && value.text.trim().length > 0
    && typeof value.author === 'string' && value.author.trim().length > 0
    && typeof value.url === 'string' && /^https:\/\/(?:www\.)?citatum\.hu\/idezet\/\d+\/?$/.test(value.url);
}

function parseQuote(xml, date) {
  const item = xml.match(/<idezet>\s*([\s\S]+?)\s*<\/idezet>/)?.[1];
  if (!item) throw new Error('Invalid quote response');

  function field(tag) {
    const content = item.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`))?.[1];
    return content === undefined ? '' : decodeXml(content.trim());
  }

  const quote = { date, text: field('idezetszoveg'), author: field('szerzo'), url: field('url') };
  if (!isQuote(quote)) throw new Error('Invalid quote fields');
  return quote;
}

export async function updateDailyQuote({
  output = defaultOutput, now = new Date(), env = process.env, request = fetch, logger = console,
} = {}) {
  const date = budapestDate.format(now);
  let existing;
  try {
    const candidate = JSON.parse(await readFile(output, 'utf8'));
    if (isQuote(candidate)) existing = candidate;
  } catch (error) {
    if (error?.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }

  if (existing?.date >= date) {
    logger.log('A mai Citatum-idézet már rendelkezésre áll.');
    return 'current';
  }

  const username = env.CITATUM_USERNAME?.trim();
  const apiKey = env.CITATUM_API_KEY?.trim();
  if (!username || !apiKey) {
    logger.warn('A Citatum-hitelesítés nincs beállítva. Az idézetfájl változatlan.');
    return 'skipped';
  }

  const endpoint = new URL('https://api.citatum.hu/idezet.php');
  endpoint.searchParams.set('f', username);
  endpoint.searchParams.set('j', apiKey);
  let quote;
  try {
    const response = await request(endpoint, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error('Quote request failed');
    quote = parseQuote(await response.text(), date);
  } catch {
    // Fetch errors and upstream bodies can include the authenticated request URL.
    logger.warn('A Citatum-idézetet most nem sikerült lekérni. Az idézetfájl változatlan.');
    return 'unavailable';
  }

  await mkdir(dirname(output), { recursive: true });
  const temporary = `${output}.tmp`;
  await writeFile(temporary, `${JSON.stringify(quote)}\n`, 'utf8');
  await rename(temporary, output);
  logger.log('A napi Citatum-idézet frissült.');
  return 'updated';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await updateDailyQuote();
}
