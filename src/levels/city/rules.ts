import type { Rules } from '../../core/level';
import * as M from './model';
import * as Solve from './solver';

export const gridRules: Rules<M.GridState, number> = {
  generate: M.generateGrid,
  legalMoves: (s) => M.gridNeighbours(s, s.at),
  apply: (s, to) => ({ ...s, at: to }),
  cost: () => 1,
  isSolved: (s) => s.at === s.goal,
  solve: Solve.bfsPath,
  target: (s) => Solve.bfsPath(s).length,
  par: (s) => Solve.bfsPath(s).length + 4,
  overlays: Solve.waves,
};

export const streetsRules: Rules<M.StreetsState, number> = {
  generate: M.generateStreets,
  legalMoves: M.streetMoves,
  apply: M.walkStreet,
  cost: () => 1,
  isSolved: (s) => s.seen.length === s.edges.length,
  solve: Solve.dfsWalk,
  target: (s) => Solve.dfsWalk(s).length,
  par: (s) => Solve.dfsWalk(s).length + 3,
};

export const roadsRules: Rules<M.RoadsState, number> = {
  generate: M.generateRoads,
  legalMoves: (s) => M.roadNeighbours(s, s.at).map((r) => r.to),
  apply: (s, to) => ({ ...s, at: to }),
  cost: (s, to) => M.roadNeighbours(s, s.at).find((r) => r.to === to)!.w,
  isSolved: (s) => s.at === s.goal,
  solve: Solve.dijkstraPath,
  target: (s) => M.roadDistances(s, s.at)[s.goal],
  par: (s) => M.fewestRoads(s).cost,
  rivals: (s) => [{ name: 'fewest', moves: M.fewestRoads(s).path }],
  overlays: Solve.settling,
};

export const tripRules: Rules<M.TripState, number> = {
  generate: Solve.generateTrip,
  legalMoves: M.tripLeft,
  apply: M.deliver,
  cost: (s, to) => M.gap(s, s.at, to),
  isSolved: (s) => M.tripLeft(s).length === 0,
  solve: Solve.bestTrip,
  target: (s) => Solve.tripCost(s, Solve.bestTrip(s)),
  // Two stars as long as you are no worse than the greedy courier.
  par: (s) => Solve.tripCost(s, Solve.nearestFirst(s)),
  rivals: (s) => [{ name: 'nearest', moves: Solve.nearestFirst(s) }],
};
