export type Mode = 'campaign' | 'link' | 'daily' | 'endless';

export interface PlayRoute {
  page: 'play';
  level: string;
  seed?: number;
  n?: number;
  mode: Mode;
}

export type Route = PlayRoute | { page: 'home' | 'map' | 'daily' | 'endless' | 'teachers' | 'settings' | 'about' | 'tutorial' };

const PAGES = ['map', 'daily', 'endless', 'teachers', 'settings', 'about', 'tutorial'] as const;

function whole(value: string | null): number | undefined {
  return value !== null && /^\d{1,9}$/.test(value) ? Number(value) : undefined;
}

/** `#play/sort-swap?seed=1234&n=8` opens one exact puzzle. */
export function parseRoute(hash: string, known: (id: string) => boolean): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const [page, level = ''] = path.split('/');
  if (page === 'play' && known(level)) {
    const q = new URLSearchParams(query);
    const seed = whole(q.get('seed'));
    const n = whole(q.get('n'));
    const asked = q.get('mode');
    const mode: Mode = asked === 'daily' || asked === 'endless' ? asked : seed === undefined && n === undefined ? 'campaign' : 'link';
    return { page: 'play', level, seed, n, mode };
  }
  const found = PAGES.find((p) => p === page);
  return { page: found ?? 'home' };
}

export function playHash(level: string, seed?: number, n?: number, mode?: Mode): string {
  const q = new URLSearchParams();
  if (seed !== undefined) q.set('seed', String(seed));
  if (n !== undefined) q.set('n', String(n));
  if (mode === 'daily' || mode === 'endless') q.set('mode', mode);
  const text = q.toString();
  return `#play/${level}${text ? `?${text}` : ''}`;
}
