import { describe, expect, it } from 'vitest';
import { arrangeGroups, packColumns } from './layout';

describe('packColumns', () => {
    it('places every group once, in the number of columns asked for', () => {
        const columns = packColumns([5, 1, 3, 2, 8, 4, 2], 3);
        expect(columns).toHaveLength(3);
        expect(columns.flat().sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    });

    it('keeps the original order when the split is already even', () => {
        expect(packColumns([3, 3, 3, 3], 2)).toEqual([[0, 1], [2, 3]]);
    });

    it('leaves unused columns empty', () => {
        expect(packColumns([4], 3)).toEqual([[0], [], []]);
    });

    it('fills every column when there are as many groups as columns', () => {
        expect(packColumns([2, 2, 2, 2, 2, 2, 2, 2], 4)).toEqual([[0, 1], [2, 3], [4, 5], [6, 7]]);
    });
});

describe('arrangeGroups', () => {
    it('gives back the groups themselves, sized by their number of items', () => {
        const first  = { name: 'first', items: [1, 2] };
        const second = { name: 'second', items: [] };
        expect(arrangeGroups([first, second], 2)).toEqual([[first], [second]]);
    });
});
