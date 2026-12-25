import type { Rules } from './level';
import { starsFor, type Stars } from './scoring';

/** One attempt at a level: current state, history, cost and hints. */
export class Session<S, M> {
  state: S;
  cost = 0;
  hinted = false;
  readonly moves: M[] = [];

  constructor(
    readonly rules: Rules<S, M>,
    readonly start: S,
  ) {
    this.state = start;
  }

  get solved(): boolean {
    return this.rules.isSolved(this.state);
  }

  /** Applies a move if the rules allow it. */
  play(move: M): boolean {
    if (this.solved) return false;
    const wanted = JSON.stringify(move);
    if (!this.rules.legalMoves(this.state).some((m) => JSON.stringify(m) === wanted)) return false;
    this.cost += this.rules.cost(this.state, move);
    this.state = this.rules.apply(this.state, move);
    this.moves.push(move);
    return true;
  }

  /** Next move of the reference algorithm. Using it costs one star, once. */
  hint(): M | undefined {
    const move = this.rules.solve(this.state)[0];
    if (move !== undefined) this.hinted = true;
    return move;
  }

  stars(): Stars {
    return starsFor(this.cost, this.rules.target(this.start), this.rules.par(this.start), this.hinted);
  }
}
