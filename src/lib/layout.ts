/** Cost of reading one group out of its original order, in lines. */
const ORDER_COST = 0.5;

/** Assigns each group to a column so that the columns, taken in order, are split as evenly as possible. */
function splitInOrder(sizes: number[], columns: number): number[] {
    const total = [0];
    sizes.forEach((size, i) => total.push(total[i] + size));
    // best[k][i]: the shortest tallest column when the first i groups fill k columns
    const best = Array.from({ length: columns + 1 }, () => Array<number>(sizes.length + 1).fill(Infinity));
    const from = Array.from({ length: columns + 1 }, () => Array<number>(sizes.length + 1).fill(0));
    best[0][0] = 0;
    for (let k = 1; k <= columns; k++) {
        for (let end = 0; end <= sizes.length; end++) {
            for (let start = 0; start <= end; start++) {
                const height = Math.max(best[k - 1][start], total[end] - total[start]);
                // ties go to the later start, so earlier columns fill first
                if (height <= best[k][end]) {
                    best[k][end] = height;
                    from[k][end] = start;
                }
            }
        }
    }
    const column = Array<number>(sizes.length).fill(0);
    let end = sizes.length;
    for (let k = columns; k >= 1; k--) {
        const start = from[k][end];
        column.fill(k - 1, start, end);
        end = start;
    }
    return column;
}

/** The group positions in each column, in their original order. */
function byColumn(column: number[], columns: number): number[][] {
    const lists = Array.from({ length: columns }, () => [] as number[]);
    column.forEach((c, i) => lists[c].push(i));
    return lists;
}

/** The height of the tallest column, plus a cost for each pair of groups read out of order. */
function cost(sizes: number[], column: number[], columns: number): number {
    const lists   = byColumn(column, columns);
    const tallest = Math.max(...lists.map((list) => list.reduce((sum, i) => sum + sizes[i], 0)));
    const reading = lists.flat();
    let   misread = 0;
    for (let a = 0; a < reading.length; a++) {
        for (let b = a + 1; b < reading.length; b++) {
            misread += reading[a] > reading[b] ? 1 : 0;
        }
    }
    return tallest + ORDER_COST * misread;
}

/**
 * Packs groups of the given sizes into columns, read top to bottom and then left to right.
 * Groups may move between columns when that makes the columns more even, at a small cost per group read out of order.
 */
export function packColumns(sizes: number[], columns: number): number[][] {
    const column  = splitInOrder(sizes, columns);
    let   current = cost(sizes, column, columns);
    let   improved = true;
    while (improved) {
        improved = false;
        for (let i = 0; i < sizes.length; i++) {
            const previous = column[i];
            for (let c = 0; c < columns && !improved; c++) {
                if (c === previous) {
                    continue;
                }
                column[i] = c;
                const next = cost(sizes, column, columns);
                if (next < current - 1e-9) {
                    current  = next;
                    improved = true;
                } else {
                    column[i] = previous;
                }
            }
        }
    }
    return byColumn(column, columns);
}

/** Packs a section's category groups into columns, counting a heading line and one line per item. */
export function arrangeGroups<G extends { items: unknown[] }>(groups: G[], columns: number): G[][] {
    return packColumns(groups.map((group) => 2 + group.items.length), columns).map((indices) => indices.map((i) => groups[i]));
}
