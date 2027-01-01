import { fireEvent, render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App.svelte';
import { generateList } from './lib/generate';
import { setCategoryGroup, setCategoryOnlyWhenUsed } from './lib/library';
import { LISTS_KEY, Store } from './lib/store.svelte';
import { MemoryStorage } from './lib/test-helpers';

let storage: MemoryStorage;
let store: Store;
const user = userEvent.setup();

beforeEach(() => {
    location.hash = '';
    storage       = new MemoryStorage();
    store         = new Store(storage);
});

function show(hash: string) {
    location.hash = hash;
    return render(App, { props: { store } });
}

function addList() {
    const list = generateList({ name: 'Trip', departure: '', returnDate: '' }, [{ templateId: 'tpl-ski', season: null }], store.library);
    store.addList(list);
    return list;
}

const button   = (name: string | RegExp) => screen.getByRole('button', { name });
const checkbox = (name: string | RegExp) => screen.getByRole('checkbox', { name });
const template = (id: string) => store.library.templates.find((t) => t.id === id)!;

describe('template editor', () => {
    it('asks before changing a default, and a copy leaves the default alone', async () => {
        show('#/templates/tpl-ski');
        await user.click(button('Make a copy'));
        expect(store.library.templates.find((t) => t.name === 'Ski holiday (copy)')).toBeDefined();
        expect(store.libraryData.templates.map((t) => t.id)).not.toContain('tpl-ski');
    });

    it('adds, renames and removes items in the original', async () => {
        show('#/templates/tpl-ski');
        await user.click(button('Edit the original'));
        await user.type(screen.getByLabelText('New item name'), 'Hand warmers{Enter}');
        expect(template('tpl-ski').items.at(-1)).toMatchObject({ name: 'Hand warmers', section: 'pack', season: null });
        expect(screen.getByLabelText('New item name')).toHaveValue('');

        await user.click(button('Edit Ski jacket'));
        const field = screen.getByLabelText('Item name');
        expect(field).toHaveFocus();
        await user.clear(field);
        await user.tab();
        expect(field).toHaveValue('Ski jacket');
        await user.clear(field);
        await user.type(field, 'Shell jacket{Enter}');
        expect(template('tpl-ski').items[0].name).toBe('Shell jacket');
        expect(screen.queryByLabelText('Item name')).not.toBeInTheDocument();
        expect(button('Edit Shell jacket')).toHaveFocus();

        await user.click(button('Edit Shell jacket'));
        await user.selectOptions(screen.getByLabelText('Season for Shell jacket'), 'winter');
        await user.keyboard('{Escape}');
        expect(button('Edit Shell jacket')).toHaveTextContent('winter');

        await user.click(button('Edit Shell jacket'));
        await user.click(button('Remove Shell jacket'));
        expect(template('tpl-ski').items.map((i) => i.name)).not.toContain('Shell jacket');
    });

    it('adds several items in a row under a category, and Escape stops', async () => {
        show('#/templates/tpl-ski');
        await user.click(button('Edit the original'));
        await user.click(button('Add item to Toiletries (To pack)'));
        await user.keyboard('Soap{Enter}Comb{Enter}{Escape}');
        const added = template('tpl-ski').items.slice(-2);
        expect(added.map((i) => [i.name, i.categoryId])).toEqual([['Soap', 'cat-toiletries'], ['Comb', 'cat-toiletries']]);
        expect(screen.queryByPlaceholderText(/Esc to stop/)).not.toBeInTheDocument();
    });
});

describe('default template preview', () => {
    it('shows notes under the same headings as the editor', () => {
        show('#/templates/tpl-ski');
        expect(screen.getByRole('heading', { name: 'To prepare beforehand' })).toBeTruthy();
        expect(screen.getByText('Wax and sharpen edges')).toBeTruthy();
    });
});

describe('favourites', () => {
    it('marks a template and filters the view to it', async () => {
        show('#/templates');
        await user.click(button('Favourite Ski holiday'));
        await user.click(button('Favourites'));
        expect(screen.getByRole('link', { name: 'Ski holiday' })).toBeTruthy();
        expect(screen.queryByRole('link', { name: 'Week away' })).toBeNull();
        expect(button('Unfavourite Ski holiday')).toBeTruthy();
    });
});

describe('category groups', () => {
    it('are set on the categories page and offered as a group in the template editor', async () => {
        show('#/categories');
        fireEvent.change(screen.getByLabelText('Group for Clothing'), { target: { value: 'Wardrobe' } });
        expect(store.libraryData.categories.find((c) => c.name === 'Clothing')?.group).toBe('Wardrobe');
        expect(screen.getByRole('heading', { name: 'Wardrobe' })).toBeTruthy();
    });

    it('appear as option groups in the item editor, after general categories', async () => {
        store.updateLibrary((data) => setCategoryGroup(data, 'cat-food', 'Groceries', undefined));
        show('#/templates/tpl-ski');
        await user.click(button('Edit the original'));
        expect(screen.getByRole('group', { name: 'Groceries' })).toBeTruthy();
    });
});

describe('only-when-used categories', () => {
    beforeEach(() => store.updateLibrary((data) => setCategoryOnlyWhenUsed(data, 'cat-food', true, undefined)));

    it('are left out of a template picker unless the template uses them', async () => {
        show('#/templates/tpl-ski');
        await user.click(button('Edit the original'));
        expect(screen.queryByRole('option', { name: 'Food and drink' })).toBeNull();
        expect(screen.getByRole('option', { name: 'Clothing' })).toBeTruthy();
    });

    it('are offered by a template that uses them', async () => {
        show('#/templates/tpl-day-hike');
        await user.click(button('Edit the original'));
        expect(screen.getByRole('option', { name: 'Food and drink' })).toBeTruthy();
    });

    it('are left out of a list picker unless the list uses them', () => {
        const list = addList();
        show(`#/list/${list.id}`);
        expect(screen.queryByRole('option', { name: 'Food and drink' })).toBeNull();
        expect(screen.getByRole('option', { name: 'Clothing' })).toBeTruthy();
    });

    it('can be switched on and off on the categories page', async () => {
        show('#/categories');
        await user.click(checkbox('Only when used: Clothing'));
        expect(store.libraryData.categories.find((c) => c.id === 'cat-clothing')?.onlyWhenUsed).toBe(true);
    });
});

describe('checklist layout', () => {
    it('can be made compact, which packs the categories into columns', async () => {
        const list = addList();
        show(`#/list/${list.id}/check`);
        expect(document.querySelector('.board.compact')).toBeNull();
        await user.click(screen.getByLabelText('Compact layout'));
        expect(store.libraryData.settings.compact).toBe(true);
        const boards = [...document.querySelectorAll('.board.compact')];
        expect(boards.length).toBeGreaterThan(0);
        expect(boards.every((board) => board.children.length === 3)).toBe(true);
    });
});

describe('install button', () => {
    it('goes away once the app is installed', async () => {
        show('#/');
        await fireEvent(window, new Event('beforeinstallprompt'));
        expect(button('Install')).toBeTruthy();
        await fireEvent(window, new Event('appinstalled'));
        expect(screen.queryByRole('button', { name: 'Install' })).toBeNull();
    });
});

describe('new list flow', () => {
    it('keeps a ticked template when the defaults are then hidden', async () => {
        show('#/new');
        await user.type(screen.getByLabelText('List name'), 'Trip');
        await user.selectOptions(screen.getByLabelText('Season'), 'summer');
        await user.click(checkbox('Ski holiday'));
        await user.click(checkbox('Hide unchanged default templates'));
        expect(screen.queryByRole('checkbox', { name: 'Ski holiday' })).toBeNull();
        await user.click(button('Edit selected templates'));
        expect(button('Make a copy')).toBeTruthy();
        await user.click(button('Done editing'));
        await user.click(button('Generate list'));
        expect(store.lists[0].sources.map((source) => source.templateId)).toEqual(['tpl-ski']);
    });

    it('combines templates in the order ticked, for a season chosen for the whole list', async () => {
        show('#/new');
        await user.type(screen.getByLabelText('List name'), 'Alps');
        await user.click(checkbox('Week away'));
        await user.click(checkbox('Ski holiday'));
        await user.selectOptions(screen.getByLabelText('Season'), 'winter');
        await user.click(button('Generate list'));
        const [list] = store.lists;
        expect(list.name).toBe('Alps');
        expect(list.season).toBe('winter');
        expect(list.sources.map((s) => [s.templateId, s.season])).toEqual([['tpl-week', 'winter'], ['tpl-ski', 'winter']]);
        expect(list.items.map((i) => i.name)).toContain('Warm coat');
        expect(list.items.map((i) => i.name)).not.toContain('Swimsuit');
    });

    it('cannot generate a list until a season is chosen', async () => {
        show('#/new');
        await user.type(screen.getByLabelText('List name'), 'Alps');
        await user.click(checkbox('Ski holiday'));
        expect(button('Generate list').hasAttribute('disabled')).toBe(true);
        await user.selectOptions(screen.getByLabelText('Season'), 'summer');
        expect(button('Generate list').hasAttribute('disabled')).toBe(false);
    });

    it('lets templates be edited before generating', async () => {
        show('#/new');
        await user.type(screen.getByLabelText('List name'), 'Ski');
        await user.selectOptions(screen.getByLabelText('Season'), 'summer');
        await user.click(checkbox('Ski holiday'));
        await user.click(button('Edit selected templates'));
        await user.click(button('Make a copy'));
        await user.type(screen.getByLabelText('New item name'), 'Flask{Enter}');
        await user.click(button('Done editing'));
        await user.click(button('Generate list'));
        expect(store.lists[0].items.map((i) => i.name)).toContain('Flask');
        expect(store.lists[0].sources[0].name).toBe('Ski holiday (copy)');
    });

    it('prefills a reused selection and names deleted templates', () => {
        const list = addList();
        list.sources.push({ templateId: 'gone', name: 'Old trip', season: null });
        show(`#/new/${list.id}`);
        expect(screen.getByRole('alert')).toHaveTextContent('Old trip');
        expect(checkbox('Ski holiday')).toBeChecked();
    });
});

describe('list editing', () => {
    it('adds a template with the season the list was made for, without asking again', async () => {
        const list = generateList({ name: 'Trip', departure: '', returnDate: '', season: 'winter' }, [], store.library);
        store.addList(list);
        show(`#/list/${list.id}`);
        await user.click(screen.getByText('Add a template to this list'));
        await user.selectOptions(screen.getByRole('combobox', { name: 'Template to add' }), 'tpl-ski');
        expect(screen.queryByRole('combobox', { name: 'Season' })).toBeNull();
        await user.click(button('Add to list'));
        expect(store.lists[0].sources.at(-1)).toMatchObject({ templateId: 'tpl-ski', season: 'winter' });
    });

    it('adds and removes items, moving one to a category the list did not have', async () => {
        const { id } = addList();
        show(`#/list/${id}`);
        await user.type(screen.getByLabelText('New item name'), 'Chocolate{Enter}');
        await user.click(button('Edit Chocolate'));
        await user.selectOptions(screen.getByLabelText('Category for Chocolate'), 'Gifts');
        const [list] = store.lists;
        const gifts  = list.categories.find((c) => c.name === 'Gifts')!;
        expect(list.items.find((i) => i.name === 'Chocolate')!.categoryId).toBe(gifts.id);
        await user.click(button('Remove Chocolate'));
        expect(store.lists[0].exclusions).toEqual(['chocolate']);
    });

    it('does not offer a template the list already includes', () => {
        show(`#/list/${addList().id}`);
        expect(screen.getByRole('option', { name: 'Ski holiday (already added)' })).toBeDisabled();
        expect(screen.getByRole('option', { name: 'Christmas' })).toBeEnabled();
    });

    it('keeps adding to a category the list did not have, once it has it', async () => {
        show(`#/list/${addList().id}`);
        await user.selectOptions(screen.getByLabelText('New item category'), 'Gifts');
        await user.type(screen.getByLabelText('New item name'), 'Card{Enter}');
        await user.type(screen.getByLabelText('New item name'), 'Ribbon{Enter}');
        const [list] = store.lists;
        const gifts  = list.categories.find((c) => c.name === 'Gifts')!;
        expect(list.items.slice(-2).map((i) => i.categoryId)).toEqual([gifts.id, gifts.id]);
    });

    it('does not save a return date earlier than the departure', async () => {
        show(`#/list/${addList().id}`);
        await fireEvent.change(screen.getByLabelText('Departure'), { target: { value: '2027-01-05' } });
        await fireEvent.change(screen.getByLabelText('Return'), { target: { value: '2027-01-04' } });
        expect(store.lists[0]).toMatchObject({ departure: '2027-01-05', returnDate: '' });
        expect(screen.getByText(/before the departure/)).toHaveAttribute('role', 'alert');
        await fireEvent.change(screen.getByLabelText('Return'), { target: { value: '2027-01-09' } });
        expect(store.lists[0].returnDate).toBe('2027-01-09');
        expect(screen.queryByText(/before the departure/)).not.toBeInTheDocument();
    });

    it('adds another template and reports how many items were new', async () => {
        const { id, items } = addList();
        show(`#/list/${id}`);
        await user.selectOptions(screen.getByLabelText('Template to add'), 'Christmas');
        await user.click(button('Add to list'));
        expect(screen.getByRole('status')).toHaveTextContent(`Added ${store.lists[0].items.length - items.length} items from Christmas.`);
    });
});

describe('mode indication', () => {
    it.each([
        ['#/new',                 'New list',                      'Choose templates'],
        ['#/templates/tpl-ski',   'Editing template: Ski holiday', 'not existing ones'],
        ['#/list/ID',             'Editing list: Trip',            'only this list'],
        ['#/list/ID/check',       'Packing: Trip',                 'Tick items off'],
    ])('names the mode at %s', (hash, title, hint) => {
        show(hash.replace('ID', addList().id));
        const heading = screen.getByRole('heading', { level: 1, name: title });
        expect(heading.parentElement).toHaveTextContent(hint);
    });
});

describe('templates files', () => {
    const upload = (text: string) => user.upload(screen.getByLabelText('Import templates'), new File([text], 'mine.yaml'));

    it('imports, asks about a differing template, and reports a bad file', async () => {
        show('#/templates');
        // categories can be exported even before any template is the user's own
        expect(button('Export my templates')).toBeEnabled();
        await upload('travel-lister: templates\ntemplates:\n  - name: Ski holiday\n    to pack:\n      Clothing: [Onesie]');
        await user.click(button('Replace'));
        expect(template('tpl-ski').items.map((i) => i.name)).toEqual(['Onesie']);
        await upload('nonsense');
        expect(screen.getByRole('alert')).toHaveTextContent('not a Travel Lister templates file');
    });

    it('can hide the default templates that were not changed', async () => {
        show('#/templates');
        await user.click(checkbox(/Hide unchanged default templates/));
        expect(store.library.templates).toEqual([]);
    });
});

describe('unreadable files', () => {
    it.each([['#/', 'Import list'], ['#/templates', 'Import templates'], ['#/data', 'Restore backup']])('are reported at %s', async (hash, label) => {
        const file = new File(['x'], 'broken.yaml');
        file.text  = () => Promise.reject(new Error('permission lost'));
        show(hash);
        // the Backup page takes another extension, which is not what is being tested
        await userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText(label), file);
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be read');
    });
});

