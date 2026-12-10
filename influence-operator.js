'use strict';

function calculateOperatorInfluence(board, size) {
  const directions = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const counts = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4];
  const totals = [null, new Uint8Array(board.length), new Uint8Array(board.length)];

  const reflectedMasks = [null, new Uint8Array(board.length), new Uint8Array(board.length)];
  const last = size - 1;
  const stones = [null, [], []];
  board.forEach((color, index) => {
    if (color) stones[color].push([Math.floor(index / size), index % size]);
  });

  const liberties = new Uint16Array(board.length);
  const seen = new Uint8Array(board.length);
  board.forEach((color, start) => {
    if (!color || seen[start]) return;
    const chain = [start];
    const empty = new Set();
    seen[start] = 1;
    for (const index of chain) {
      const row = Math.floor(index / size);
      const col = index % size;
      for (const [dr, dc] of neighbors) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || c < 0 || r >= size || c >= size) continue;
        const next = r * size + c;
        if (!board[next]) empty.add(next);
        else if (board[next] === color && !seen[next]) {
          seen[next] = 1;
          chain.push(next);
        }
      }
    }
    for (const index of chain) liberties[index] = empty.size;
  });

  for (const color of [1, 2]) {
    const field = new Uint8Array(board.length);
    const reflected = reflectedMasks[color];
    const aligned = new Uint8Array(board.length);
    const adjacent = new Uint8Array(board.length);
    for (const [sourceRow, sourceCol] of stones[color]) {
      // Weak chains provide no support, but remain in the opposing blocker list.
      if (liberties[sourceRow * size + sourceCol] <= 2) continue;
      const onRowEdge = sourceRow === 0 || sourceRow === last;
      const onColEdge = sourceCol === 0 || sourceCol === last;
      const contact = !onRowEdge && !onColEdge
        ? neighbors.filter(([dr, dc]) => board[(sourceRow + dr) * size + sourceCol + dc])
        : [];
      const [enemyRow, enemyCol] = contact.length === 1 &&
        board[(sourceRow + contact[0][0]) * size + sourceCol + contact[0][1]] === 3 - color
        ? contact[0] : [0, 0];
      const weakContact = (enemyRow || enemyCol) &&
        liberties[(sourceRow + enemyRow) * size + sourceCol + enemyCol] <= 2;

      directions.forEach(([rowSign, colSign], direction) => {
        const directionBit = 1 << direction;
        const rowEdgeDistance = rowSign > 0 ? last - sourceRow : sourceRow;
        const colEdgeDistance = colSign > 0 ? last - sourceCol : sourceCol;
        const rowInwardDistance = last - rowEdgeDistance;
        const colInwardDistance = last - colEdgeDistance;

        const inCorridor = (down, across) => {
          if (down < 0 || across < 0) return false;
          // Away from corners, the first line retains only the inward flank.
          if (onRowEdge && !onColEdge &&
              (rowInwardDistance !== 0 || down !== across + 2)) return false;
          if (onColEdge && !onRowEdge &&
              (colInwardDistance !== 0 || across !== down + 2)) return false;
          if (enemyRow || enemyCol) {
            const normal = enemyRow ? down : across;
            const tangent = enemyRow ? across : down;
            const facingEnemy = enemyRow * rowSign + enemyCol * colSign > 0;
            if (facingEnemy) {
              if (normal !== tangent - 2) return false;
            } else {
              const offset = normal - tangent;
              const openAwayFlank = weakContact ? offset >= -1 : offset === -1 || offset === 2;
              if (!openAwayFlank) return false;
            }
          }
          return Math.abs(down - across) <= 2 &&
            !(down > 0 && rowInwardDistance >= 1 && across - down >= rowInwardDistance) &&
            !(across > 0 && colInwardDistance >= 1 && down - across >= colInwardDistance);
        };

        const blockers = stones[3 - color].filter(([row, col]) => {
          const down = (row - sourceRow) * rowSign;
          const across = (col - sourceCol) * colSign;
          return inCorridor(down, across);
        });

        board.forEach((occupant, target) => {
          if (occupant) return;
          const row = Math.floor(target / size);
          const col = target % size;
          const down = (row - sourceRow) * rowSign;
          const across = (col - sourceCol) * colSign;
          if (!inCorridor(down, across)) return;

          // An opposing stone casts a narrower shadow in the incident direction.
          const screened = blockers.some(([blockerRow, blockerCol]) => {
            const behindRow = (row - blockerRow) * rowSign;
            const behindCol = (col - blockerCol) * colSign;
            return behindRow >= 0 && behindCol >= 0 && Math.abs(behindRow - behindCol) <= 1;
          });
          if (screened) return;
          if (weakContact && (down === 0 || across === 0)) {
            aligned[target] |= directionBit;
            if (down + across === 1) {
              const side = row !== sourceRow ? Number(row > sourceRow) : 2 + Number(col > sourceCol);
              adjacent[target] |= 1 << side;
            }
          } else {
            field[target] |= directionBit;
          }
          // In the strip between a second- or third-line stone and the edge,
          // keep one reflected vote per direction in addition to the direct vote.
          if ((down > 0 && rowEdgeDistance >= 1 && rowEdgeDistance <= 2 &&
               Math.abs(across - (2 * rowEdgeDistance - down)) <= 2) ||
              (across > 0 && colEdgeDistance >= 1 && colEdgeDistance <= 2 &&
               Math.abs(down - (2 * colEdgeDistance - across)) <= 2)) {
            reflected[target] |= directionBit;
          }
        });
      });
    }
    for (let index = 0; index < board.length; index++) {
      // Overlaps between axial and diagonal coverage do not add twice.
      // Distinct adjacent stones can both support the same shared liberty.
      const direct = Math.max(counts[field[index]], counts[aligned[index]], counts[adjacent[index]]);
      totals[color][index] = direct + counts[reflected[index]];
    }
  }

  return totals;
}
