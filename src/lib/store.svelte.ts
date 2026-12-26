import { resolveLibrary } from './library';
import { emptyLibrary, emptyLists, normalizeName, type LibraryData, type ListsData, type PackingList } from './model';
import { exportBackup, parseBackup, parseLibrary, parseLists } from './transfer';

export const LIBRARY_KEY = 'travel-lister.library';
export const LISTS_KEY   = 'travel-lister.lists';

type Key = typeof LIBRARY_KEY | typeof LISTS_KEY;

/** Application state, saved to the given storage on every change. */
export class Store {
    libraryData = $state.raw<LibraryData>(emptyLibrary());
    listsData   = $state.raw<ListsData>(emptyLists());
    library     = $derived(resolveLibrary(this.libraryData));
    saveErrors  = $state<Partial<Record<Key, string>>>({});
    /** Keys whose stored data could not be read; they are never written until the user resolves them. */
    loadErrors  = $state<Partial<Record<Key, string>>>({});

    #storage: Storage;

    constructor(storage: Storage) {
        this.#storage = storage;
        this.load(LIBRARY_KEY);
        this.load(LISTS_KEY);
    }

    get saveError(): string {
        return Object.values(this.saveErrors)[0] ?? '';
    }

    get lists(): PackingList[] {
        return this.listsData.lists;
    }

    load(key: Key) {
        const source = this.#storage.getItem(key);
        delete this.loadErrors[key];
        try {
            if (key === LIBRARY_KEY) {
                this.libraryData = source === null ? emptyLibrary() : parseLibrary(source);
            } else {
                this.listsData = source === null ? emptyLists() : parseLists(source);
            }
        } catch (error) {
            this.loadErrors[key] = (error as Error).message;
        }
    }

    #save(key: Key, value: unknown): boolean {
        if (this.loadErrors[key]) {
            this.saveErrors[key] = 'Changes are not being saved because the stored data could not be read. See the Backup page.';
            return false;
        }
        try {
            this.#storage.setItem(key, JSON.stringify(value));
        } catch (error) {
            this.saveErrors[key] = `Saving failed, so your latest changes will be lost when the app closes. Export a backup now. (${(error as Error).message})`;
            return false;
        }
        delete this.saveErrors[key];
        return true;
    }

    updateLibrary(change: (data: LibraryData) => LibraryData) {
        this.libraryData = change(this.libraryData);
        this.#save(LIBRARY_KEY, this.libraryData);
    }

    #setLists(lists: PackingList[]) {
        this.listsData = { ...this.listsData, lists };
        this.#save(LISTS_KEY, this.listsData);
    }

    addList(list: PackingList) {
        this.#setLists([list, ...this.lists]);
    }

    updateList(id: string, change: (list: PackingList) => PackingList) {
        this.#setLists(this.lists.map((list) => (list.id === id ? change(list) : list)));
    }

    deleteList(id: string) {
        this.#setLists(this.lists.filter((list) => list.id !== id));
    }

    listNamed(name: string): PackingList | undefined {
        return this.lists.find((list) => normalizeName(list.name) === normalizeName(name));
    }

    /** Adds an imported list; a name clash either replaces the existing list or keeps both. */
    importList(list: PackingList, onClash: 'replace' | 'keep') {
        const existing = this.listNamed(list.name);
        if (!existing) {
            this.addList(list);
        } else if (onClash === 'replace') {
            this.updateList(existing.id, () => ({ ...list, id: existing.id }));
        } else {
            this.addList({ ...list, name: `${list.name} (imported)` });
        }
    }

    backup(): string {
        return exportBackup(this.libraryData, this.listsData);
    }

    /** The stored text exactly as it is, for rescuing data that cannot be read. */
    rawData(key: Key): string {
        return this.#storage.getItem(key) ?? '';
    }

    /** Replaces everything with the contents of a backup file, or changes nothing. */
    restore(source: string) {
        const { library, lists } = parseBackup(source);
        const previous           = this.#storage.getItem(LIBRARY_KEY);
        try {
            this.#storage.setItem(LIBRARY_KEY, JSON.stringify(library));
            this.#storage.setItem(LISTS_KEY, JSON.stringify(lists));
        } catch (error) {
            if (previous === null) {
                this.#storage.removeItem(LIBRARY_KEY);
            } else {
                this.#storage.setItem(LIBRARY_KEY, previous);
            }
            throw new Error(`The backup could not be saved, so nothing was changed. (${(error as Error).message})`);
        }
        this.saveErrors = {};
        this.load(LIBRARY_KEY);
        this.load(LISTS_KEY);
    }

    discard(key: Key) {
        this.#storage.removeItem(key);
        delete this.saveErrors[key];
        this.load(key);
    }
}
