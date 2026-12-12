// Model-backed seal classes and local sequence defaults.
export const HAND_SEALS = [
  { id: 'seal-rat', name: 'Rat', kanji: '子' },
  { id: 'seal-ox', name: 'Ox', kanji: '丑' },
  { id: 'seal-tiger', name: 'Tiger', kanji: '寅' },
  { id: 'seal-hare', name: 'Hare', kanji: '卯' },
  { id: 'seal-dragon', name: 'Dragon', kanji: '辰' },
  { id: 'seal-snake', name: 'Snake', kanji: '巳' },
  { id: 'seal-horse', name: 'Horse', kanji: '午' },
  { id: 'seal-ram', name: 'Ram', kanji: '未' },
  { id: 'seal-monkey', name: 'Monkey', kanji: '申' },
  { id: 'seal-bird', name: 'Bird', kanji: '酉' },
  { id: 'seal-dog', name: 'Dog', kanji: '戌' },
  { id: 'seal-boar', name: 'Boar', kanji: '亥' },
  { id: 'seal-gassho', name: 'Gassho', kanji: '祈' },
  { id: 'seal-clone', name: 'Clone Cross', kanji: '十', special: true },
]

export const JUTSU_SEQUENCES = {
  Fireball: ['seal-snake', 'seal-ram', 'seal-monkey', 'seal-boar', 'seal-horse', 'seal-tiger'],
  // This model does not include the cross-finger Clone Seal used by Shadow Clone.
  'Shadow Clone': ['seal-clone'],
  // Ram → Snake → Tiger is the ordinary Clone Technique chain in the model's source list.
  'Clone Technique': ['seal-ram', 'seal-snake', 'seal-tiger'],
  Chidori: ['seal-ox', 'seal-hare', 'seal-monkey'],
  Rasengan: [],
  Rasenshuriken: [],
}
