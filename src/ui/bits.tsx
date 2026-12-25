import { useState } from 'preact/hooks';
import { useApp } from './app-context';

/** Three pencil stars. The count is also given as text. */
export function StarRow({ n, big = false }: { n: number; big?: boolean }) {
  const { t } = useApp();
  return (
    <span class={big ? 'stars big' : 'stars'} role="img" aria-label={n ? t('ui.stars', { n }) : t('ui.noStars')}>
      {[1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 24 24" class={i <= n ? 'star on' : 'star'} style={{ animationDelay: `${i * 140}ms` }} aria-hidden="true">
          <path d="M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function CopyButton({ text, label, main = false }: { text: string; label: string; main?: boolean }) {
  const { t, say } = useApp();
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('ok');
      say(t('ui.copied'));
      setTimeout(() => setState('idle'), 1800);
    } catch {
      setState('fail');
    }
  };
  return (
    <>
      <button type="button" class={main ? 'btn main' : 'btn'} onClick={copy}>{state === 'ok' ? t('ui.copied') : label}</button>
      {state === 'fail' && (
        <p class="note copy-fail" role="alert">{t('ui.copyFail')} <code>{text}</code></p>
      )}
    </>
  );
}
