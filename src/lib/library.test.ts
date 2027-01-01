import { describe, expect, it } from 'vitest';
import { DEFAULTS } from './defaults';
import {
    clashingTemplates, createCategory, createTemplate, deleteCategory, deleteTemplate, duplicateTemplate, importTemplates, isDefaultTemplate, resolveAll, templatesIncluding,
    ownTemplates, renameCategory, reorderCategories, resolveLibrary, saveTemplate, setCategoryGroup, setCategoryOnlyWhenUsed, setTemplateFavorite,
} from './library';
import { emptyLibrary, newId, normalizeName, type Template } from './model';
import { item, makeTemplate, testDefaults } from './test-helpers';
import { parseTemplatesFile, templatesToYaml } from './yaml';

const resolve  = (data = emptyLibrary(), defaults = testDefaults) => resolveLibrary(data, defaults);
const catNames = (data = emptyLibrary(), defaults = testDefaults) => resolve(data, defaults).categories.map((c) => c.name);

describe('templates', () => {
    it('updates a template without changing its neighbours', () => {
        const first = makeTemplate('a', []);
        const second = makeTemplate('b', []);
        const data = { ...emptyLibrary(), templates: [first, second] };
        expect(saveTemplate(data, { ...first, name: 'Renamed' }).templates).toEqual([{ ...first, name: 'Renamed' }, second]);
    });

    it('are the shipped defaults until the user changes something, with nothing stored', () => {
        expect(resolve()).toEqual({ categories: testDefaults.categories, templates: testDefaults.templates });
    });

    it('can be created, edited, duplicated and deleted', () => {
        const created = createTemplate(emptyLibrary(), '  ');
        let   data    = saveTemplate(created.data, { id: created.id, name: 'Mine', items: [item('Hat')] });
        const copy    = duplicateTemplate(data, created.id, testDefaults);
        const found   = resolve(copy.data).templates.find((t) => t.id === copy.id)!;
        expect(created.data.templates[0].name).toBe('New template');
        expect(found).toMatchObject({ name: 'Mine (copy)', items: [{ name: 'Hat' }] });
        expect(found.items[0].id).not.toBe('item-Hat');
        data = deleteTemplate(copy.data, created.id, testDefaults);
        expect(data.removedTemplates).toEqual([]);
        expect(resolve(data).templates.map((t) => t.id)).toEqual([copy.id, 'a', 'b']);
        expect(() => duplicateTemplate(data, created.id, testDefaults)).toThrow('no longer exists');
    });

    it('that are edited defaults keep the user version across app updates', () => {
        const data    = saveTemplate(emptyLibrary(), makeTemplate('a', [item('My socks')]));
        const updated = { ...testDefaults, templates: [makeTemplate('a', [item('New')]), makeTemplate('b', [item('Improved')]), makeTemplate('c', [])] };
        expect(resolve(data, updated).templates.map((t) => t.items[0]?.name)).toEqual(['My socks', 'Improved', undefined]);
    });

    it('that are deleted defaults stay deleted', () => {
        const data = deleteTemplate(saveTemplate(emptyLibrary(), makeTemplate('a', [])), 'a', testDefaults);
        expect(data.templates).toEqual([]);
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['b']);
    });

    it('that the user changed survive a default being dropped from the app', () => {
        const data = saveTemplate(emptyLibrary(), makeTemplate('a', [item('Kept')]));
        expect(resolve(data, { ...testDefaults, templates: [] }).templates.map((t) => t.id)).toEqual(['a']);
    });
});

