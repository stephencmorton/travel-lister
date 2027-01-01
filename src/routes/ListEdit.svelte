<script lang="ts">
    import ItemBoard from '../components/ItemBoard.svelte';
    import ModeBar from '../components/ModeBar.svelte';
    import PrintView from '../components/PrintView.svelte';
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import { download } from '../files';
    import { addItem, addTemplate, ensureListCategory, expandIncludes, groupList, removeItem, reorderItems, reorderListCategories, updateItem, type NewItem } from '../lib/generate';
    import { isDefaultTemplate, resolveAll } from '../lib/library';
    import { normalizeName, type ListItem, type PackingList, type Season } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import { listToYaml } from '../lib/yaml';

    let { store, id }: { store: Store; id: string } = $props();

    // prefix marking a category choice that names a shared category the list does not have yet
    const SHARED = 'shared:';

    const list     = $derived(store.lists.find((l) => l.id === id));
    const used     = $derived(list ? list.categories.filter((c) => list.items.some((item) => item.categoryId === c.id)) : []);
    const unlisted = $derived(store.library.categories.filter((c) => !c.onlyWhenUsed && !list?.categories.some((own) => own.sourceId === c.id || normalizeName(own.name) === normalizeName(c.name))));
    const choices  = $derived([...(list?.categories ?? []), ...unlisted.map((c) => ({ id: SHARED + c.id, name: c.name, group: c.group }))]);

    let templateId = $state('');
    let season     = $state<Season | ''>('');
    let editing    = $state(false);
    let added      = $state('');
    let dateError  = $state('');

    let departureInput = $state<HTMLInputElement>();
    let returnInput    = $state<HTMLInputElement>();

    const all      = $derived(resolveAll(store.libraryData));
    const template = $derived(store.library.templates.find((t) => t.id === templateId));
    const expanded = $derived(template ? expandIncludes(template, all.templates) : { items: [], missing: [] });
    const defaultTemplates = $derived(store.library.templates.filter((t) => isDefaultTemplate(t.id)));
    const myTemplates = $derived(store.library.templates.filter((t) => !isDefaultTemplate(t.id)));

    function templateLabel(id: string, name: string, included: boolean) {
        const favorite = store.libraryData.favoriteTemplates.includes(id) ? '★ ' : '';
        return `${favorite}${name}${included ? ' (already added)' : ''}`;
    }

    function update(change: (current: PackingList) => PackingList) {
        store.updateList(id, change);
    }

    /** Turns a category choice into a category of this list, or nothing if the shared category has since gone. */
    function inList(current: PackingList, value: string) {
        if (!value.startsWith(SHARED)) {
            return { list: current, id: value };
        }
        const shared = store.library.categories.find((c) => SHARED + c.id === value);
        return shared && ensureListCategory(current, shared);
    }

    /** Saves both dates, unless they are the wrong way round; the fields keep what was typed. */
    function saveDates() {
        const departure  = departureInput!.value;
        const returnDate = returnInput!.value;
        dateError        = departure && returnDate && returnDate < departure ? 'The return date is before the departure, so the dates have not been saved.' : '';
        if (!dateError) {
            update((current) => ({ ...current, departure, returnDate }));
        }
    }

    function change(itemId: string, changes: Partial<ListItem>) {
        update((current) => {
            if (changes.categoryId === undefined) {
                return updateItem(current, itemId, changes);
            }
            const target = inList(current, changes.categoryId);
            return target ? updateItem(target.list, itemId, { ...changes, categoryId: target.id }) : current;
        });
    }

    /** Adds an item, returning the id its category has in this list. */
    function add({ name, notes, categoryId, section }: NewItem): string | undefined {
        let used: string | undefined;
        update((current) => {
            const target = inList(current, categoryId);
            used         = target?.id;
            return target ? addItem(target.list, { name, notes, section, categoryId: target.id }) : current;
        });
        return used;
    }

    function importTemplate() {
        const before = list!.items.length;
        update((current) => addTemplate(current, template!, current.season ?? (season || null), all));
        added      = `Added ${list!.items.length - before} items from ${template!.name}.`;
        templateId = '';
        season     = '';
        editing    = false;
    }
