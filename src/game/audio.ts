export type MusicTrack =
  | 'title'
  | 'twilight'
  | 'cavern'
  | 'sanctum'
  | 'frost'
  | 'volcano'
  | 'temple'
  | 'temple_crypt'
  | 'meadow'
  | 'underground'
  | 'treetop'
  | 'castle'
  | 'starman'
  | 'boss'
  | 'versus'
  | 'none';

const BGM_MP3_MAP: Partial<Record<MusicTrack, string>> = {
  title: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  twilight: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  sanctum: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  frost: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  volcano: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  temple: '/assets/aistudio/Overworld_of_Hyrule_67ba3341.mp3',
  temple_crypt: '/assets/aistudio/Dungeon_Theme_34345ebf.mp3',
  cavern: '/assets/aistudio/Dungeon_Theme_34345ebf.mp3',
  meadow: '/assets/aistudio/01._Ground_Theme_5fb57c7f.mp3',
  underground: '/assets/aistudio/02._Underground_Theme_4c66bca9.mp3',
  treetop: '/assets/aistudio/03._Underwater_Theme_0d3972fd.mp3',
  castle: '/assets/aistudio/04._Castle_Theme_d7d39b12.mp3',
  starman: '/assets/aistudio/05._Invincibility_Theme_842f74e2.mp3',
};

const JINGLE_PATHS = {
  levelComplete: '/assets/aistudio/06._Level_Complete_Theme_47a5ab95.mp3',
  castleComplete: '/assets/aistudio/07._Castle_Complete_Theme_3baac6d4.mp3',
  marioDeath: '/assets/aistudio/08._Lost_A_Life_Theme_d2c867a4.mp3',
  zeldaDeath: '/assets/aistudio/Link_Dies_fda20c04.mp3',
} as const;

const SFX_PATHS = {
  kill: [
    '/assets/aistudio/kill_1_0460b1bc.mp3',
    '/assets/aistudio/kill_2_57a48271.mp3',
    '/assets/aistudio/kill_3_ca3311db.mp3',
    '/assets/aistudio/kill_4_e0495895.mp3',
    '/assets/aistudio/kill_5_13ec02f6.mp3',
  ],
  blood: [
    '/assets/aistudio/blood_splatter1_80b62ac1.mp3',
    '/assets/aistudio/blood_splatter2_927d5ca1.mp3',
    '/assets/aistudio/blood_splatter3_0460b1bc.mp3',
  ],
  swing: '/assets/aistudio/swing_dc690e7e.mp3',
  swordBlock: '/assets/aistudio/sword_block_c5853618.mp3',
  collectItem: '/assets/aistudio/Collect_Item_b7e25c36.mp3',
  smallItem: '/assets/aistudio/Small_Item_Get_b14a02ff.mp3',
  secret: '/assets/aistudio/Secret_579eda9e.mp3',
} as const;

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, Cs2: 69.3, Db2: 69.3, D2: 73.42, Ds2: 77.78, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.5, Gb2: 92.5, G2: 98.0, Gs2: 103.83, Ab2: 103.83, A2: 110.0, As2: 116.54, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, Db3: 138.59, D3: 146.83, Ds3: 155.56, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, Gb3: 185.0, G3: 196.0, Gs3: 207.65, Ab3: 207.65, A3: 220.0, As3: 233.08, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, Db4: 277.18, D4: 293.66, Ds4: 311.13, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, Gb4: 369.99, G4: 392.0, Gs4: 415.3, Ab4: 415.3, A4: 440.0, As4: 466.16, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, Db5: 554.37, D5: 587.33, Ds5: 622.25, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, Gb5: 739.99, G5: 783.99, Gs5: 830.61, Ab5: 830.61, A5: 880.0, As5: 932.33, Bb5: 932.33, B5: 987.77,
  C6: 1046.5,
};

type StepNote = string | null;

/** Drum codes: 0=rest, 1=kick, 2=snare, 3=closed hat, 4=open hat, 5=kick+hat, 6=snare+hat, 7=tom */
interface TrackSong {
  bpm: number;
  stepsPerBeat: number;
  leadType: OscillatorType;
  harmonyType: OscillatorType;
  padFilterHz: number;
  leadGain: number;
  harmonyGain: number;
  bassGain: number;
  arpGain: number;
  drumGain: number;
  lead: StepNote[];
  harmony: StepNote[];
  bass: StepNote[];
  arp: StepNote[];
  drum: number[];
}

function p(str: string): StepNote[] {
  return str
    .trim()
    .split(/\s+/)
    .map((t) => (t === '.' || t === '-' ? null : t));
}

function d(str: string): number[] {
  return str
    .trim()
    .split(/\s+/)
    .map((t) => (t === '.' ? 0 : parseInt(t, 10) || 0));
}

function cat<T>(...arrs: T[][]): T[] {
  const out: T[] = [];
  for (const a of arrs) out.push(...a);
  return out;
}

function rep<T>(arr: T[], n: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(...arr);
  return out;
}

function buildArp(chords: string[][], pattern = [0, 1, 2, 1, 0, 2, 1, 2]): StepNote[] {
  const out: StepNote[] = [];
  for (const ch of chords) {
    for (const idx of pattern) {
      out.push(ch[idx % ch.length] ?? null);
    }
  }
  return out;
}

// ============================================================================
// FULL-LENGTH MULTI-SECTION PROCEDURAL TRACKS (A -> A' -> B -> C, 64–128 STEPS)
// ============================================================================

