import type { LevelInfo, Rules, WorldId } from '../core/level';
import { gridRules, roadsRules, streetsRules, tripRules } from './city/rules';
import { gridView, roadsView, streetsView, tripView } from './city/renderer';
import { exactRules, firstRules, guessRules, linearRules } from './library/rules';
import { shelfView } from './library/renderer';
import { coinRules, jobsRules, packRules } from './treasury/rules';
import { coinView, jobsView, packView } from './treasury/renderer';
import type { View } from './view';
import { adjacentRules, insertRules, mergeRules, swapRules } from './warehouse/rules';
import { adjacentView, insertView, mergeView, swapView } from './warehouse/renderer';

export interface Level<S = unknown, M = unknown> extends LevelInfo {
  rules: Rules<S, M>;
  view: View<S, M>;
}

/** Forgets the state type, so different puzzles can share one list. */
function level<S, M>(info: LevelInfo, rules: Rules<S, M>, view: View<S, M>): Level {
  return { ...info, rules, view } as unknown as Level;
}

export const LEVELS: Level[] = [
  level({ id: 'sort-adjacent', world: 'warehouse', sizes: { min: 3, max: 9, campaign: 5 }, seed: 3, algorithm: 'bubble', unit: 'swaps', insight: 'growth' }, adjacentRules, adjacentView),
  level({ id: 'sort-swap', world: 'warehouse', sizes: { min: 5, max: 10, campaign: 8 }, seed: 12, algorithm: 'selection', unit: 'swaps', insight: 'growth' }, swapRules, swapView),
  level({ id: 'sort-insert', world: 'warehouse', sizes: { min: 4, max: 10, campaign: 7 }, seed: 5, algorithm: 'insertion', unit: 'comparisons', insight: 'growth' }, insertRules, insertView),
  level({ id: 'sort-merge', world: 'warehouse', sizes: { min: 6, max: 14, campaign: 10 }, seed: 8, algorithm: 'merge', unit: 'comparisons', insight: 'growth' }, mergeRules, mergeView),
  level({ id: 'find-linear', world: 'library', sizes: { min: 6, max: 30, campaign: 14 }, seed: 4, algorithm: 'scan', unit: 'opened' }, linearRules, shelfView),
  level({ id: 'find-binary', world: 'library', sizes: { min: 7, max: 63, campaign: 15 }, seed: 9, algorithm: 'binary', unit: 'opened', insight: 'tree' }, exactRules, shelfView),
  level({ id: 'find-guess', world: 'library', sizes: { min: 10, max: 100, campaign: 100 }, seed: 21, algorithm: 'binary', unit: 'guesses', insight: 'tree' }, guessRules, shelfView),
  level({ id: 'find-first', world: 'library', sizes: { min: 8, max: 40, campaign: 20 }, seed: 79, algorithm: 'lower', unit: 'opened', insight: 'tree' }, firstRules, shelfView),
  level({ id: 'city-bfs', world: 'city', sizes: { min: 5, max: 12, campaign: 9 }, seed: 14, algorithm: 'bfs', unit: 'steps' }, gridRules, gridView),
  level({ id: 'city-dfs', world: 'city', sizes: { min: 6, max: 14, campaign: 10 }, seed: 7, algorithm: 'dfs', unit: 'steps' }, streetsRules, streetsView),
  level({ id: 'city-dijkstra', world: 'city', sizes: { min: 6, max: 16, campaign: 12 }, seed: 8, algorithm: 'dijkstra', unit: 'minutes' }, roadsRules, roadsView),
  level({ id: 'city-delivery', world: 'city', sizes: { min: 4, max: 8, campaign: 6 }, seed: 155, algorithm: 'exact', unit: 'minutes' }, tripRules, tripView),
  level({ id: 'gold-coins', world: 'treasury', sizes: { min: 12, max: 60, campaign: 24 }, seed: 2, algorithm: 'dp', unit: 'coins' }, coinRules, coinView),
  level({ id: 'gold-knapsack', world: 'treasury', sizes: { min: 4, max: 10, campaign: 6 }, seed: 39, algorithm: 'dp', unit: 'left' }, packRules, packView),
  level({ id: 'gold-schedule', world: 'treasury', sizes: { min: 6, max: 12, campaign: 8 }, seed: 20, algorithm: 'finish', unit: 'missed' }, jobsRules, jobsView),
];

export const WORLDS: WorldId[] = ['warehouse', 'library', 'city', 'treasury'];

export const findLevel = (id: string): Level | undefined => LEVELS.find((l) => l.id === id);
export const inWorld = (world: WorldId): Level[] => LEVELS.filter((l) => l.world === world);
