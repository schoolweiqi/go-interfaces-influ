'use strict';

function calculateOperatorInfluence(board, size) {
  const directions = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const counts = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  const masks = [null, new Uint8Array(board.length), new Uint8Array(board.length)];

  const stones = [null, [], []];
  board.forEach((color, index) => {
    if (color) stones[color].push([Math.floor(index / size), index % size]);
  });

  for (const color of [1, 2]) {
    const field = masks[color];
    for (const [sourceRow, sourceCol] of stones[color]) {
      directions.forEach(([rowSign, colSign], direction) => {
        const blockers = stones[3 - color].filter(([row, col]) => {
          const down = (row - sourceRow) * rowSign;
          const across = (col - sourceCol) * colSign;
          return down >= 0 && across >= 0 && Math.abs(down - across) <= 2;
        });

        board.forEach((occupant, target) => {
          if (occupant || (field[target] & (1 << direction))) return;
          const row = Math.floor(target / size);
          const col = target % size;
          const down = (row - sourceRow) * rowSign;
          const across = (col - sourceCol) * colSign;
          if (down < 0 || across < 0 || Math.abs(down - across) > 2) return;

          // An opposing stone casts a narrower shadow in the incident direction.
          const screened = blockers.some(([blockerRow, blockerCol]) => {
            const behindRow = (row - blockerRow) * rowSign;
            const behindCol = (col - blockerCol) * colSign;
            return behindRow >= 0 && behindCol >= 0 && Math.abs(behindRow - behindCol) <= 1;
          });
          if (!screened) field[target] |= 1 << direction;
        });
      });
    }
  }

  return masks.map(field => field && field.map(mask => counts[mask]));
}