describe('categories', () => {
    it('can be created, renamed and reordered', () => {
        let data = createCategory(emptyLibrary(), ' Pets ', testDefaults);
        data     = renameCategory(data, 'c-wash', 'Toiletries', testDefaults);
        const pets = resolve(data).categories.find((c) => c.name === 'Pets')!.id;
        data     = reorderCategories(data, [pets, 'c-clothes', 'c-wash', 'c-home'], testDefaults);
        expect(catNames(data)).toEqual(['Pets', 'Clothes', 'Toiletries', 'Home']);
    });

    it.each(['', '   ', 'home', ' HOME '])('refuse the blank or duplicate name "%s"', (name) => {
        expect(() => createCategory(emptyLibrary(), name, testDefaults)).toThrow();
        expect(() => renameCategory(emptyLibrary(), 'c-wash', name, testDefaults)).toThrow();
    });

    it('cannot be deleted while a template references them', () => {
        expect(() => deleteCategory(emptyLibrary(), 'c-clothes', testDefaults)).toThrow('Template a, Template b');
    });

    it('cannot be deleted while only a hidden default template references them', () => {
        const hidden = { ...emptyLibrary(), settings: { completedToBottom: false, hideDefaultTemplates: true } };
        expect(() => deleteCategory(hidden, 'c-home', testDefaults)).toThrow('Template a');
    });

    it('can be deleted once unreferenced, and stay deleted', () => {
        let data = createCategory(emptyLibrary(), 'Pets', testDefaults);
        data     = deleteCategory(data, data.categories[0].id, testDefaults);
        data     = deleteTemplate(data, 'a', testDefaults);
        data     = deleteCategory(data, 'c-home', testDefaults);
        expect(catNames(data)).toEqual(['Clothes', 'Washing']);
        expect(data.removedCategories).toEqual(['c-home']);
    });

    it('come back if an app update adds a default template that uses a deleted one', () => {
        const data    = { ...emptyLibrary(), removedCategories: ['c-home'], removedTemplates: ['a'] };
        const updated = { ...testDefaults, templates: [...testDefaults.templates, makeTemplate('c', [item('Keys', 'c-home')])] };
        expect(catNames(data)).not.toContain('Home');
        expect(catNames(data, updated)).toContain('Home');
    });

    it('from an app update merge into a user category of the same name', () => {
        const data = createCategory(emptyLibrary(), 'pets', testDefaults);
        const mine = data.categories[0].id;
        const next = {
            categories: [...testDefaults.categories, { id: 'c-pets', name: 'Pets' }],
            templates:  [makeTemplate('p', [item('Leash', 'c-pets')])],
        };
        expect(catNames(data, next).filter((n) => normalizeName(n) === 'pets')).toEqual(['pets']);
        expect(resolve(data, next).templates[0].items[0].categoryId).toBe(mine);
    });

    it('that are unknown are shown as Uncategorized rather than hiding items', () => {
        const data = saveTemplate(emptyLibrary(), makeTemplate('z', [item('Thing', 'missing')]));
        expect(catNames(data)).toContain('Uncategorized');
    });
});

describe('hiding default templates', () => {
    const hidden = { ...emptyLibrary(), settings: { completedToBottom: false, hideDefaultTemplates: true } };

    it('keeps only those the user changed, and can still duplicate a hidden one', () => {
        const data = saveTemplate(hidden, makeTemplate('b', [item('Mine')]));
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['b']);
        expect(() => duplicateTemplate(data, 'a', testDefaults)).not.toThrow();
    });
});

