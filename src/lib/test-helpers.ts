import type { Defaults } from './defaults';
import type { Season, Section, Template } from './model';

export function item(name: string, categoryId = 'c-clothes', section: Section = 'pack', season: Season | null = null, notes = '') {
    return { id: `item-${name}`, name, categoryId, section, notes, season };
}

export function makeTemplate(id: string, items: Template['items']): Template {
    return { id, name: `Template ${id}`, items };
}

export const testDefaults: Defaults = {
    categories: [{ id: 'c-clothes', name: 'Clothes' }, { id: 'c-wash', name: 'Washing' }, { id: 'c-home', name: 'Home' }],
    templates:  [
        makeTemplate('a', [item('Socks'), item('Soap', 'c-wash'), item('Lock up', 'c-home', 'prepare')]),
        makeTemplate('b', [item(' SOCKS ', 'c-wash', 'prepare', null, 'other'), item('Shorts', 'c-clothes', 'pack', 'summer'), item('Scarf', 'c-clothes', 'pack', 'winter')]),
    ],
};

export class MemoryStorage implements Storage {
    values      = new Map<string, string>();
    failingKeys = new Set<string>();
    get length() {
        return this.values.size;
    }
    clear() {
        this.values.clear();
    }
    key(index: number) {
        return [...this.values.keys()][index] ?? null;
    }
    getItem(key: string) {
        return this.values.get(key) ?? null;
    }
    removeItem(key: string) {
        this.values.delete(key);
    }
    setItem(key: string, value: string) {
        if (this.failingKeys.has(key)) {
            throw new Error('quota exceeded');
        }
        this.values.set(key, value);
    }
}
