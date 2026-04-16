import type { Sheet, Note, Beat } from './types';
import { noteToMidi } from './NoteUtils';

function n(pitch: string, octave: number): Note {
  return {
    pitch: pitch as Note['pitch'],
    octave,
    midiNumber: noteToMidi(pitch as Note['pitch'], octave),
  };
}

function qn(note: Note | null): Beat {
  return { note, duration: '1/4' };
}

function en(note: Note | null): Beat {
  return { note, duration: '1/8' };
}

export const exercises: Sheet[] = [
  {
    id: 'quarter-note-e',
    title: 'Quarter Notes - Open E',
    titleZh: '四分音符 - 空弦 E',
    tempo: 80,
    timeSignature: [4, 4],
    measures: [
      { beats: [qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1))] },
      { beats: [qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1))] },
      { beats: [qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1))] },
      { beats: [qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1)), qn(n('E', 1))] },
    ],
    metadata: {
      description: 'Play open E on every beat. Focus on locking in with the click.',
      descriptionZh: '每一拍彈空弦 E。專注於跟節拍器對齊。',
      difficulty: 1,
      tags: ['beginner', 'quarter-notes'],
    },
  },
  {
    id: 'eighth-note-groove',
    title: 'Eighth Note Groove - E & A',
    titleZh: '八分音符律動 - E & A',
    tempo: 90,
    timeSignature: [4, 4],
    measures: [
      {
        beats: [
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
        ],
      },
      {
        beats: [
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
        ],
      },
      {
        beats: [
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
        ],
      },
      {
        beats: [
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
          en(n('E', 1)), en(n('E', 1)),
          en(n('A', 1)), en(n('A', 1)),
        ],
      },
    ],
    metadata: {
      description: 'Alternating E and A in eighth notes. Keep the groove steady.',
      descriptionZh: 'E 和 A 交替的八分音符。保持律動穩定。',
      difficulty: 2,
      tags: ['eighth-notes', 'groove'],
    },
  },
  {
    id: 'funk-root-fifth',
    title: 'Funk Root-Fifth Pattern',
    titleZh: 'Funk 根音-五度模式',
    tempo: 100,
    timeSignature: [4, 4],
    measures: [
      {
        beats: [
          en(n('E', 1)), en(null),
          en(n('B', 1)), en(n('E', 1)),
          en(null), en(n('E', 1)),
          en(n('B', 1)), en(null),
        ],
      },
      {
        beats: [
          en(n('A', 1)), en(null),
          en(n('E', 2)), en(n('A', 1)),
          en(null), en(n('A', 1)),
          en(n('E', 2)), en(null),
        ],
      },
      {
        beats: [
          en(n('E', 1)), en(null),
          en(n('B', 1)), en(n('E', 1)),
          en(null), en(n('E', 1)),
          en(n('B', 1)), en(null),
        ],
      },
      {
        beats: [
          en(n('A', 1)), en(null),
          en(n('E', 2)), en(n('A', 1)),
          en(null), en(n('A', 1)),
          en(n('E', 2)), en(null),
        ],
      },
    ],
    metadata: {
      description: 'Funky root-fifth pattern with rests. Feel the syncopation!',
      descriptionZh: 'Funk 風格的根音-五度模式，有休止符。感受切分的律動！',
      difficulty: 3,
      tags: ['funk', 'syncopation', 'eighth-notes'],
    },
  },
];
