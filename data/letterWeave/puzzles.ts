import type { Puzzle } from '../../lib/letterWeave/types';

// Original boards: paths are designed before letters are filled. Each answer
// has exactly one eight-neighbour spelling path anywhere on its board.
export const PUZZLES: Puzzle[] = [
  {
    id: 'breakfast',
    themeClue: 'The morning menu',
    grid: ['YNOABN', 'OGRCFI', 'KEUTFT', 'AAPUMN', 'CNELSA', 'ACFSBR', 'WFRFIE', 'TSAOKA'],
    themeWords: [
      {
        id: 'breakfast-waffle', word: 'WAFFLE',
        path: [[6, 0], [5, 0], [6, 1], [5, 2], [4, 3], [4, 2]],
        meaning: '格子鬆餅', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'breakfast-croissant', word: 'CROISSANT',
        path: [[5, 1], [6, 2], [7, 3], [6, 4], [5, 3], [4, 4], [4, 5], [3, 5], [2, 5]],
        meaning: '可頌；牛角麵包', root: '法語借詞；沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'breakfast-muffin', word: 'MUFFIN',
        path: [[3, 4], [3, 3], [2, 4], [1, 4], [1, 5], [0, 5]],
        meaning: '瑪芬；鬆糕', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'breakfast-bacon', word: 'BACON',
        path: [[0, 4], [0, 3], [1, 3], [0, 2], [0, 1]],
        meaning: '培根；煙肉', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'breakfast-yogurt', word: 'YOGURT',
        path: [[0, 0], [1, 0], [1, 1], [2, 2], [1, 2], [2, 3]],
        meaning: '優格；乳酪', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'breakfast-pancake', word: 'PANCAKE',
        path: [[3, 2], [3, 1], [4, 1], [4, 0], [3, 0], [2, 0], [2, 1]],
        meaning: '鬆餅；薄煎餅', root: 'pan（平底鍋）＋ cake（糕餅）。',
      },
    ],
    spangram: {
      id: 'breakfast-breakfast', word: 'BREAKFAST',
      path: [[5, 4], [5, 5], [6, 5], [7, 5], [7, 4], [6, 3], [7, 2], [7, 1], [7, 0]],
      meaning: '早餐', root: 'break（打破）＋ fast（禁食）：結束一夜未進食的狀態。',
    },
    nonThemeExamples: [
      { word: 'ABLE', path: [[4, 5], [5, 4], [4, 3], [4, 2]] },
      { word: 'ACNE', path: [[3, 0], [4, 0], [4, 1], [4, 2]] },
      { word: 'ACORN', path: [[0, 3], [1, 3], [0, 2], [1, 2], [0, 1]] },
      { word: 'ACRE', path: [[0, 3], [1, 3], [1, 2], [2, 1]] },
      { word: 'AREA', path: [[0, 3], [1, 2], [2, 1], [3, 0]] },
      { word: 'BARE', path: [[0, 4], [0, 3], [1, 2], [2, 1]] },
    ],
  },
  {
    id: 'woodland',
    themeClue: 'Neighbors in the woods',
    grid: ['FILERO', 'HETSFR', 'EOHENE', 'GDGISE', 'BEREID', 'GATCBT', 'DRRSAB', 'IUQELR'],
    themeWords: [
      {
        id: 'woodland-hedgehog', word: 'HEDGEHOG',
        path: [[1, 0], [2, 0], [3, 1], [3, 2], [2, 3], [2, 2], [2, 1], [3, 0]],
        meaning: '刺蝟', root: 'hedge（樹籬）＋ hog（豬）；兩個字合成動物名稱。',
      },
      {
        id: 'woodland-badger', word: 'BADGER',
        path: [[4, 0], [5, 1], [6, 0], [5, 0], [4, 1], [4, 2]],
        meaning: '獾', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'woodland-insect', word: 'INSECT',
        path: [[3, 3], [2, 4], [3, 4], [4, 3], [5, 3], [5, 2]],
        meaning: '昆蟲', root: '沒有常用、適合初學者拆解的英語詞綴，可整字記憶。',
      },
      {
        id: 'woodland-squirrel', word: 'SQUIRREL',
        path: [[6, 3], [7, 2], [7, 1], [7, 0], [6, 1], [6, 2], [7, 3], [7, 4]],
        meaning: '松鼠', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'woodland-rabbit', word: 'RABBIT',
        path: [[7, 5], [6, 4], [6, 5], [5, 4], [4, 4], [5, 5]],
        meaning: '兔子', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'woodland-deer', word: 'DEER',
        path: [[4, 5], [3, 5], [2, 5], [1, 5]],
        meaning: '鹿', root: '沒有常用、適合拆解的英語詞根或詞綴；單複數同形。',
      },
    ],
    spangram: {
      id: 'woodland-forest-life', word: 'FOREST LIFE',
      path: [[1, 4], [0, 5], [0, 4], [0, 3], [1, 3], [1, 2], [0, 2], [0, 1], [0, 0], [1, 1]],
      meaning: '森林裡的生命', root: 'forest（森林）＋ life（生命）：名詞組成的片語。',
    },
    nonThemeExamples: [
      { word: 'ABLE', path: [[6, 4], [6, 5], [7, 4], [7, 3]] },
      { word: 'ACRE', path: [[6, 4], [5, 3], [4, 2], [4, 1]] },
      { word: 'AREA', path: [[5, 1], [6, 2], [7, 3], [6, 4]] },
      { word: 'ARTS', path: [[5, 1], [4, 2], [5, 2], [6, 3]] },
      { word: 'BARE', path: [[4, 0], [5, 1], [4, 2], [4, 1]] },
      { word: 'BASE', path: [[5, 4], [6, 4], [6, 3], [7, 3]] },
    ],
  },
  {
    id: 'packing',
    themeClue: "Don't leave home without them",
    grid: ['APORTP', 'SPNSAK', 'SOHEIC', 'AEPNCA', 'EDHGHR', 'KTLAME', 'CRRISA', 'ITEGTC'],
    themeWords: [
      {
        id: 'packing-passport', word: 'PASSPORT',
        path: [[0, 1], [0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [0, 3], [0, 4]],
        meaning: '護照', root: '現代英語中通常整字記憶，沒有常用、適合拆解的詞綴。',
      },
      {
        id: 'packing-camera', word: 'CAMERA',
        path: [[7, 5], [6, 5], [5, 4], [5, 5], [4, 5], [3, 5]],
        meaning: '相機', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'packing-charger', word: 'CHARGER',
        path: [[3, 4], [4, 4], [5, 3], [6, 2], [7, 3], [7, 2], [6, 1]],
        meaning: '充電器', root: 'charge（充電）＋ -er（執行某種功能的人或物）。',
      },
      {
        id: 'packing-ticket', word: 'TICKET',
        path: [[7, 1], [7, 0], [6, 0], [5, 0], [4, 0], [5, 1]],
        meaning: '車票；機票', root: '沒有常用、適合拆解的英語詞根或詞綴。',
      },
      {
        id: 'packing-headphones', word: 'HEADPHONES',
        path: [[4, 2], [3, 1], [3, 0], [4, 1], [3, 2], [2, 2], [2, 1], [1, 2], [2, 3], [1, 3]],
        meaning: '耳機', root: 'head（頭）＋ phone（聲音相關詞素）＋ -s；通常用複數。',
      },
    ],
    spangram: {
      id: 'packing-packing-list', word: 'PACKING LIST',
      path: [[0, 5], [1, 4], [2, 5], [1, 5], [2, 4], [3, 3], [4, 3], [5, 2], [6, 3], [6, 4], [7, 4]],
      meaning: '行李打包清單', root: 'pack（打包）＋ -ing ＋ list（清單）。',
    },
    nonThemeExamples: [
      { word: 'ACNE', path: [[3, 5], [3, 4], [3, 3], [2, 3]] },
      { word: 'ACRE', path: [[3, 5], [3, 4], [4, 5], [5, 5]] },
      { word: 'AREA', path: [[3, 5], [4, 5], [5, 5], [6, 5]] },
      { word: 'ARTS', path: [[1, 4], [0, 3], [0, 4], [1, 3]] },
      { word: 'ASHES', path: [[1, 4], [1, 3], [2, 2], [3, 1], [2, 0]] },
      { word: 'CAME', path: [[7, 5], [6, 5], [5, 4], [5, 5]] },
    ],
  },
];
