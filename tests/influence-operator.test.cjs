const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../influence-operator.js'), 'utf8');
const { calculateOperatorInfluence } = vm.runInNewContext(script + '\n({ calculateOperatorInfluence })');
const size = 19;
const point = (row, col) => row * size + col;

test('K10 and K11 reproduce the reference field at every point', () => {
  const board = new Uint8Array(size * size);
  board[point(8, 9)] = board[point(9, 9)] = 1;
  const expectedRows = [
    '1111000000000001111',
    '1111100000000011111',
    '1111110000000111111',
    '0111111000001111110',
    '0011111100011111100',
    '0001111110111111000',
    '0000111112111110000',
    '0000011112111100000',
    '0000001220221000000',
    '0000001220221000000',
    '0000011112111100000',
    '0000111112111110000',
    '0001111110111111000',
    '0011111100011111100',
    '0111111000001111110',
    '1111110000000111111',
    '1111100000000011111',
    '1111000000000001111',
    '1110000000000000111',
  ];

  const [, black, white] = calculateOperatorInfluence(board, size);
  const rows = Array.from({ length: size }, (_, row) =>
    black.slice(point(row, 0), point(row + 1, 0)).join(''));
  assert.deepEqual(rows, expectedRows);
  assert.ok(white.every(value => value === 0));
});

test('Different directions add and each color has its own field', () => {
  const board = new Uint8Array(size * size);
  board[point(8, 8)] = board[point(8, 10)] = 1;
  board[point(10, 8)] = 2;
  const target = point(9, 9);

  const [, black, white] = calculateOperatorInfluence(board, size);
  assert.equal(black[target], 2);
  assert.equal(white[target], 1);
});

test('D16 and Q4 screen opposing influence as in the manually corrected field', () => {
  const board = new Uint8Array(size * size);
  board[point(3, 3)] = 1;
  board[point(15, 15)] = 2;
  const expectedRows = [
    '++..+++++..........',
    '++++++++...........',
    '.++2.++............',
    '.+2.++.............',
    '++.+...............',
    '++++...............',
    '+++................',
    '++.................',
    '+..................',
    '...................',
    '..................-',
    '.................--',
    '................---',
    '...............----',
    '...............-.--',
    '.............--.W-.',
    '............--.W--.',
    '...........--------',
    '..........-----..--',
  ];
  const values = { '.': 0, '+': 1, '2': 2, '-': -1, W: -2 };

  const [, black, white] = calculateOperatorInfluence(board, size);
  const difference = Array.from(black, (value, index) => value - white[index]);
  assert.deepEqual(difference, Array.from(expectedRows.join(''), symbol => values[symbol]));
});

test('R13 and B11 reproduce the reference narrowing and edge reflection', () => {
  const board = new Uint8Array(size * size);
  board[point(6, 16)] = 1;
  board[point(8, 1)] = 2;
  const expectedRows = [
    '........+..........',
    '........-..++......',
    '.......---++++....2',
    '......---..++++..22',
    '.....---....++++222',
    'W...---......+++222',
    'WW.---........22.24',
    'WW---........+++222',
    'Q.WW........++++222',
    'WW---......++++..22',
    'WW.---....++++....2',
    'W...---..++++......',
    '.....---++++.......',
    '......-..++........',
    '......+............',
    '.....+++.--........',
    '....++++.---.......',
    '...++++...---......',
    '..++++.....---.....',
  ];
  const values = { '.': 0, '+': 1, '-': -1, '2': 2, '4': 4, W: -2, Q: -4 };
  const expected = Array.from(expectedRows.join(''), symbol => values[symbol]);
  const [, black, white] = calculateOperatorInfluence(board, size);
  assert.deepEqual(Array.from(black, (value, index) => value - white[index]), expected);
});

test('A first-line T10 stone retains two thin inward diagonals', () => {
  const board = new Uint8Array(size * size);
  board[point(9, 18)] = 1;
  const [, black, white] = calculateOperatorInfluence(board, size);
  const expected = new Uint8Array(board.length);
  for (let row = 0; row < size; row++) {
    expected[point(row, 16 - Math.abs(row - 9))] = row === 9 ? 2 : 1;
  }
  assert.deepEqual(Array.from(black), Array.from(expected));
  assert.ok(white.every(value => value === 0));
});

test('Opposing K10 and L10 stones with three liberties match the manual field', () => {
  const board = new Uint8Array(size * size);
  board[point(9, 9)] = 1;
  board[point(9, 10)] = 2;
  const topRows = [
    '.+.-............+.-',
    '..+.-..........+.-.',
    '+..+.-........+.-..',
    '.+..+.-......+.-..-',
    '..+..+.-....+.-..-.',
    '...+..+.-..+.-..-..',
    '....+..+.-+.-..-...',
    '.....+..++--..-....',
    '......+..+-..-.....',
  ];
  const rows = [...topRows, '.......2....W......', ...topRows.slice().reverse()];
  const values = { '.': 0, '+': 1, '-': -1, '2': 2, W: -2 };
  const expected = Array.from(rows.join(''), symbol => values[symbol]);
  const [, black, white] = calculateOperatorInfluence(board, size);
  assert.deepEqual(Array.from(black, (value, index) => value - white[index]), expected);
});

test('K10 and L9 support shared liberties while white L10 only screens', () => {
  const board = new Uint8Array(size * size);
  board[point(9, 9)] = 1;
  board[point(9, 10)] = 2;
  board[point(10, 10)] = 1;
  const rows = [
    '1100000000000000100',
    '1110000000000001000',
    '1111000000000010000',
    '0111100000000100000',
    '0011110000001000001',
    '0001111000010000010',
    '0000111100100000100',
    '0000011111000001000',
    '0000001111000010000',
    '0000000220000100000',
    '0000001112011000000',
    '0000011111211000000',
    '0000111111211100000',
    '0001111111011110000',
    '0011111110001111000',
    '0111111100000111100',
    '1111111000000011110',
    '1111110000000001111',
    '1111100000000000111',
  ];

  const [, black, white] = calculateOperatorInfluence(board, size);
  assert.deepEqual(Array.from(black), Array.from(rows.join(''), Number));
  assert.ok(white.every(value => value === 0));
  assert.equal(black[point(7, 9)], black[point(10, 12)]); // K12 and N9 are reflections.
});