describe('templates files', () => {
    const exported = (data = emptyLibrary()) => parseTemplatesFile(templatesToYaml(resolve(data).categories, ownTemplates(data, testDefaults)));
    const named    = (data: ReturnType<typeof emptyLibrary>, name: string) => resolve(data).templates.filter((t) => t.name === name);

    // a user with their own template, category and category order
    let mine = createCategory(emptyLibrary(), 'Pets', testDefaults);
    mine     = saveTemplate(mine, { id: 'own', name: 'Dog trip', items: [item('Lead', mine.categories[0].id), item('Bowl', 'c-wash', 'prepare', 'summer', 'small')] });
    mine     = reorderCategories(mine, [mine.categories[0].id, 'c-clothes', 'c-wash', 'c-home'], testDefaults);

    it('carry only the templates the user created or changed', () => {
        const data = saveTemplate(mine, makeTemplate('a', [item('Changed')]));
        expect(exported(data).templates.map((t) => t.name).sort()).toEqual(['Dog trip', 'Template a']);
    });

    it('move templates, categories and category order to another device', () => {
        const data = importTemplates(emptyLibrary(), exported(mine), 'keep', testDefaults);
        expect(catNames(data)).toEqual(['Pets', 'Clothes', 'Washing', 'Home']);
        expect(named(data, 'Dog trip')[0].items.map((i) => [i.name, i.section, i.season, i.notes])).toEqual([['Lead', 'pack', null, ''], ['Bowl', 'prepare', 'summer', 'small']]);
    });

    it('move categories and their order when there are no templates to carry', () => {
        let source = createCategory(emptyLibrary(), 'Pets', testDefaults);
        source     = reorderCategories(source, [source.categories[0].id, 'c-clothes', 'c-wash', 'c-home'], testDefaults);
        const file = exported(source);
        expect(file.templates).toEqual([]);
        expect(catNames(importTemplates(emptyLibrary(), file, 'keep', testDefaults))).toEqual(['Pets', 'Clothes', 'Washing', 'Home']);
    });

    it('skip templates that are already identical', () => {
        const data = importTemplates(emptyLibrary(), exported(mine), 'keep', testDefaults);
        expect(clashingTemplates(data, exported(mine), testDefaults)).toEqual([]);
        expect(importTemplates(data, exported(mine), 'keep', testDefaults).templates).toEqual(data.templates);
    });

    it.each([['replace', 1], ['keep', 2]] as const)('can %s a differing template of the same name', (choice, total) => {
        const file  = exported(saveTemplate(emptyLibrary(), makeTemplate('a', [item('Changed')])));
        const clash = { ...emptyLibrary(), settings: { completedToBottom: false, hideDefaultTemplates: true } };
        expect(clashingTemplates(clash, file, testDefaults)).toEqual(['Template a']);
        const data = importTemplates(clash, file, choice, testDefaults);
        const all  = resolve({ ...data, settings: { completedToBottom: false } }).templates.filter((t) => t.name.startsWith('Template a'));
        expect(all).toHaveLength(total);
        expect(all.at(-1)!.items.map((i) => i.name)).toEqual(['Changed']);
    });

    it('restore a deleted default category instead of making a new one', () => {
        let data = deleteTemplate(deleteTemplate(emptyLibrary(), 'a', testDefaults), 'b', testDefaults);
        data     = deleteCategory(data, 'c-wash', testDefaults);
        data     = importTemplates(data, exported(mine), 'keep', testDefaults);
        expect(data.removedCategories).toEqual([]);
        expect(named(data, 'Dog trip')[0].items[1].categoryId).toBe('c-wash');
    });
});

describe('favourites', () => {
    const twice = setTemplateFavorite(setTemplateFavorite(emptyLibrary(), 'a', true), 'a', true);

    it('are recorded once, and can be removed', () => {
        expect(twice.favoriteTemplates).toEqual(['a']);
        expect(setTemplateFavorite(twice, 'a', false).favoriteTemplates).toEqual([]);
    });

    it('stay visible when unchanged defaults are hidden', () => {
        const data = { ...twice, settings: { ...twice.settings, hideDefaultTemplates: true } };
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['a']);
    });

    it('are forgotten when the template is deleted', () => {
        expect(deleteTemplate(twice, 'a', testDefaults).favoriteTemplates).toEqual([]);
    });
});

describe('only-when-used categories', () => {
    const imported = importTemplates(emptyLibrary(), { categories: [{ name: 'Meat' }], templates: [] }, 'keep', testDefaults);

    it('are set by an import for new categories, and can be switched back on', () => {
        const meat = resolve(imported).categories.find((c) => c.name === 'Meat')!;
        expect(meat.onlyWhenUsed).toBe(true);
        const shown = setCategoryOnlyWhenUsed(imported, meat.id, false, testDefaults);
        expect(resolve(shown).categories.find((c) => c.name === 'Meat')!.onlyWhenUsed).toBeUndefined();
    });

    it('are not set on categories that already existed', () => {
        const kept = importTemplates(emptyLibrary(), { categories: [{ name: 'Clothes' }], templates: [] }, 'keep', testDefaults);
        expect(resolve(kept).categories.find((c) => c.name === 'Clothes')!.onlyWhenUsed).toBeUndefined();
    });
});

