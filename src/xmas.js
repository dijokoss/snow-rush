/* Christmas calendar: 25 doors, one a day in December, all open until 6 January. */
export const DOORS = [
  ['outfit', 'santa', 'Santa coat'], 50, ['pattern', 'candycane', 'Candy cane paint'], ['hat', 'elf', 'Elf hat'], ['extra', 'xlights', 'Fairy lights'],
  ['face', 'rudolph', 'Glowing red nose'], ['hat', 'antlers', 'Antlers'], 75, ['outfit', 'elf', 'Elf suit'], ['extra', 'wreath', 'Holly wreath'],
  ['trail', 'xmas', 'Christmas trail'], ['pattern', 'gift', 'Gift wrap paint'], ['face', 'whitebeard', 'Santa beard'], ['back', 'sack', 'Sack of presents'], 100,
  ['outfit', 'ginger', 'Gingerbread suit'], ['finish', 'gilded', 'Gilded finish'], ['hat', 'treehat', 'Christmas tree hat'], ['extra', 'gifts', 'Pile of presents'], ['outfit', 'jumper', 'Christmas jumper'],
  ['back', 'canes', 'Crossed candy canes'], ['extra', 'reindeer', 'Toy reindeer'], ['sled', 'santa', 'Santa\'s Sleigh'], ['char', 'nick', 'Santa Nick'], 300,
];
export const ORDER = [7, 18, 3, 24, 12, 15, 1, 21, 9, 5, 20, 11, 25, 2, 17, 4, 14, 8, 22, 13, 23, 6, 16, 10, 19];
export const doorOf = (kind, id) => DOORS.findIndex(d => Array.isArray(d) && d[0] === kind && d[1] === id) + 1;
export const season = now => { const m = now.getMonth(), d = now.getDate(), y = now.getFullYear(); return m === 11 ? { year: y, upto: Math.min(25, d) } : m === 0 && d <= 6 ? { year: y - 1, upto: 25 } : { year: y, upto: 0 }; };
