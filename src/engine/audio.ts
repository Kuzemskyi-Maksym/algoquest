export type Sound = 'tap' | 'move' | 'bad' | 'hint' | 'win' | 'star';

let context: AudioContext | undefined;

/** [frequency in Hz, start in s, length in s] */
const NOTES: Record<Sound, [number, number, number][]> = {
  tap: [[520, 0, 0.05]],
  move: [[330, 0, 0.07], [440, 0.05, 0.08]],
  bad: [[190, 0, 0.12], [150, 0.09, 0.16]],
  hint: [[660, 0, 0.08], [880, 0.08, 0.12]],
  win: [[523, 0, 0.12], [659, 0.11, 0.12], [784, 0.22, 0.12], [1047, 0.33, 0.26]],
  star: [[988, 0, 0.09], [1319, 0.07, 0.16]],
};

/** Every sound is synthesised, so there are no audio files to load or license. */
export function play(sound: Sound, on: boolean): void {
  if (!on) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    const now = context.currentTime;
    for (const [freq, at, length] of NOTES[sound]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = sound === 'bad' ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(0.13, now + at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + length);
      osc.connect(gain).connect(context.destination);
      osc.start(now + at);
      osc.stop(now + at + length + 0.03);
    }
  } catch {
    // No audio device: play silently.
  }
}