const TRACKS: Partial<Record<Exclude<MusicTrack, 'none'>, TrackSong>> = {
  title: {
    bpm: 96,
    stepsPerBeat: 2,
    leadType: 'triangle',
    harmonyType: 'sawtooth',
    padFilterHz: 900,
    leadGain: 0.085,
    harmonyGain: 0.032,
    bassGain: 0.13,
    arpGain: 0.032,
    drumGain: 0.06,
    lead: cat(
      // A: Nocturnal ember theme
      p('D4 . F4 A4 G4 . E4 . D4 . C4 D4 E4 . . .'),
      p('F4 . A4 C5 Bb4 . A4 . G4 . F4 E4 D4 . . .'),
      // B: Rising vow
      p('A4 . Bb4 C5 D5 . C5 Bb4 A4 . G4 F4 G4 . . .'),
      p('F4 . G4 A4 Bb4 . A4 G4 F4 . E4 Cs4 D4 . . .'),
      // A': Heroic octave reprise
      p('D5 . F5 A5 G5 . E5 . D5 . C5 D5 E5 . . .'),
      p('F5 . E5 D5 C5 . Bb4 A4 G4 . F4 E4 D4 . . .')
    ),
    harmony: cat(
      p('A3 . . . . . . . Bb3 . . . A3 . . .'),
      p('A3 . . . D4 . . . C4 . . . A3 . . .'),
      p('C4 . . . F4 . . . D4 . . . Bb3 . . .'),
      p('A3 . . . D4 . . . Bb3 . . . A3 . . .'),
      p('F4 . . . C4 . . . Bb3 . . . A3 . . .'),
      p('D4 . . . G4 . . . E4 . . . D4 . . .')
    ),
    bass: cat(
      p('D2 . . D2 D2 . . . Bb2 . . . A2 . . .'),
      p('F2 . . . G2 . . . A2 . . . D2 . . .'),
      p('F2 . . . F2 . . . G2 . . . C2 . . .'),
      p('D2 . . . Bb2 . . . A2 . . . D2 . . .'),
      p('D2 . . D2 F2 . . . G2 . . . A2 . . .'),
      p('Bb2 . . . G2 . . . A2 . . . D2 . . .')
    ),
    arp: buildArp([
      ['D3', 'F3', 'A3'], ['Bb2', 'D3', 'F3'], ['A2', 'C3', 'E3'], ['D3', 'F3', 'A3'],
      ['F3', 'A3', 'C4'], ['G3', 'Bb3', 'D4'], ['A3', 'C4', 'E4'], ['D3', 'F3', 'A3'],
      ['F3', 'A3', 'C4'], ['Bb2', 'D3', 'F3'], ['G3', 'Bb3', 'D4'], ['C3', 'E3', 'G3'],
    ]),
    drum: cat(
      rep(d('1 . . . . . 3 .'), 4),
      rep(d('1 . 3 . 2 . 3 .'), 4),
      rep(d('5 . 3 . 6 . 3 .'), 4)
    ),
  },

  twilight: {
    bpm: 112,
    stepsPerBeat: 2,
    leadType: 'triangle',
    harmonyType: 'sawtooth',
    padFilterHz: 850,
    leadGain: 0.08,
    harmonyGain: 0.036,
    bassGain: 0.14,
    arpGain: 0.034,
    drumGain: 0.08,
    lead: cat(
      // A
      p('A4 . C5 B4 E4 . . . F4 . A4 G4 E4 . . .'),
      p('D4 . F4 E4 C4 . B3 . A3 . . E4 A4 . . .'),
      // B: Foggy bell tower
      p('E5 . D5 C5 B4 . G4 . A4 . B4 C5 B4 . . .'),
      p('F5 . E5 D5 C5 . A4 . B4 . Gs4 E4 A4 . . .'),
      // C: Resolve
      p('C5 . B4 A4 G4 . E4 . F4 . G4 A4 G4 . E4 .'),
      p('D4 . E4 F4 E4 . C4 . B3 . Gs3 B3 A3 . . .')
    ),
    harmony: cat(
      p('E4 . . . B3 . . . C4 . . . B3 . . .'),
      p('A3 . . . G3 . . . E3 . . . E3 . . .'),
      p('G4 . . . D4 . . . E4 . . . Gs4 . . .'),
      p('A4 . . . F4 . . . E4 . . . E4 . . .'),
      p('E4 . . . C4 . . . A3 . . . B3 . . .'),
      p('A3 . . . C4 . . . Gs3 . . . E3 . . .')
    ),
    bass: cat(
      p('A2 . . A2 A2 . . . F2 . . . E2 . . .'),
      p('D2 . . . C2 . E2 . A2 . . . E2 . . .'),
      p('C2 . . . G2 . . . A2 . . . E2 . . .'),
      p('F2 . . . D2 . . . E2 . Gs2 . A2 . . .'),
      p('A2 . . . G2 . . . F2 . . . E2 . . .'),
      p('D2 . . . F2 . . . E2 . . . A2 . . .')
    ),
    arp: buildArp([
      ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['E3', 'Gs3', 'B3'],
      ['D3', 'F3', 'A3'], ['C3', 'E3', 'G3'], ['A3', 'C4', 'E4'], ['E3', 'B3', 'E4'],
      ['C3', 'E3', 'G3'], ['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['E3', 'Gs3', 'B3'],
    ]),
    drum: cat(
      rep(d('1 . 3 . 2 . 3 .'), 4),
      rep(d('5 . 3 1 6 . 4 .'), 3),
      d('5 . 3 . 2 . 2 7')
    ),
  },

  cavern: {
    bpm: 108,
    stepsPerBeat: 2,
    leadType: 'square',
    harmonyType: 'triangle',
    padFilterHz: 1100,
    leadGain: 0.055,
    harmonyGain: 0.05,
    bassGain: 0.14,
    arpGain: 0.036,
    drumGain: 0.075,
    lead: cat(
      p('E4 . G4 . Fs4 E4 B3 . C4 . E4 G4 Fs4 . . .'),
      p('G4 . A4 . B4 A4 G4 . Fs4 . E4 D4 E4 . . .'),
      p('B4 . . G4 A4 . Fs4 . G4 . E4 Fs4 G4 . . .'),
      p('C5 . B4 A4 G4 . Fs4 . E4 . D4 Cs4 B3 . . .')
    ),
    harmony: cat(
      p('B3 . . . D4 . . . G3 . . . A3 . . .'),
      p('B3 . . . E4 . . . D4 . . . B3 . . .'),
      p('G4 . . . D4 . . . E4 . . . B3 . . .'),
      p('E4 . . . D4 . . . B3 . . . Fs3 . . .')
    ),
    bass: cat(
      p('E2 . . E2 B2 . . . C2 . . C2 D2 . . .'),
      p('E2 . . E2 G2 . . . Fs2 . B2 . E2 . . .'),
      p('E2 . . G2 D2 . . Fs2 C2 . . E2 B2 . . .'),
      p('C2 . . . D2 . . . E2 . . . B2 . . .')
    ),
    arp: buildArp([
      ['E3', 'G3', 'B3'], ['D3', 'Fs3', 'A3'], ['C3', 'E3', 'G3'], ['D3', 'Fs3', 'A3'],
      ['E3', 'G3', 'B3'], ['G3', 'B3', 'D4'], ['Fs3', 'A3', 'C4'], ['E3', 'G3', 'B3'],
    ]),
    drum: cat(
      rep(d('1 . 3 . 2 . 3 3'), 3),
      d('1 . 3 . 2 7 2 3'),
      rep(d('5 . 3 1 6 . 3 4'), 3),
      d('5 . 6 . 7 7 2 4')
    ),
  },

  sanctum: {
    bpm: 122,
    stepsPerBeat: 2,
    leadType: 'sawtooth',
    harmonyType: 'square',
    padFilterHz: 1400,
    leadGain: 0.068,
    harmonyGain: 0.036,
    bassGain: 0.14,
    arpGain: 0.038,
    drumGain: 0.095,
    lead: cat(
      p('D5 . A4 D5 F5 . E5 D5 C5 . G4 C5 E5 . . .'),
      p('F5 . E5 D5 C5 . Bb4 A4 G4 A4 Bb4 C5 D5 . . .'),
      p('A4 . D5 E5 F5 . A5 . G5 . F5 E5 D5 . . .'),
      p('Bb4 . D5 F5 G5 . F5 E5 D5 . Cs5 E5 D5 . . .')
    ),
    harmony: cat(
      p('F4 . . . A4 . . . E4 . . . G4 . . .'),
      p('A4 . . . G4 . . . E4 . . . F4 . . .'),
      p('D4 . . . A4 . . . Bb4 . . . A4 . . .'),
      p('F4 . . . Bb4 . . . A4 . . . F4 . . .')
    ),
    bass: cat(
      p('D2 . D2 . Bb2 . Bb2 . C2 . C2 . A2 . A2 .'),
      p('D2 . D2 F2 G2 . G2 . A2 . Bb2 . D2 . . .'),
      p('D2 . . D2 F2 . . F2 G2 . . G2 A2 . . A2'),
      p('Bb2 . . Bb2 G2 . . G2 A2 . Cs3 . D2 . . .')
    ),
    arp: buildArp([
      ['D3', 'F3', 'A3'], ['Bb2', 'D3', 'F3'], ['C3', 'E3', 'G3'], ['A2', 'Cs3', 'E3'],
      ['D3', 'F3', 'A3'], ['G3', 'Bb3', 'D4'], ['A3', 'Cs4', 'E4'], ['D3', 'F3', 'A3'],
    ]),
    drum: cat(
      rep(d('5 . 3 1 6 . 3 .'), 4),
      rep(d('5 3 5 3 6 . 3 4'), 3),
      d('5 3 6 7 2 7 5 4')
    ),
  },

  frost: {
    bpm: 116,
    stepsPerBeat: 2,
    leadType: 'triangle',
    harmonyType: 'square',
    padFilterHz: 1500,
    leadGain: 0.08,
    harmonyGain: 0.032,
    bassGain: 0.13,
    arpGain: 0.04,
    drumGain: 0.075,
    lead: cat(
      p('B4 . D5 Fs5 E5 . D5 B4 A4 . D5 Fs5 E5 . . .'),
      p('G5 . Fs5 E5 D5 . B4 A4 B4 . Fs4 A4 B4 . . .'),
      p('Fs5 . E5 D5 Cs5 . B4 A4 G4 . B4 D5 Cs5 . . .'),
      p('D5 . Fs5 A5 G5 . Fs5 E5 D5 . Cs5 As4 B4 . . .')
    ),
    harmony: cat(
      p('D4 . . . G4 . . . D4 . . . Cs4 . . .'),
      p('B3 . . . D4 . . . Fs4 . . . D4 . . .'),
      p('A4 . . . Fs4 . . . B3 . . . E4 . . .'),
      p('Fs4 . . . G4 . . . Fs4 . . . D4 . . .')
    ),
    bass: cat(
      p('B2 . . B2 G2 . . G2 D2 . . D2 A2 . . A2'),
      p('G2 . . G2 A2 . . A2 Fs2 . B2 . B2 . . .'),
      p('Fs2 . . Fs2 D2 . . D2 G2 . . G2 A2 . . A2'),
      p('D2 . . D2 E2 . . E2 Fs2 . Fs2 . B2 . . .')
    ),
    arp: buildArp([
      ['B3', 'D4', 'Fs4'], ['G3', 'B3', 'D4'], ['D3', 'Fs3', 'A3'], ['A2', 'Cs3', 'E3'],
      ['G3', 'B3', 'D4'], ['A3', 'Cs4', 'E4'], ['Fs3', 'A3', 'Cs4'], ['B3', 'D4', 'Fs4'],
    ]),
    drum: cat(
      rep(d('1 . 3 . 2 . 3 3'), 4),
      rep(d('5 . 3 1 6 . 4 3'), 4)
    ),
  },

  volcano: {
    bpm: 138,
    stepsPerBeat: 2,
    leadType: 'sawtooth',
    harmonyType: 'square',
    padFilterHz: 1200,
    leadGain: 0.068,
    harmonyGain: 0.036,
    bassGain: 0.15,
    arpGain: 0.036,
    drumGain: 0.105,
    lead: cat(
      p('C5 . Eb5 F5 Fs5 . F5 Eb5 C5 Bb4 G4 . Bb4 C5 Eb5 .'),
      p('F5 . G5 F5 Eb5 D5 C5 . Bb4 . G4 Bb4 C5 . . .'),
      p('G5 . Fs5 F5 Eb5 . C5 . Ab5 . G5 F5 Eb5 . . .'),
      p('D5 . Eb5 F5 G5 . F5 Eb5 D5 . B4 D5 C5 . . .')
    ),
    harmony: cat(
      p('Eb4 . . . Ab4 . . . G4 . . . F4 . . .'),
      p('Ab4 . . . G4 . . . F4 . . . Eb4 . . .'),
      p('C5 . . . G4 . . . C5 . . . Ab4 . . .'),
      p('B4 . . . G4 . . . G4 . . . G4 . . .')
    ),
    bass: cat(
      p('C2 C2 . C2 Ab2 . . . G2 G2 . G2 F2 F2 . F2'),
      p('C2 C2 . C2 Eb2 Eb2 . Eb2 G2 . G2 . C2 . . .'),
      p('C2 . C2 Eb2 F2 . F2 Ab2 G2 . G2 F2 Eb2 . . .'),
      p('G2 . G2 . G2 . Ab2 . G2 . G2 . C2 . . .')
    ),
    arp: buildArp([
      ['C3', 'Eb3', 'G3'], ['Ab2', 'C3', 'Eb3'], ['G2', 'B2', 'D3'], ['F2', 'Ab2', 'C3'],
      ['C3', 'Eb3', 'G3'], ['Eb3', 'G3', 'Bb3'], ['G3', 'B3', 'D4'], ['C3', 'Eb3', 'G3'],
    ]),
    drum: cat(
      rep(d('5 3 1 2 5 3 6 4'), 4),
      rep(d('5 5 6 3 5 3 6 7'), 3),
      d('5 5 6 6 7 7 2 4')
    ),
  },

  temple: {
    // Full heroic adventure temple theme: A -> A' -> B (soaring) -> C (turnaround)
    bpm: 132,
    stepsPerBeat: 2,
    leadType: 'square',
    harmonyType: 'sawtooth',
    padFilterHz: 1450,
    leadGain: 0.062,
    harmonyGain: 0.036,
    bassGain: 0.14,
    arpGain: 0.038,
    drumGain: 0.095,
    lead: cat(
      // A
      p('A4 . . E4 . A4 A4 B4 C5 D5 E5 . . . . .'),
      p('E5 . . F5 G5 A5 . . G5 . F5 E5 D5 . . .'),
      // A'
      p('C5 . . D5 E5 . . . D5 C5 B4 . C5 D5 E5 .'),
      p('D5 . C5 B4 A4 . . . B4 . Gs4 B4 A4 . . .'),
      // B: Sanctuary fanfare
      p('F5 . E5 D5 C5 . G4 C5 E5 . D5 C5 B4 . . .'),
      p('A4 . C5 E5 A5 . G5 F5 E5 . D5 Cs5 E5 . . .')
    ),
    harmony: cat(
      p('C4 . . . E4 . . . A4 . . . G4 . . .'),
      p('A4 . . . B4 . . . C5 . . . G4 . . .'),
      p('E4 . . . G4 . . . F4 . . . E4 . . .'),
      p('F4 . . . E4 . . . E4 . . . C4 . . .'),
      p('A4 . . . E4 . . . G4 . . . D4 . . .'),
      p('C4 . . . E4 . . . A4 . . . Gs4 . . .')
    ),
    bass: cat(
      p('A2 . E3 . A2 . E3 . A2 . E3 . G2 . D3 .'),
      p('F2 . C3 . D2 . A2 . E2 . B2 . E2 . B2 .'),
      p('C2 . G2 . E2 . B2 . D2 . A2 . A2 . E3 .'),
      p('F2 . C3 . E2 . B2 . E2 . Gs2 . A2 . E2 .'),
      p('F2 . C3 . C2 . G2 . G2 . D3 . E2 . B2 .'),
      p('A2 . E3 . F2 . C3 . E2 . A2 . E2 . . .')
    ),
    arp: buildArp([
      ['A3', 'C4', 'E4'], ['A3', 'C4', 'E4'], ['G3', 'B3', 'D4'], ['E3', 'Gs3', 'B3'],
      ['F3', 'A3', 'C4'], ['D3', 'F3', 'A3'], ['E3', 'Gs3', 'B3'], ['A3', 'C4', 'E4'],
      ['F3', 'A3', 'C4'], ['C3', 'E3', 'G3'], ['G3', 'B3', 'D4'], ['E3', 'Gs3', 'B3'],
    ]),
    drum: cat(
      rep(d('5 . 3 . 6 . 3 .'), 4),
      rep(d('5 . 3 1 6 . 4 3'), 3),
      d('5 . 3 1 6 7 2 4')
    ),
  },

  temple_crypt: {
    bpm: 102,
    stepsPerBeat: 2,
    leadType: 'triangle',
    harmonyType: 'sawtooth',
    padFilterHz: 750,
    leadGain: 0.08,
    harmonyGain: 0.032,
    bassGain: 0.13,
    arpGain: 0.03,
    drumGain: 0.055,
    lead: cat(
      p('E4 . F4 . E4 . B3 . C4 . B3 . A3 . . .'),
      p('D4 . E4 . D4 . A3 . Bb3 . A3 . G3 . . .'),
      p('A4 . Gs4 . A4 . E4 . F4 . E4 . D4 . . .'),
      p('C4 . D4 . E4 . A3 . B3 . Gs3 . A3 . . .')
    ),
    harmony: cat(
      p('A3 . . . Gs3 . . . E3 . . . E3 . . .'),
      p('F3 . . . D3 . . . E3 . . . E3 . . .'),
      p('C4 . . . B3 . . . A3 . . . F3 . . .'),
      p('E3 . . . A3 . . . Gs3 . . . E3 . . .')
    ),
    bass: cat(
      p('A2 . . . F2 . . . E2 . . . A2 . . .'),
      p('D2 . . . Bb2 . . . A2 . . . E2 . . .'),
      p('A2 . . . F2 . . . D2 . . . G2 . . .'),
      p('C2 . . . D2 . . . E2 . . . A2 . . .')
    ),
    arp: buildArp([
      ['A3', 'C4', 'E4'], ['F3', 'A3', 'C4'], ['E3', 'Gs3', 'B3'], ['A3', 'C4', 'E4'],
      ['D3', 'F3', 'A3'], ['Bb2', 'D3', 'F3'], ['A2', 'C3', 'E3'], ['E3', 'Gs3', 'B3'],
    ]),
    drum: cat(
      rep(d('. . . 3 . . 1 .'), 4),
      rep(d('1 . . 3 . . 2 .'), 4)
    ),
  },

  meadow: {
    // Full-length bouncy classic Overworld tribute! (Intro -> A -> A' -> B -> C -> Turnaround = 96 steps!)
    bpm: 192,
    stepsPerBeat: 2,
    leadType: 'square',
    harmonyType: 'triangle',
    padFilterHz: 2200,
    leadGain: 0.068,
    harmonyGain: 0.048,
    bassGain: 0.14,
    arpGain: 0.032,
    drumGain: 0.088,
    lead: cat(
      // A1
      p('E5 E5 . E5 . C5 E5 . G5 . . . G4 . . .'),
      // A2
      p('C5 . . G4 . . E4 . . A4 . B4 . Bb4 A4 .'),
      // A3
      p('G4 E5 G5 A5 . F5 G5 . E5 . C5 D5 B4 . . .'),
      // B1 (Classic second phrase!)
      p('C5 . . G4 . . E4 . . A4 . B4 . Bb4 A4 .'),
      // B2
      p('G4 E5 G5 A5 . F5 G5 . E5 . C5 D5 B4 . . .'),
      // C (Energetic sky-bounce chorus!)
      p('. . G5 Fs5 F5 Ds5 . E5 . Gs4 A4 C5 . A4 C5 D5')
    ),
    harmony: cat(
      p('Fs4 Fs4 . Fs4 . Fs4 Fs4 . B4 . . . G3 . . .'),
      p('G4 . . E4 . . C4 . . F4 . G4 . Fs4 F4 .'),
      p('E4 G4 B4 C5 . A4 B4 . G4 . E4 F4 D4 . . .'),
      p('G4 . . E4 . . C4 . . F4 . G4 . Fs4 F4 .'),
      p('E4 G4 B4 C5 . A4 B4 . G4 . E4 F4 D4 . . .'),
      p('. . E5 Eb5 D5 B4 . C5 . E4 F4 G4 . E4 G4 B4')
    ),
    bass: cat(
      p('D3 D3 . D3 . D3 D3 . G2 . . . G2 . . .'),
      p('G2 . . E2 . . C2 . . F2 . G2 . Fs2 F2 .'),
      p('E2 C3 G2 F2 . F2 G2 . C3 . G2 F2 G2 . . .'),
      p('G2 . . E2 . . C2 . . F2 . G2 . Fs2 F2 .'),
      p('E2 C3 G2 F2 . F2 G2 . C3 . G2 F2 G2 . . .'),
      p('C3 . . G2 . . C3 . F2 . . C3 . . F2 .')
    ),
    arp: buildArp([
      ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['F3', 'A3', 'C4'],
      ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['F3', 'A3', 'C4'],
      ['C4', 'E4', 'G4'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['F3', 'A3', 'C4'],
    ]),
    drum: cat(
      rep(d('5 . 3 . 6 . 3 .'), 4),
      rep(d('5 . 3 1 6 . 3 4'), 4),
      rep(d('5 . 3 . 6 . 3 .'), 3),
      d('5 . 6 . 7 2 5 4')
    ),
  },

  underground: {
    // Full subterranean groove: Main octave riff -> Answer -> Low tension bridge -> Reprise (64 steps)
    bpm: 168,
    stepsPerBeat: 2,
    leadType: 'triangle',
    harmonyType: 'square',
    padFilterHz: 950,
    leadGain: 0.095,
    harmonyGain: 0.03,
    bassGain: 0.14,
    arpGain: 0.025,
    drumGain: 0.075,
    lead: cat(
      p('C4 C5 A3 A4 Bb3 Bb4 . . . . . . C4 C5 A3 A4'),
      p('Bb3 Bb4 . . . . . . F3 F4 D3 D4 Eb3 Eb4 . .'),
      p('F3 F4 D3 D4 Eb3 Eb4 . . . Eb4 D4 Cs4 C4 . . .'),
      p('C4 Cs4 D4 Eb4 E4 F4 Fs4 G4 . Ab4 G4 . C4 . . .')
    ),
    harmony: cat(
      p('. . . . . . . . G3 . . . . . . .'),
      p('. . . . . . . . . . . . A3 . . .'),
      p('. . . . . . . . G3 . Fs3 . F3 . . .'),
      p('E3 . F3 . Fs3 . G3 . . F3 E3 . E3 . . .')
    ),
    bass: cat(
      p('C2 C3 A2 A3 Bb2 Bb3 . . . . . . C2 C3 A2 A3'),
      p('Bb2 Bb3 . . . . . . F2 F3 D2 D3 Eb2 Eb3 . .'),
      p('F2 F3 D2 D3 Eb2 Eb3 . . . Eb3 D3 Cs3 C3 . . .'),
      p('C2 . C3 . G2 . G2 . Bb2 . B2 . C2 . . .')
    ),
    arp: buildArp([
      ['C3', 'Eb3', 'G3'], ['Bb2', 'D3', 'F3'], ['F3', 'Ab3', 'C4'], ['Eb3', 'G3', 'Bb3'],
      ['F3', 'Ab3', 'C4'], ['Eb3', 'G3', 'Bb3'], ['G2', 'B2', 'D3'], ['C3', 'Eb3', 'G3'],
    ]),
    drum: cat(
      rep(d('. . 3 . 1 . . .'), 4),
      rep(d('1 . 3 . 2 . 3 .'), 4)
    ),
  },

  treetop: {
    // Full brisk athletic canopy theme (64 steps)
    bpm: 176,
    stepsPerBeat: 2,
    leadType: 'square',
    harmonyType: 'triangle',
    padFilterHz: 2000,
    leadGain: 0.065,
    harmonyGain: 0.044,
    bassGain: 0.135,
    arpGain: 0.036,
    drumGain: 0.088,
    lead: cat(
      p('G4 B4 D5 . C5 B4 A4 . G4 . E5 D5 B4 . . .'),
      p('A4 C5 E5 . D5 C5 B4 . A4 . D5 Fs5 G5 . . .'),
      p('B4 D5 G5 . Fs5 E5 D5 . C5 E5 A5 . G5 Fs5 E5 .'),
      p('D5 . Fs5 A5 G5 . D5 B4 A4 . B4 D5 G5 . . .')
    ),
    harmony: cat(
      p('B3 D4 G4 . E4 D4 C4 . B3 . G4 Fs4 D4 . . .'),
      p('C4 E4 G4 . Fs4 E4 D4 . C4 . Fs4 A4 B4 . . .'),
      p('D4 G4 B4 . A4 G4 Fs4 . E4 G4 C5 . B4 A4 G4 .'),
      p('Fs4 . A4 C5 B4 . G4 D4 C4 . D4 Fs4 B4 . . .')
    ),
    bass: cat(
      p('G2 . D3 . G2 . D3 . E2 . B2 . G2 . D3 .'),
      p('C2 . G2 . A2 . E2 . D2 . A2 . G2 . D3 .'),
      p('G2 . D3 . B2 . Fs3 . C2 . G2 . A2 . E3 .'),
      p('D2 . A2 . G2 . D3 . D2 . A2 . G2 . . .')
    ),
    arp: buildArp([
      ['G3', 'B3', 'D4'], ['E3', 'G3', 'B3'], ['C3', 'E3', 'G3'], ['D3', 'Fs3', 'A3'],
      ['G3', 'B3', 'D4'], ['C3', 'E3', 'G3'], ['D3', 'Fs3', 'A3'], ['G3', 'B3', 'D4'],
    ]),
    drum: cat(
      rep(d('5 . 3 . 6 . 3 .'), 4),
      rep(d('5 . 3 1 6 . 4 3'), 3),
      d('5 3 6 7 2 7 5 4')
    ),
  },

  castle: {
    // Full ominous chromatic fortress march (64 steps)
    bpm: 170,
    stepsPerBeat: 2,
    leadType: 'sawtooth',
    harmonyType: 'square',
    padFilterHz: 1150,
    leadGain: 0.068,
    harmonyGain: 0.036,
    bassGain: 0.145,
    arpGain: 0.034,
    drumGain: 0.1,
    lead: cat(
      p('C4 Cs4 D4 Cs4 C4 B3 Bb3 B3 C4 Cs4 D4 Eb4 E4 . . .'),
      p('D4 Eb4 E4 Eb4 D4 Cs4 C4 Cs4 D4 F4 E4 Eb4 D4 . G3 .'),
      p('G4 Fs4 F4 Fs4 G4 Ab4 A4 Ab4 G4 Fs4 F4 E4 Eb4 . . .'),
      p('D4 . G4 . F4 E4 Eb4 D4 Cs4 D4 Eb4 E4 F4 . G4 .')
    ),
    harmony: cat(
      p('G3 . . . Fs3 . . . G3 . . . B3 . . .'),
      p('A3 . . . Ab3 . . . A3 . . . D3 . . .'),
      p('D4 . . . Eb4 . . . D4 . . . B3 . . .'),
      p('B3 . . . C4 . . . Bb3 . . . B3 . . .')
    ),
    bass: cat(
      p('G2 Ab2 A2 Ab2 G2 Fs2 F2 Fs2 G2 Ab2 A2 Bb2 B2 . . .'),
      p('A2 Bb2 B2 Bb2 A2 Ab2 G2 Ab2 A2 C3 B2 Bb2 A2 . D2 .'),
      p('G2 . Fs2 . G2 . Ab2 . G2 . F2 . E2 . . .'),
      p('D2 . G2 . F2 . E2 . Eb2 . D2 . G2 . . .')
    ),
    arp: buildArp([
      ['G3', 'B3', 'D4'], ['Fs3', 'As3', 'Cs4'], ['G3', 'B3', 'D4'], ['B3', 'D4', 'F4'],
      ['A3', 'Cs4', 'E4'], ['Ab3', 'C4', 'Eb4'], ['A3', 'Cs4', 'E4'], ['D3', 'Fs3', 'A3'],
    ]),
    drum: cat(
      rep(d('5 . 6 . 5 . 6 3'), 3),
      d('5 . 6 . 7 7 2 2'),
      rep(d('5 3 6 3 5 5 6 4'), 3),
      d('5 5 6 6 7 2 5 4')
    ),
  },

  boss: {
    // Full dramatic 96-step Boss Symphony!
    bpm: 162,
    stepsPerBeat: 2,
    leadType: 'sawtooth',
    harmonyType: 'square',
    padFilterHz: 1700,
    leadGain: 0.072,
    harmonyGain: 0.04,
    bassGain: 0.155,
    arpGain: 0.04,
    drumGain: 0.11,
    lead: cat(
      // A: Relentless charge
      p('E4 E4 G4 A4 Bb4 . A4 G4 E4 E4 B4 A4 G4 Fs4 E4 .'),
      p('C5 B4 A4 G4 A4 . B4 . E5 . D5 B4 E4 . G4 Fs4'),
      // B: Choir-like soaring climb
      p('E5 . . D5 C5 . B4 A4 B4 . . G4 A4 . B4 .'),
      p('C5 . D5 E5 F5 . E5 D5 E5 . . . Ds5 . E5 .'),
      // C: Double-time climax
      p('G5 Fs5 E5 B4 C5 B4 A4 E4 F5 E5 D5 A4 B4 . E5 .'),
      p('A5 G5 Fs5 E5 D5 C5 B4 A4 B4 . Cs5 Ds5 E5 . . .')
    ),
    harmony: cat(
      p('B3 . . . D4 . . . E4 . . . B3 . . .'),
      p('E4 . . . Fs4 . . . G4 . . . B3 . . .'),
      p('G4 . . . E4 . . . Fs4 . . . D4 . . .'),
      p('E4 . . . A4 . . . B4 . . . Fs4 . . .'),
      p('B4 . . . A4 . . . G4 . . . Fs4 . . .'),
      p('C5 . . . A4 . . . Fs4 . . . G4 . . .')
    ),
    bass: cat(
      p('E2 E2 E2 . E2 E2 G2 Fs2 E2 E2 E2 . C2 C2 D2 D2'),
      p('C2 C2 C2 . D2 D2 D2 . B2 B2 C2 D2 E2 . B2 E2'),
      p('C2 . C2 . A2 . A2 . B2 . B2 . E2 . G2 .'),
      p('A2 . A2 . F2 . G2 . B2 . B2 . B2 . E2 .'),
      p('E2 E2 G2 E2 A2 A2 C3 A2 D2 D2 F2 D2 E2 . B2 .'),
      p('C2 C2 E2 C2 D2 D2 Fs2 D2 B2 . B2 . E2 . . .')
    ),
    arp: buildArp([
      ['E3', 'G3', 'B3'], ['E3', 'G3', 'B3'], ['C3', 'E3', 'G3'], ['D3', 'Fs3', 'A3'],
      ['C3', 'E3', 'G3'], ['D3', 'Fs3', 'A3'], ['B2', 'Ds3', 'Fs3'], ['E3', 'G3', 'B3'],
      ['E3', 'G3', 'B3'], ['A2', 'C3', 'E3'], ['D3', 'F3', 'A3'], ['B2', 'Ds3', 'Fs3'],
    ]),
    drum: cat(
      rep(d('5 3 6 3 5 5 6 4'), 4),
      rep(d('5 3 6 1 5 3 6 4'), 3),
      d('5 5 6 6 7 7 2 4'),
      rep(d('5 3 6 3 5 5 6 3'), 3),
      d('5 5 6 7 7 2 2 4')
    ),
  },

  versus: {
    // High-adrenaline arcade fighting tournament anthem (64 steps)
    bpm: 158,
    stepsPerBeat: 2,
    leadType: 'square',
    harmonyType: 'sawtooth',
    padFilterHz: 1900,
    leadGain: 0.068,
    harmonyGain: 0.042,
    bassGain: 0.15,
    arpGain: 0.04,
    drumGain: 0.11,
    lead: cat(
      p('A4 . C5 D5 E5 . D5 C5 B4 . G4 B4 D5 . . .'),
      p('C5 . D5 E5 F5 . E5 D5 E5 . Gs5 . A5 . . .'),
      p('A5 . G5 F5 E5 . C5 E5 D5 . F5 A5 G5 . . .'),
      p('F5 E5 D5 C5 B4 . D5 F5 E5 . B4 Gs4 A4 . . .')
    ),
    harmony: cat(
      p('E4 . . . A4 . . . D4 . . . G4 . . .'),
      p('E4 . . . A4 . . . Gs4 . . . A4 . . .'),
      p('C5 . . . G4 . . . F4 . . . B4 . . .'),
      p('A4 . . . F4 . . . Gs4 . . . E4 . . .')
    ),
    bass: cat(
      p('A2 A2 . A2 C3 . C3 . G2 G2 . G2 B2 . B2 .'),
      p('A2 A2 . A2 F2 . F2 . E2 . Gs2 . A2 . E2 .'),
      p('A2 . E3 . C3 . G3 . D3 . A3 . G2 . D3 .'),
      p('F2 . C3 . D2 . A2 . E2 . B2 . A2 . . .')
    ),
    arp: buildArp([
      ['A3', 'C4', 'E4'], ['G3', 'B3', 'D4'], ['F3', 'A3', 'C4'], ['E3', 'Gs3', 'B3'],
      ['A3', 'C4', 'E4'], ['D3', 'F3', 'A3'], ['G3', 'B3', 'D4'], ['E3', 'Gs3', 'B3'],
    ]),
    drum: cat(
      rep(d('5 3 6 3 5 1 6 4'), 3),
      d('5 3 6 7 2 7 6 4'),
      rep(d('5 5 6 3 5 3 6 4'), 3),
      d('5 5 6 6 7 7 2 4')
    ),
  },
};

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private volume = 0.7;
  private currentTrack: MusicTrack = 'none';
  private stepIndex = 0;
  private nextNoteTime = 0;
  private schedulerTimer: number | null = null;
  private coinPitchStreak = 0;
  private lastCoinTime = 0;
  private unlocked = false;

  // Uploaded MP3 streaming/decoded BGM + pre-decoded SFX buffers
  private bgmAudio: HTMLAudioElement | null = null;
  private bgmUrl: string | null = null;
  private bgmBufferMap = new Map<string, AudioBuffer>();
  private bgmLoading = new Set<string>();
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGainNode: GainNode | null = null;
  private bgmStartTime = 0;
  private bgmPauseOffset = 0;
  private bgmPaused = false;
  private jingleAudio: HTMLAudioElement | null = null;
  private jinglePaused = false;
  private sfxBuffers = new Map<string, AudioBuffer>();
  private sfxLoading = new Set<string>();
  private sfxPreloaded = false;

  constructor(muted = false, volume = 0.7) {
    this.muted = muted;
    this.volume = volume;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * 0.48;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.88;
      this.musicGain.connect(this.masterGain);

      // Pre-generate 1s white-noise buffer for zero-alloc crisp percussion!
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.unlocked = true;
    this.preloadSfx();
    if (this.currentTrack !== 'none' && !this.jingleAudio) {
      const mp3 = BGM_MP3_MAP[this.currentTrack];
      if (mp3) {
        this.startMp3Bgm(mp3);
      } else if (this.schedulerTimer === null) {
        this.startLoop();
      }
    }
  }

  private preloadSfx(): void {
    if (this.sfxPreloaded || !this.ctx) return;
    this.sfxPreloaded = true;
    const urls = [
      ...SFX_PATHS.kill,
      ...SFX_PATHS.blood,
      SFX_PATHS.swing,
      SFX_PATHS.swordBlock,
      SFX_PATHS.collectItem,
      SFX_PATHS.smallItem,
      SFX_PATHS.secret,
    ];
    for (const url of urls) {
      void this.loadSfxBuffer(url);
    }
  }

  private async loadSfxBuffer(url: string): Promise<void> {
    if (!this.ctx || this.sfxBuffers.has(url) || this.sfxLoading.has(url)) return;
    this.sfxLoading.add(url);
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      if (!this.ctx) return;
      const decoded = await this.ctx.decodeAudioData(arr);
      this.sfxBuffers.set(url, decoded);
    } catch {
      // silent fallback
    } finally {
      this.sfxLoading.delete(url);
    }
  }

  private playBuffer(url: string, gainVal = 0.85, rate = 1.0): boolean {
    if (!this.ctx || !this.masterGain || this.muted) return false;
    const buf = this.sfxBuffers.get(url);
    if (!buf) {
      void this.loadSfxBuffer(url);
      return false;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(this.masterGain);
    src.start(this.ctx.currentTime);
    return true;
  }

  /**
   * Trims leading/trailing near-silence from MP3 encoder padding so looping BGMs
   * repeat seamlessly at constant volume with zero fade-out or silent gap.
   */
  private detectLoopPoints(buf: AudioBuffer): { start: number; end: number } {
    const ch0 = buf.getChannelData(0);
    const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
    const len = ch0.length;
    const threshold = 0.004;
    let startIdx = 0;
    let endIdx = len - 1;
    while (startIdx < len - 1 && Math.abs(ch0[startIdx]) < threshold && Math.abs(ch1[startIdx]) < threshold) {
      startIdx++;
    }
    while (endIdx > startIdx + 100 && Math.abs(ch0[endIdx]) < threshold && Math.abs(ch1[endIdx]) < threshold) {
      endIdx--;
    }
    // Keep a tiny safety margin and avoid trimming real intros on long tracks
    const start = Math.max(0, startIdx / buf.sampleRate);
    const end = Math.min(buf.duration, Math.max(start + 1.0, (endIdx + 1) / buf.sampleRate));
    return { start, end };
  }

  private async loadBgmBuffer(url: string): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    const existing = this.bgmBufferMap.get(url);
    if (existing) return existing;
    if (this.bgmLoading.has(url)) return null;
    this.bgmLoading.add(url);
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      if (!this.ctx) return null;
      const decoded = await this.ctx.decodeAudioData(arr);
      this.bgmBufferMap.set(url, decoded);
      // If this URL is still active & not paused/jingle, switch to gapless Web Audio loop!
      if (this.bgmUrl === url && !this.bgmPaused && !this.jingleAudio && !this.muted) {
        this.startBufferBgm(url, decoded, this.bgmAudio ? this.bgmAudio.currentTime : 0);
      }
      return decoded;
    } catch {
      return null;
    } finally {
      this.bgmLoading.delete(url);
    }
  }

  private startBufferBgm(url: string, buf: AudioBuffer, offsetSec = 0): void {
    if (!this.ctx || !this.masterGain) return;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmAudio = null;
    }
    this.stopBufferSource();
    const { start, end } = this.detectLoopPoints(buf);
    const span = Math.max(0.5, end - start);
    const safeOffset = start + (((offsetSec - start) % span) + span) % span;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = start;
    src.loopEnd = end;
    const g = this.ctx.createGain();
    g.gain.value = 0.86;
    src.connect(g);
    g.connect(this.masterGain);
    src.start(this.ctx.currentTime, safeOffset);

    this.bgmSource = src;
    this.bgmGainNode = g;
    this.bgmUrl = url;
    this.bgmStartTime = this.ctx.currentTime - (safeOffset - start);
  }

  private stopBufferSource(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
        this.bgmSource.disconnect();
      } catch {
        // ignore
      }
      this.bgmSource = null;
    }
    if (this.bgmGainNode) {
      try {
        this.bgmGainNode.disconnect();
      } catch {
        // ignore
      }
      this.bgmGainNode = null;
    }
  }

  private startMp3Bgm(url: string): void {
    if (this.bgmPaused) {
      this.bgmUrl = url;
      return;
    }
    if (this.bgmUrl === url && (this.bgmSource || (this.bgmAudio && !this.bgmAudio.paused))) {
      if (this.bgmAudio) this.bgmAudio.volume = this.muted ? 0 : this.volume * 0.42;
      return;
    }
    this.stopMp3Bgm();
    this.bgmUrl = url;
    const cached = this.bgmBufferMap.get(url);
    if (cached && this.ctx && !this.muted) {
      this.startBufferBgm(url, cached, 0);
      return;
    }
    // Kick off Web Audio buffer decode for seamless gapless loop with zero fade-out
    if (this.ctx) {
      void this.loadBgmBuffer(url);
    }
    // Fallback immediate playback while buffer decodes
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = this.muted ? 0 : this.volume * 0.42;
    this.bgmAudio = audio;
    if (!this.muted) {
      audio.play().catch(() => {});
    }
  }

  private stopMp3Bgm(): void {
    this.stopBufferSource();
    this.bgmPauseOffset = 0;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.bgmAudio = null;
    }
    this.bgmUrl = null;
  }

  private stopJingle(): void {
    this.jinglePaused = false;
    if (this.jingleAudio) {
      try {
        this.jingleAudio.onended = null;
        this.jingleAudio.pause();
        this.jingleAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.jingleAudio = null;
    }
  }

  private playJingle(url: string, pauseBgm = true, onEnded?: () => void): void {
    this.stopJingle();
    if (pauseBgm) {
      this.stopLoop();
      this.stopBufferSource();
      if (this.bgmAudio) {
        try {
          this.bgmAudio.pause();
        } catch {
          // ignore
        }
      }
    }
    if (this.muted) {
      if (onEnded) {
        window.setTimeout(onEnded, 1200);
      }
      return;
    }
    const audio = new Audio(url);
    audio.volume = this.volume * 0.68;
    this.jingleAudio = audio;
    let fired = false;
    const finish = () => {
      if (fired) return;
      fired = true;
      if (this.jingleAudio === audio) this.jingleAudio = null;
      if (onEnded) onEnded();
    };
    audio.onended = finish;
    audio.play().catch(() => {
      window.setTimeout(finish, 1800);
    });
  }

  public pauseBgm(): void {
    this.bgmPaused = true;
    this.stopLoop();
    if (this.bgmSource && this.ctx && this.bgmUrl) {
      const buf = this.bgmBufferMap.get(this.bgmUrl);
      if (buf) {
        const { start, end } = this.detectLoopPoints(buf);
        const span = Math.max(0.5, end - start);
        const elapsed = this.ctx.currentTime - this.bgmStartTime;
        this.bgmPauseOffset = start + (((elapsed) % span) + span) % span;
      }
      this.stopBufferSource();
    }
    if (this.bgmAudio && !this.bgmAudio.paused) {
      try {
        this.bgmAudio.pause();
      } catch {
        // ignore
      }
    }
    if (this.jingleAudio && !this.jingleAudio.paused) {
      this.jinglePaused = true;
      try {
        this.jingleAudio.pause();
      } catch {
        // ignore
      }
    }
  }

  public resumeBgm(): void {
    this.bgmPaused = false;
    if (this.jingleAudio && this.jinglePaused && !this.muted) {
      this.jinglePaused = false;
      this.jingleAudio.play().catch(() => {});
      return;
    }
    if (this.muted || this.jingleAudio || this.currentTrack === 'none' || !this.unlocked) return;
    const mp3 = BGM_MP3_MAP[this.currentTrack];
    if (mp3) {
      const cached = this.bgmBufferMap.get(mp3);
      if (cached && this.ctx) {
        this.startBufferBgm(mp3, cached, this.bgmPauseOffset);
      } else if (this.bgmAudio) {
        this.bgmAudio.volume = this.volume * 0.42;
        this.bgmAudio.play().catch(() => {});
      } else {
        this.startMp3Bgm(mp3);
      }
    } else if (this.schedulerTimer === null) {
      this.startLoop();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume * 0.48, this.ctx.currentTime, 0.04);
    }
    if (muted) {
      if (this.bgmAudio) this.bgmAudio.pause();
      if (this.jingleAudio) this.jingleAudio.pause();
      this.stopBufferSource();
    } else if (!this.bgmPaused) {
      if (this.jingleAudio) {
        this.jingleAudio.play().catch(() => {});
      } else if (this.currentTrack !== 'none' && this.unlocked) {
        const mp3 = BGM_MP3_MAP[this.currentTrack];
        if (mp3) this.startMp3Bgm(mp3);
        else if (this.schedulerTimer === null) this.startLoop();
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setTrack(track: MusicTrack): void {
    this.stopJingle();
    if (this.currentTrack === track) {
      if (track !== 'none' && this.unlocked && !this.bgmPaused) {
        const mp3 = BGM_MP3_MAP[track];
        if (mp3) this.startMp3Bgm(mp3);
        else if (this.schedulerTimer === null) this.startLoop();
      }
      return;
    }
    this.currentTrack = track;
    this.stepIndex = 0;
    this.bgmPauseOffset = 0;
    this.stopLoop();
    const mp3 = track === 'none' ? undefined : BGM_MP3_MAP[track];
    if (mp3) {
      this.stopMp3Bgm();
      this.bgmUrl = mp3;
      if (this.unlocked && !this.bgmPaused) this.startMp3Bgm(mp3);
    } else {
      this.stopMp3Bgm();
      if (track !== 'none' && this.unlocked && !this.bgmPaused) {
        this.startLoop();
      }
    }
  }

  public playStageClear(isCastle = false, onEnded?: () => void): void {
    this.playJingle(isCastle ? JINGLE_PATHS.castleComplete : JINGLE_PATHS.levelComplete, true, onEnded);
  }

  public playPlayerDeath(isMario = false): void {
    this.playJingle(isMario ? JINGLE_PATHS.marioDeath : JINGLE_PATHS.zeldaDeath, true);
  }

  private stopLoop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  /**
   * Lookahead Web Audio clock scheduler (rock-solid groove, zero JS jitter).
   */
  private startLoop(): void {
    if (this.currentTrack === 'none' || !this.ctx) return;
    const song = TRACKS[this.currentTrack];
    if (!song) return;
    const stepDur = 60 / song.bpm / song.stepsPerBeat;
    this.nextNoteTime = Math.max(this.ctx.currentTime + 0.04, this.nextNoteTime);

    this.schedulerTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') {
        if (this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.06;
        return;
      }
      const lookahead = 0.14;
      while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
        this.scheduleStep(song, this.stepIndex, this.nextNoteTime, stepDur);
        this.nextNoteTime += stepDur;
        this.stepIndex = (this.stepIndex + 1) % song.lead.length;
      }
    }, 28);
  }

  private scheduleStep(song: TrackSong, idx: number, t: number, stepDur: number): void {
    const lead = song.lead[idx % song.lead.length];
    const harm = song.harmony[idx % song.harmony.length];
    const bass = song.bass[idx % song.bass.length];
    const arp = song.arp[idx % song.arp.length];
    const drum = song.drum[idx % song.drum.length];

    if (lead && NOTE_FREQ[lead]) {
      // Sustain slightly into rests for expressive musical phrasing!
      let hold = 1;
      while (hold < 4 && !song.lead[(idx + hold) % song.lead.length]) hold++;
      const dur = stepDur * Math.min(hold * 0.92, 2.2);
      this.synthNote(NOTE_FREQ[lead], dur, song.leadType, song.leadGain, t, song.leadType === 'sawtooth' ? 1950 : 2800, hold >= 3);
    }
    if (harm && NOTE_FREQ[harm]) {
      this.synthNote(NOTE_FREQ[harm], stepDur * 2.6, song.harmonyType, song.harmonyGain, t, song.padFilterHz, false);
    }
    if (bass && NOTE_FREQ[bass]) {
      this.synthNote(NOTE_FREQ[bass], stepDur * 1.45, 'triangle', song.bassGain, t, 520, false);
    }
    if (arp && NOTE_FREQ[arp]) {
      this.synthNote(NOTE_FREQ[arp], stepDur * 0.48, 'square', song.arpGain, t, 1700, false);
    }

    const dg = song.drumGain;
    if (drum === 1 || drum === 5) this.kick(t, dg * 1.45, true);
    if (drum === 2 || drum === 6) this.snare(t, dg * 0.85, true);
    if (drum === 3 || drum === 5 || drum === 6) this.hihat(t, 0.028, dg * 0.36, true);
    if (drum === 4) this.hihat(t, 0.095, dg * 0.42, true);
    if (drum === 7) this.tom(t, dg * 0.95);
  }

  private synthNote(
    freq: number,
    dur: number,
    type: OscillatorType,
    gainVal: number,
    start: number,
    filterHz: number,
    vibrato: boolean
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    // Subtle pitch vibrato on sustained lead notes
    let lfo: OscillatorNode | null = null;
    if (vibrato) {
      lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 5.4;
      lfoGain.gain.value = freq * 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(start + 0.08);
      lfo.stop(start + dur + 0.03);
    }

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(filterHz, start);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainVal, start + 0.012);
    g.gain.setValueAtTime(gainVal * 0.78, start + Math.min(dur * 0.4, 0.08));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  private kick(start: number, vol: number, toMusic = false): void {
    if (!this.ctx || !this.masterGain) return;
    const dest = toMusic && this.musicGain ? this.musicGain : this.masterGain;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, start);
    osc.frequency.exponentialRampToValueAtTime(38, start + 0.11);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
    osc.connect(g);
    g.connect(dest);
    osc.start(start);
    osc.stop(start + 0.15);
  }

  private snare(start: number, vol: number, toMusic = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const dest = toMusic && this.musicGain ? this.musicGain : this.masterGain;
    // Noise crack
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1850;
    f.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + 0.12);
    // Body pop
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, start);
    osc.frequency.exponentialRampToValueAtTime(110, start + 0.05);
    og.gain.setValueAtTime(vol * 0.55, start);
    og.gain.exponentialRampToValueAtTime(0.0001, start + 0.06);
    osc.connect(og);
    og.connect(dest);
    osc.start(start);
    osc.stop(start + 0.07);
  }

  private hihat(start: number, dur: number, vol: number, toMusic = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const dest = toMusic && this.musicGain ? this.musicGain : this.masterGain;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7200;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.01);
  }

  private tom(start: number, vol: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, start);
    osc.frequency.exponentialRampToValueAtTime(82, start + 0.09);
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + 0.12);
  }

  private tone(freq: number, dur: number, type: OscillatorType, gainVal: number, start: number, filterHz?: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainVal, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    if (filterHz) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterHz, start);
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, vol: number, freq: number): void {
    if (!this.ctx || !this.masterGain) return;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(start);
  }

  public sfxSwing(comboStep: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const rates = [1.0, 1.08, 0.9];
    if (this.playBuffer(SFX_PATHS.swing, 0.9, rates[comboStep] ?? 1.0)) return;
    const now = this.ctx.currentTime;
    const pitches = [340, 420, 240];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = pitches[comboStep] ?? 340;
    osc.frequency.setValueAtTime(base * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.4, now + 0.11);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
    this.noise(now, 0.08, 0.07, 1800);
  }

  public sfxKill(): void {
    const idx = Math.floor(Math.random() * SFX_PATHS.kill.length);
    this.playBuffer(SFX_PATHS.kill[idx], 1.05, 0.95 + Math.random() * 0.1);
  }

  public sfxBloodSplatter(): void {
    const idx = Math.floor(Math.random() * SFX_PATHS.blood.length);
    this.playBuffer(SFX_PATHS.blood[idx], 0.95, 0.92 + Math.random() * 0.16);
  }

  public sfxSwordBlock(): void {
    if (this.playBuffer(SFX_PATHS.swordBlock, 1.05, 0.97 + Math.random() * 0.06)) return;
    this.sfxParry();
  }

  public sfxCollectItem(): void {
    if (this.playBuffer(SFX_PATHS.collectItem, 0.95)) return;
    this.sfx1Up();
  }

  public sfxSmallItemGet(): void {
    if (this.playBuffer(SFX_PATHS.smallItem, 0.9)) return;
    this.sfxCoin();
  }

  public sfxSecret(): void {
    if (this.playBuffer(SFX_PATHS.secret, 0.95)) return;
    this.sfxPuzzleSolved();
  }

  public sfxHit(crit = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.kick(now, crit ? 0.34 : 0.24);
    this.noise(now, 0.07, crit ? 0.16 : 0.1, crit ? 900 : 1200);
    if (crit) {
      this.tone(880, 0.14, 'triangle', 0.18, now);
      this.tone(1320, 0.18, 'sine', 0.14, now + 0.03);
    }
  }

  public sfxParry(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(987.77, 0.18, 'triangle', 0.2, now);
    this.tone(1479.98, 0.28, 'sine', 0.16, now + 0.03);
    this.noise(now, 0.08, 0.12, 3200);
  }

  public sfxBreak(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.noise(now, 0.14, 0.18, 600);
    this.tone(160, 0.12, 'square', 0.1, now);
    this.tone(110, 0.15, 'triangle', 0.12, now + 0.04);
  }

  public sfxCoin(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.7) {
      this.coinPitchStreak = Math.min(8, this.coinPitchStreak + 1);
    } else {
      this.coinPitchStreak = 0;
    }
    this.lastCoinTime = now;
    const pitch = 780 * Math.pow(1.06, this.coinPitchStreak);
    this.tone(pitch, 0.07, 'sine', 0.12, now);
    this.tone(pitch * 1.498, 0.13, 'sine', 0.11, now + 0.055);
  }

  public sfxJump(doubleJump = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const startF = doubleJump ? 320 : 210;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.1, now + 0.11);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public sfxLand(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.kick(this.ctx.currentTime, 0.09);
  }

  public sfxDash(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.noise(now, 0.12, 0.11, 2200);
    this.tone(280, 0.1, 'sine', 0.09, now);
  }

  public sfxSkill(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(220, 0.25, 'sawtooth', 0.14, now, 1800);
    this.tone(440, 0.28, 'triangle', 0.13, now + 0.04);
    this.tone(660, 0.32, 'sine', 0.1, now + 0.08);
    this.noise(now, 0.22, 0.14, 1400);
  }

  public sfxHurt(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(180, 0.14, 'sawtooth', 0.18, now, 700);
    this.tone(110, 0.2, 'square', 0.12, now + 0.04, 500);
  }

  public sfxPotion(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(523.25, 0.12, 'sine', 0.14, now);
    this.tone(659.25, 0.14, 'sine', 0.14, now + 0.08);
    this.tone(783.99, 0.22, 'sine', 0.15, now + 0.16);
  }

  public sfxBossRoar(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(92, 0.55, 'sawtooth', 0.22, now, 420);
    this.tone(138, 0.5, 'square', 0.13, now + 0.04, 380);
    this.noise(now, 0.45, 0.18, 320);
  }

  public sfxTelegraph(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(620, 0.08, 'triangle', 0.09, now);
  }

  public sfxVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.32, 'triangle', 0.16, now + i * 0.11));
  }

  public sfxEquip(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(440, 0.08, 'triangle', 0.13, now);
    this.tone(660, 0.14, 'triangle', 0.13, now + 0.06);
  }

  public sfxCheckpoint(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(392, 0.16, 'triangle', 0.12, now);
    this.tone(523.25, 0.18, 'triangle', 0.12, now + 0.1);
    this.tone(659.25, 0.32, 'sine', 0.13, now + 0.2);
  }

  public sfxBoomerang(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(520, 0.08, 'triangle', 0.12, now);
    this.tone(720, 0.09, 'triangle', 0.1, now + 0.06);
  }

  public sfxBombExplode(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.kick(now, 0.4);
    this.noise(now, 0.38, 0.28, 220);
    this.tone(95, 0.3, 'sawtooth', 0.16, now, 320);
  }

  public sfxPuzzleSolved(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 554.37, 493.88, 369.99, 440, 587.33, 659.25, 880];
    notes.forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.13, now + i * 0.075));
  }

  public sfxDoor(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(180, 0.14, 'square', 0.08, now, 420);
    this.tone(130, 0.18, 'triangle', 0.11, now + 0.06);
  }

  public sfxStomp(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(240, 0.08, 'square', 0.14, now, 900);
    this.tone(520, 0.09, 'triangle', 0.12, now + 0.04);
  }

  public sfxShellKick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.kick(now, 0.25);
    this.tone(420, 0.09, 'square', 0.1, now, 1200);
  }

  public sfxBump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(175, 0.09, 'square', 0.11, now, 520);
    this.tone(110, 0.08, 'triangle', 0.1, now + 0.03);
  }

  public sfxPowerup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 392, 523.25, 440, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => this.tone(f, 0.1, 'square', 0.1, now + i * 0.055, 1600));
  }

  public sfx1Up(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [329.63, 392, 659.25, 523.25, 587.33, 783.99];
    notes.forEach((f, i) => this.tone(f, 0.11, 'triangle', 0.14, now + i * 0.07));
  }

  public sfxPipe(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      this.tone(240 - i * 40, 0.11, 'square', 0.1, now + i * 0.11, 800);
    }
  }

  public sfxFireball(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    this.tone(680, 0.07, 'square', 0.09, now, 1600);
    this.tone(360, 0.09, 'triangle', 0.08, now + 0.03);
  }

  public sfxFlagpole(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => this.tone(f, i === notes.length - 1 ? 0.55 : 0.12, 'square', 0.11, now + i * 0.09, 1800));
  }

  public destroy(): void {
    this.stopLoop();
    this.stopMp3Bgm();
    this.stopJingle();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