describe('checklist', () => {
    it('saves checks, can move them to the bottom, and clears them after confirmation', async () => {
        const { id } = addList();
        const { container } = show(`#/list/${id}/check`);
        // the hidden print view repeats the headings, so look only in the on-screen part
        const list    = () => container.querySelector<HTMLElement>('.checklist')!;
        const labels  = () => within(list()).getAllByRole('list')[0].textContent!.trim();
        await user.click(within(list()).getByRole('checkbox', { name: 'Ski jacket' }));
        expect(JSON.parse(storage.getItem(LISTS_KEY)!).lists[0].items[0].checked).toBe(true);
        expect(labels().startsWith('Ski jacket')).toBe(true);
        await user.click(checkbox(/Move completed items/));
        expect(labels().startsWith('Ski jacket')).toBe(false);
        await user.click(button('Clear all checks'));
        await user.click(button('Clear checks'));
        expect(store.lists[0].items.some((i) => i.checked)).toBe(false);
    });
});

describe('management screens', () => {
    it('refuses to delete a category in use and says why', async () => {
        show('#/categories');
        await user.click(button('Delete Clothing'));
        expect(screen.getByText(/This category is used by/)).toHaveAttribute('role', 'alert');
    });

    it('deletes a list and a template only after confirmation', async () => {
        addList();
        const lists = show('#/');
        await user.click(button('Delete'));
        await user.click(button('Cancel'));
        expect(store.lists).toHaveLength(1);
        await user.click(button('Delete'));
        await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
        expect(store.lists).toHaveLength(0);
        lists.unmount();
    });

    it('reports unreadable stored data, and discards it only after confirmation', async () => {
        storage.setItem(LISTS_KEY, '{broken');
        store = new Store(storage);
        show('#/data');
        expect(screen.getByRole('button', { name: 'Export backup' })).toBeDisabled();
        await user.click(button('Discard it and start again'));
        await user.click(button('Cancel'));
        expect(storage.getItem(LISTS_KEY)).toBe('{broken');
        await user.click(button('Discard it and start again'));
        await user.click(button('Discard'));
        expect(storage.getItem(LISTS_KEY)).toBeNull();
    });
});