describe('shipped defaults', () => {
    // stored user data refers to these ids, so they must never change
    it('keep their ids', () => {
        expect(DEFAULTS.categories.map((c) => c.id)).toEqual(['clothing', 'toiletries', 'electronics', 'documents', 'entertainment', 'gifts', 'home', 'outdoor', 'food', 'sports', 'planning'].map((n) => `cat-${n}`));
        expect(DEFAULTS.templates.map((t) => t.id)).toEqual(['weekend', 'week', 'ski', 'kids', 'christmas', 'electronics', 'hiking', 'caribbean', 'international', 'day-hike', 'camping', 'cycling', 'golf', 'running'].map((n) => `tpl-${n}`));
    });

    const categoryIds = new Set(DEFAULTS.categories.map((c) => c.id));

    it('have unique ids and only reference shipped categories', () => {
        const items = DEFAULTS.templates.flatMap((t) => t.items);
        const ids   = [...DEFAULTS.categories, ...DEFAULTS.templates, ...items].map((entry) => entry.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(items.filter((i) => !categoryIds.has(i.categoryId))).toEqual([]);
        expect(isDefaultTemplate('tpl-ski')).toBe(true);
        expect(isDefaultTemplate(newId())).toBe(false);
    });
});

describe('category groups', () => {
    it('reject updates when a category no longer exists', () => {
        expect(() => setCategoryGroup(emptyLibrary(), 'missing', 'Groceries', testDefaults)).toThrow('That category no longer exists.');
        expect(() => setCategoryOnlyWhenUsed(emptyLibrary(), 'missing', true, testDefaults)).toThrow('That category no longer exists.');
    });

    it('are set, trimmed and cleared', () => {
        const grouped = setCategoryGroup(emptyLibrary(), 'c-wash', '  Groceries ', testDefaults);
        expect(resolve(grouped).categories.find((c) => c.id === 'c-wash')).toEqual({ id: 'c-wash', name: 'Washing', group: 'Groceries' });
        const cleared = setCategoryGroup(grouped, 'c-wash', ' ', testDefaults);
        expect(resolve(cleared).categories.find((c) => c.id === 'c-wash')!.group).toBeUndefined();
    });

    it('survive renaming', () => {
        const grouped = setCategoryGroup(emptyLibrary(), 'c-wash', 'Groceries', testDefaults);
        const renamed = renameCategory(grouped, 'c-wash', 'Laundry', testDefaults);
        expect(resolve(renamed).categories.find((c) => c.id === 'c-wash')).toMatchObject({ name: 'Laundry', group: 'Groceries' });
    });

    it('are given to categories an import creates, but not to existing ones', () => {
        const file   = { categories: [{ name: 'Meat', group: 'Groceries' }, { name: 'Clothes', group: 'Groceries' }], templates: [] };
        const found  = (data: ReturnType<typeof emptyLibrary>, name: string) => resolve(data).categories.find((c) => c.name === name);
        const result = importTemplates(emptyLibrary(), file, 'keep', testDefaults);
        expect(found(result, 'Meat')!.group).toBe('Groceries');
        expect(found(result, 'Clothes')!.group).toBeUndefined();
    });
});

describe('included templates', () => {
    const withIncludes = (template: Template, includes: { id: string; name: string }[]): Template => ({ ...template, includes });
    const noHidden     = { ...emptyLibrary(), settings: { completedToBottom: false, hideDefaultTemplates: true } };

    it('follow a template by id, and by name when the id is unknown', () => {
        const data = saveTemplate(emptyLibrary(), withIncludes(makeTemplate('c', []), [{ id: 'gone', name: 'Template b' }]));
        expect(resolve(data).templates.find((t) => t.id === 'c')!.includes).toEqual([{ id: 'b', name: 'Template b' }]);
    });

    it('keep an unmatched include as stored', () => {
        const data = saveTemplate(emptyLibrary(), withIncludes(makeTemplate('c', []), [{ id: 'gone', name: 'Gone' }]));
        expect(resolve(data).templates.find((t) => t.id === 'c')!.includes).toEqual([{ id: 'gone', name: 'Gone' }]);
    });

    it('resolve to a hidden default without showing it', () => {
        const data = saveTemplate(noHidden, withIncludes(makeTemplate('c', []), [{ id: 'a', name: 'Template a' }]));
        expect(resolve(data).templates.map((t) => t.id)).toEqual(['c']);
        expect(resolve(data).templates.find((t) => t.id === 'c')!.includes).toEqual([{ id: 'a', name: 'Template a' }]);
    });

    it('record the current name of a deleted template in the templates that include it', () => {
        const data  = saveTemplate(emptyLibrary(), withIncludes(makeTemplate('c', []), [{ id: 'a', name: 'old name' }]));
        const after = deleteTemplate(data, 'a', testDefaults);
        expect(after.templates[0].includes).toEqual([{ id: 'a', name: 'Template a' }]);
    });

    it('finds the templates that include a given template, hidden ones included', () => {
        const data = saveTemplate(emptyLibrary(), withIncludes(makeTemplate('c', []), [{ id: 'a', name: 'Template a' }]));
        expect(templatesIncluding(resolveAll(data, testDefaults), 'a').map((t) => t.id)).toEqual(['c']);
    });

    it('are copied by duplicate', () => {
        const data = saveTemplate(emptyLibrary(), withIncludes(makeTemplate('c', []), [{ id: 'a', name: 'Template a' }]));
        const copy = duplicateTemplate(data, 'c', testDefaults);
        expect(copy.data.templates.find((t) => t.id === copy.id)!.includes).toEqual([{ id: 'a', name: 'Template a' }]);
    });

    it('link to the file\'s own template on import, and to a later template with the same name', () => {
        const trip  = 'travel-lister: templates\ntemplates:\n  - name: Trip\n    include:\n      - Extra\n      - Later\n  - name: Extra\n    to pack:\n      Clothing: [Hat]\n';
        const data  = importTemplates(emptyLibrary(), parseTemplatesFile(trip), 'keep', testDefaults);
        const extra = resolve(data).templates.find((t) => t.name === 'Extra')!;
        expect(resolve(data).templates.find((t) => t.name === 'Trip')!.includes!.map((i) => i.id)).toEqual([extra.id, expect.any(String)]);

        const later = 'travel-lister: templates\ntemplates:\n  - name: Later\n    to pack:\n      Clothing: [Coat]\n';
        const after = importTemplates(data, parseTemplatesFile(later), 'keep', testDefaults);
        const found = resolve(after).templates.find((t) => t.name === 'Later')!;
        expect(resolve(after).templates.find((t) => t.name === 'Trip')!.includes![1]).toEqual({ id: found.id, name: 'Later' });
    });

    it('ships Week away including Travel electronics', () => {
        const week = DEFAULTS.templates.find((t) => t.name === 'Week away')!;
        expect(week.includes).toEqual([{ id: 'tpl-electronics', name: 'Travel electronics' }]);
    });
});

describe('deleting a template that no longer resolves', () => {
    it('keeps the stored name in the templates that still include it', () => {
        const data  = saveTemplate(emptyLibrary(), { ...makeTemplate('c', []), includes: [{ id: 'gone', name: 'Gone' }] });
        const after = deleteTemplate(data, 'gone', testDefaults);
        expect(after.templates[0].includes).toEqual([{ id: 'gone', name: 'Gone' }]);
    });

    it('imports a file template that has no includes list', () => {
        const file = { categories: [], templates: [{ name: 'Plain', items: [] }] };
        expect(resolve(importTemplates(emptyLibrary(), file, 'keep', testDefaults)).templates.find((t) => t.name === 'Plain')!.includes).toBeUndefined();
    });
});

describe('deleting one of several included templates', () => {
    it('renames only the deleted include', () => {
        const data  = saveTemplate(emptyLibrary(), { ...makeTemplate('c', []), includes: [{ id: 'a', name: 'old' }, { id: 'b', name: 'Template b' }] });
        const after = deleteTemplate(data, 'a', testDefaults);
        expect(after.templates[0].includes).toEqual([{ id: 'a', name: 'Template a' }, { id: 'b', name: 'Template b' }]);
    });
});
