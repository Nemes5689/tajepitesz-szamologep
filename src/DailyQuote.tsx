import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text } from 'react-native';

type Quote = { date: string; text: string; author: string; url: string };

function parseQuote(value: unknown): Quote | undefined {
  if (typeof value !== 'object' || value === null) return;
  const { date, text, author, url } = value as Partial<Quote>;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || typeof text !== 'string' || !text.trim()
    || typeof author !== 'string' || !author.trim()
    || typeof url !== 'string') return;

  const source = new URL(url);
  if (source.protocol !== 'https:' || source.username || source.password || source.port
    || !['citatum.hu', 'www.citatum.hu'].includes(source.hostname)) return;
  return { date, text: text.trim(), author: author.trim(), url: source.href };
}

export function useDailyQuote() {
  const [quote, setQuote] = useState<Quote>();

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const controller = new AbortController();
    let loading = false;

    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const response = await fetch('./daily-quote.json', { signal: controller.signal });
        const result = response.ok ? parseQuote(await response.json()) : undefined;
        if (result && !controller.signal.aborted) {
          setQuote((previous) => !previous || result.date >= previous.date ? result : previous);
        }
      } catch {
        // Keep the last available quote when the feed is unreachable or invalid.
      } finally {
        loading = false;
      }
    }

    function refreshOnReturn() {
      if (document.visibilityState === 'visible') void refresh();
    }

    void refresh();
    document.addEventListener('visibilitychange', refreshOnReturn);
    return () => {
      controller.abort();
      document.removeEventListener('visibilitychange', refreshOnReturn);
    };
  }, []);

  return quote;
}

export default function DailyQuote({
  quote, color, linkColor,
}: { quote: Quote; color: string; linkColor: string }) {
  const source = { href: quote.url, hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' } };
  return (
    <Text selectable style={[styles.quote, { color }]}>
      <Text style={styles.quotation}>„{quote.text}”</Text>
      {'\n'}— {quote.author} ·{' '}
      <Text
        {...source}
        accessibilityRole="link"
        style={[styles.source, { color: linkColor }]}
      >
        Citatum
      </Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  quote: { fontSize: 13, lineHeight: 19 },
  quotation: { fontStyle: 'italic' },
  source: { textDecorationLine: 'underline' },
});
