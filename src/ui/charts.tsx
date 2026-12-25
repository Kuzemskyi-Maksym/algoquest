import { range, type ShelfState } from '../levels/library/model';
import { decisionTree, halvings, type TreeNode } from '../levels/library/solver';
import { useApp } from './app-context';

const path = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

/** n² against n·log₂n up to 20 crates, with the player's own result on it. */
export function GrowthChart({ n, cost }: { n: number; cost: number }) {
  const { t } = useApp();
  const [W, H, L, B] = [560, 260, 44, 34];
  const x = (v: number) => L + ((v - 2) / 18) * (W - L - 92);
  const y = (v: number) => H - B - (v / 400) * (H - B - 16);
  const curve = (f: (v: number) => number) => path(Array.from({ length: 37 }, (_, i): [number, number] => [x(2 + i / 2), y(f(2 + i / 2))]));
  const flip = x(n) > W * 0.55;
  return (
    <figure class="chart">
      <figcaption>{t('ui.growthTitle')}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('ui.growthText')}>
        {[0, 100, 200, 300, 400].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - 92} y1={y(v)} y2={y(v)} class="grid" />
            <text x={L - 8} y={y(v) + 4} text-anchor="end">{v}</text>
          </g>
        ))}
        {[5, 10, 15, 20].map((v) => <text key={v} x={x(v)} y={H - B + 18} text-anchor="middle">{v}</text>)}
        <text x={W - 70} y={H - B + 18}>{t('ui.growthAxis')}</text>
        <path d={curve((v) => v * v)} class="line bad" />
        <path d={curve((v) => v * Math.log2(v))} class="line good" />
        <text x={x(20) + 8} y={y(400) + 5} class="strong">n²</text>
        <text x={x(20) + 8} y={y(86) + 5} class="strong">n·log₂n</text>
        <circle cx={x(n)} cy={y(cost)} r="6" class="dot" />
        <text x={x(n) + (flip ? -10 : 0)} y={y(cost) - 13} text-anchor={flip ? 'end' : 'middle'} class="strong">{t('ui.growthYou', { v: cost })}</text>
      </svg>
      <p>{t('ui.growthText')}</p>
    </figure>
  );
}

/** Decision tree of binary search, with the positions the player opened. */
export function SearchTree({ state }: { state: ShelfState }) {
  const { t } = useApp();
  const n = state.books.length;
  const root = decisionTree(0, n - 1, state.kind === 'first');
  const depth = halvings(n);
  const [W, row] = [640, 40];
  const H = depth * row + 16;
  const at = (node: TreeNode): [number, number] => [18 + (node.mid / Math.max(1, n - 1)) * (W - 36), 22 + node.depth * row];
  const nodes: { node: TreeNode; parent?: TreeNode }[] = [];
  const visit = (node?: TreeNode, parent?: TreeNode) => {
    if (!node) return;
    nodes.push({ node, parent });
    visit(node.left, node);
    visit(node.right, node);
  };
  visit(root);
  const order = (i: number) => state.opened.indexOf(i) + 1;
  const [lo] = range(state);
  return (
    <figure class="chart">
      <figcaption>{t('ui.treeTitle')}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('ui.treeText', { v: depth })}>
        {nodes.map(({ node, parent }) => {
          if (!parent) return null;
          const [a, b] = [at(parent), at(node)];
          return <line key={`l${node.mid}`} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} class={order(node.mid) && order(parent.mid) ? 'branch on' : 'branch'} />;
        })}
        {nodes.map(({ node }) => {
          const [cx, cy] = at(node);
          const k = order(node.mid);
          return (
            <g key={node.mid}>
              <circle cx={cx} cy={cy} r={k ? 12 : n > 40 ? 2.5 : 5} class={k ? (node.mid === lo ? 'node hit' : 'node on') : 'node'} />
              {k > 0 && <text x={cx} y={cy + 4.5} text-anchor="middle" class="strong">{k}</text>}
            </g>
          );
        })}
      </svg>
      <p>{t('ui.treeText', { v: depth })}</p>
    </figure>
  );
}

export interface Bar {
  name: string;
  value: number;
  you?: boolean;
}

/** Player, reference algorithm and rivals on one scale. */
export function CostBars({ bars, unit }: { bars: Bar[]; unit: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <table class="bars">
      <caption>{unit}</caption>
      <tbody>
        {bars.map((b) => (
          <tr key={b.name} class={b.you ? 'you' : ''}>
            <th scope="row">{b.name}</th>
            <td><span class="bar" style={{ width: `${(b.value / max) * 100}%` }} /><b>{b.value}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Running totals of both sides, with a line for the current moment. */
export function StepChart({ a, b, names, now, title }: { a: number[]; b: number[]; names: [string, string]; now: number; title: string }) {
  const [W, H, L] = [640, 150, 34];
  const len = Math.max(a.length, b.length) - 1;
  const max = Math.max(1, ...a, ...b);
  const x = (i: number) => L + (i / Math.max(1, len)) * (W - L - 14);
  const y = (v: number) => H - 22 - (v / max) * (H - 38);
  const steps = (list: number[]) => {
    const points: [number, number][] = [];
    for (let i = 0; i <= len; i++) {
      const v = list[Math.min(i, list.length - 1)];
      if (i) points.push([x(i), y(list[Math.min(i - 1, list.length - 1)])]);
      points.push([x(i), y(v)]);
    }
    return path(points);
  };
  return (
    <figure class="chart">
      <figcaption>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. ${names[0]}: ${a.at(-1)}. ${names[1]}: ${b.at(-1)}.`}>
        <line x1={L} x2={W - 14} y1={y(0)} y2={y(0)} class="grid" />
        <text x={L - 8} y={y(0) + 4} text-anchor="end">0</text>
        <text x={L - 8} y={y(max) + 4} text-anchor="end">{max}</text>
        <path d={steps(b)} class="line good dashed" />
        <path d={steps(a)} class="line you" />
        <line x1={x(now)} x2={x(now)} y1={8} y2={y(0)} class="now" />
      </svg>
      <p class="legend"><span class="key you" /> {names[0]} <span class="key good" /> {names[1]}</p>
    </figure>
  );
}
