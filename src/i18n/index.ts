import type { Text } from '../core/level';
import en from './en.json';
import uk from './uk.json';

export type Lang = 'en' | 'uk';
const TEXTS: Record<Lang, Record<string, string>> = { en, uk };

export function translate(lang: Lang, key: string, params?: Text['params']): string {
  const text = TEXTS[lang][key] ?? TEXTS.en[key] ?? key;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? ''));
}
