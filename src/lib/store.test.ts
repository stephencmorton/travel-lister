import { describe, expect, it } from 'vitest';
import { generateList } from './generate';
import { createCategory, createTemplate } from './library';
import { LIBRARY_KEY, LISTS_KEY, Store } from './store.svelte';
import { MemoryStorage } from './test-helpers';

const setup = () => {
    const storage = new MemoryStorage();
    return { storage, store: new Store(storage) };
};
const trip = (store: Store, name = 'Trip') => generateList({ name, departure: '', returnDate: '' }, [{ templateId: 'tpl-ski', season: null }], store.library);

describe('storage', () => {
    it('writes nothing until the user changes something', () => {
        const { storage, store } = setup();
        expect(store.library.templates.length).toBeGreaterThan(0);
        expect(storage.length).toBe(0);
    });

    it('keeps the library and lists under separate keys and reloads them', () => {
        const { storage, store } = setup();
        store.updateLibrary((data) => createCategory(data, 'Pets'));
        store.addList(trip(store));
        expect([...storage.values.keys()].sort()).toEqual([LIBRARY_KEY, LISTS_KEY]);
        const reloaded = new Store(storage);
        expect(reloaded.lists).toEqual(store.lists);
        expect(reloaded.library).toEqual(store.library);
    });

    it('updates and deletes lists, newest first', () => {
        const { store } = setup();
        const [first, second] = [trip(store, 'One'), trip(store, 'Two')];
        store.addList(first);
        store.addList(second);
        store.updateList(first.id, (list) => ({ ...list, name: 'Renamed' }));
        expect(store.lists.map((l) => l.name)).toEqual(['Two', 'Renamed']);
        store.deleteList(second.id);
        expect(store.lists).toHaveLength(1);
    });

    it('reports a failed save until that data is saved again', () => {
        const { storage, store } = setup();
        storage.failingKeys.add(LISTS_KEY);
        store.addList(trip(store));
        expect(store.saveError).toContain('quota exceeded');
        store.updateLibrary((data) => createTemplate(data, 'New').data);
        expect(store.saveError).toContain('quota exceeded');
        storage.failingKeys.clear();
        store.addList(trip(store));
        expect(store.saveError).toBe('');
    });

    it.each(['{broken', '{"version":99}'])('reports unreadable data %s and never overwrites it', (bad) => {
        const storage = new MemoryStorage();
        storage.setItem(LISTS_KEY, bad);
        const store = new Store(storage);
        expect(store.loadErrors[LISTS_KEY]).toBeTruthy();
        store.addList(trip(store));
        expect(store.rawData(LISTS_KEY)).toBe(bad);
        expect(store.saveError).toContain('not being saved');
        store.discard(LISTS_KEY);
        expect(store.loadErrors[LISTS_KEY]).toBeUndefined();
        expect(store.saveError).toBe('');
        expect(store.rawData(LISTS_KEY)).toBe('');
    });
});

describe('import and restore', () => {
    it('adds an imported list, and on a name clash replaces or keeps both', () => {
        const { store } = setup();
        const list = trip(store);
        store.importList(list, 'replace');
        store.importList({ ...list, id: 'other', name: ' TRIP ', departure: '2027-01-02' }, 'replace');
        expect(store.lists).toHaveLength(1);
        expect(store.lists[0]).toMatchObject({ id: list.id, departure: '2027-01-02' });
        store.importList({ ...trip(store), name: 'Trip' }, 'keep');
        expect(store.lists.map((l) => l.name)).toEqual(['Trip (imported)', ' TRIP ']);
        expect(new Set(store.lists.map((l) => l.id)).size).toBe(2);
    });

    it('replaces all data from a backup', () => {
        const source = setup().store;
        source.addList(trip(source, 'From laptop'));
        source.updateLibrary((data) => createCategory(data, 'Pets'));
        const { store } = setup();
        store.addList(trip(store, 'Old'));
        store.restore(source.backup());
        expect(store.lists.map((l) => l.name)).toEqual(['From laptop']);
        expect(store.library).toEqual(source.library);
    });

    it('changes nothing when the file is rejected', () => {
        const { store } = setup();
        store.addList(trip(store));
        const before = store.backup();
        expect(() => store.restore('nonsense')).toThrow();
        expect(store.backup()).toBe(before);
    });

    it.each([false, true])('changes nothing when saving a backup fails (existing library: %s)', (existing) => {
        const source = setup().store;
        source.updateLibrary((data) => createCategory(data, 'Pets'));
        const { storage, store } = setup();
        if (existing) {
            store.updateLibrary((data) => createCategory(data, 'Boats'));
        }
        const before = storage.getItem(LIBRARY_KEY);
        storage.failingKeys.add(LISTS_KEY);
        expect(() => store.restore(source.backup())).toThrow('nothing was changed');
        expect(storage.getItem(LIBRARY_KEY)).toBe(before);
    });
});