</script>

{#if !list}
    <p>This list no longer exists. <a href="#/">Back to lists</a></p>
{:else if editing && template}
    {#key templateId}
        <TemplateEditor {store} {templateId} oncopy={(copy) => (templateId = copy)}>
            {#snippet actions()}
                <button type="button" onclick={() => (editing = false)}>Back without adding</button>
                <button type="button" class="primary" onclick={importTemplate}>Add to list</button>
            {/snippet}
        </TemplateEditor>
    {/key}
{:else}
    <div class="screen">
        <ModeBar mode="list" title="Editing list: {list.name}" hint="Changes affect only this list." listId={list.id}>
            {#snippet actions()}
                <button type="button" class="primary" onclick={() => window.print()}>Print</button>
            {/snippet}
        </ModeBar>
        <div class="fields">
            <label class="field grow">
                List name
                <input
                    value={list.name}
                    onchange={(e) => { const name = e.currentTarget.value.trim() || list.name; e.currentTarget.value = name; update((l) => ({ ...l, name })); }}
                >
            </label>
            <label class="field">
                Departure
                <input type="date" value={list.departure} bind:this={departureInput} onchange={saveDates}>
            </label>
            <label class="field">
                Return
                <input type="date" value={list.returnDate} bind:this={returnInput} onchange={saveDates}>
            </label>
        </div>
        {#if dateError}<p class="error" role="alert">{dateError}</p>{/if}
        <p><small>From: {list.sources.map((s) => (s.season ? `${s.name} (${s.season})` : s.name)).join(', ') || 'no templates'}</small></p>
        <div class="actions">
            <a class="button" href="#/new/{list.id}">Reuse templates</a>
            <button type="button" onclick={() => download(list.name, listToYaml(list), 'yaml')}>Export</button>
        </div>

        <details class="panel">
            <summary>Add a template to this list</summary>
            <div class="actions">
                <select aria-label="Template to add" bind:value={templateId}>
                    <option value="">Choose a template</option>
                    {#if myTemplates.length}
                        <optgroup label="My templates">
                            {#each myTemplates as option (option.id)}
                                {const included = $derived(list.sources.some((s) => s.templateId === option.id))}
                                <option value={option.id} disabled={included}>{templateLabel(option.id, option.name, included)}</option>
                            {/each}
                        </optgroup>
                    {/if}
                    {#if defaultTemplates.length}
                        <optgroup label="Default templates">
                            {#each defaultTemplates as option (option.id)}
                                {const included = $derived(list.sources.some((s) => s.templateId === option.id))}
                                <option value={option.id} disabled={included}>{templateLabel(option.id, option.name, included)}</option>
                            {/each}
                        </optgroup>
                    {/if}
                </select>
                {#if list.season === undefined && expanded.items.some((item) => item.season)}
                    <select aria-label="Season" bind:value={season}>
                        <option value="">Common items only</option>
                        <option value="summer">Summer</option>
                        <option value="winter">Winter</option>
                    </select>
                {/if}
                <button type="button" disabled={!template} onclick={() => (editing = true)}>Edit template first</button>
                <button type="button" class="primary" disabled={!template} onclick={importTemplate}>Add to list</button>
            </div>
            {#if expanded.missing.length > 0}
                <p class="error" role="alert">{template?.name} includes {[...new Set(expanded.missing)].join(', ')}, which no longer exists. It will be left out.</p>
            {/if}
        </details>
        {#if added}<p role="status">{added}</p>{/if}

        <ItemBoard
            sections={groupList(list)}
            categories={choices}
            {used}
            onchange={change}
            onremove={(itemId) => update((l) => removeItem(l, itemId))}
            onadd={add}
            onreorder={(ids) => update((l) => reorderItems(l, ids))}
            onreordercategories={(ids) => update((l) => reorderListCategories(l, ids))}
        />
    </div>
    <PrintView {list} />
{/if}
