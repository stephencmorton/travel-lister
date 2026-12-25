<script lang="ts">
    import PrintView from '../components/PrintView.svelte';
    import SortableList from '../components/SortableList.svelte';
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import { download } from '../files';
    import { addItem, addTemplate, ensureListCategory, groupList, removeItem, reorderItems, reorderListCategories, updateItem } from '../lib/generate';
    import { normalizeName, SECTIONS, type ListItem, type PackingList, type Season, type Section } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import { exportList } from '../lib/transfer';

    let { store, id }: { store: Store; id: string } = $props();

    // prefix marking a select value that names a shared category the list does not have yet
    const SHARED = 'shared:';

    const list    = $derived(store.lists.find((l) => l.id === id));
    const used    = $derived(list ? list.categories.filter((c) => list.items.some((item) => item.categoryId === c.id)) : []);
    const unlisted = $derived(store.library.categories.filter((c) => !list?.categories.some((own) => own.sourceId === c.id || normalizeName(own.name) === normalizeName(c.name))));

    let newName     = $state('');
    let newNotes    = $state('');
    let newCategory = $state('');
    let newSection  = $state<Section>('pack');
    let templateId  = $state('');
    let season      = $state<Season | ''>('');
    let editing     = $state(false);
    let added       = $state('');

    const template = $derived(store.library.templates.find((t) => t.id === templateId));
    const chosen   = $derived(newCategory || list?.categories[0]?.id || (unlisted[0] ? SHARED + unlisted[0].id : ''));

    function update(change: (current: PackingList) => PackingList) {
        store.updateList(id, change);
    }

    /** Turns a category select value into a category of this list. */
    function inList(current: PackingList, value: string) {
        const shared = value.startsWith(SHARED) && store.library.categories.find((c) => SHARED + c.id === value);
        return shared ? ensureListCategory(current, shared) : { list: current, id: value };
    }

    function setCategory(itemId: string, value: string) {
        update((current) => {
            const target = inList(current, value);
            return updateItem(target.list, itemId, { categoryId: target.id });
        });
    }

    function add(event: SubmitEvent) {
        event.preventDefault();
        if (!newName.trim() || !chosen) {
            return;
        }
        update((current) => {
            const target = inList(current, chosen);
            newCategory  = target.id;
            return addItem(target.list, { name: newName, categoryId: target.id, section: newSection, notes: newNotes });
        });
        newName  = '';
        newNotes = '';
    }

    function importTemplate() {
        const before = list!.items.length;
        update((current) => addTemplate(current, template!, season || null, store.library.categories));
        added      = `Added ${list!.items.length - before} items from ${template!.name}.`;
        templateId = '';
        season     = '';
        editing    = false;
    }
</script>

{#snippet categoryOptions()}
    {#each list!.categories as category (category.id)}
        <option value={category.id}>{category.name}</option>
    {/each}
    {#each unlisted as category (category.id)}
        <option value={SHARED + category.id}>{category.name}</option>
    {/each}
{/snippet}

{#if !list}
    <p>This list no longer exists. <a href="#/">Back to lists</a></p>
{:else if editing && template}
    <h1>Edit template before adding</h1>
    <p>Changes here are saved to the template itself.</p>
    <div class="actions">
        <button type="button" onclick={() => (editing = false)}>Back without adding</button>
        <button type="button" class="primary" onclick={importTemplate}>Add to list</button>
    </div>
    {#key templateId}
        <TemplateEditor {store} {templateId} oncopy={(copy) => (templateId = copy)} />
    {/key}
{:else}
    <div class="screen">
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
                <input type="date" value={list.departure} onchange={(e) => { const departure = e.currentTarget.value; update((l) => ({ ...l, departure })); }}>
            </label>
            <label class="field">
                Return
                <input type="date" value={list.returnDate} onchange={(e) => { const returnDate = e.currentTarget.value; update((l) => ({ ...l, returnDate })); }}>
            </label>
        </div>
        <p><small>From: {list.sources.map((s) => (s.season ? `${s.name} (${s.season})` : s.name)).join(', ') || 'no templates'}</small></p>
        <div class="actions">
            <button type="button" class="primary" onclick={() => window.print()}>Print</button>
            <a class="button" href="#/list/{list.id}/check">Checklist</a>
            <a class="button" href="#/new/{list.id}">Reuse templates</a>
            <button type="button" onclick={() => download(list.name, exportList(list))}>Export</button>
        </div>

        <details class="panel">
            <summary>Add a template to this list</summary>
            <div class="actions">
                <select aria-label="Template to add" bind:value={templateId}>
                    <option value="">Choose a template</option>
                    {#each store.library.templates as option (option.id)}
                        {const included = $derived(list.sources.some((s) => s.templateId === option.id))}
                        <option value={option.id} disabled={included}>{option.name}{included ? ' (already added)' : ''}</option>
                    {/each}
                </select>
                {#if template?.items.some((item) => item.season)}
                    <select aria-label="Season" bind:value={season}>
                        <option value="">Common items only</option>
                        <option value="summer">Summer</option>
                        <option value="winter">Winter</option>
                    </select>
                {/if}
                <button type="button" disabled={!template} onclick={() => (editing = true)}>Edit template first</button>
                <button type="button" class="primary" disabled={!template} onclick={importTemplate}>Add to list</button>
            </div>
        </details>
        {#if added}<p role="status">{added}</p>{/if}

        {#if used.length > 1}
            <details class="panel">
                <summary>Reorder categories</summary>
                <SortableList items={used} label="Category order" onreorder={(ids) => update((l) => reorderListCategories(l, ids))}>
                    {#snippet row(category: { id: string; name: string })}
                        <span class="grow">{category.name}</span>
                    {/snippet}
                </SortableList>
            </details>
        {/if}

        {#each groupList(list) as section (section.id)}
            <h2>{section.title}</h2>
            {#each section.groups as group (group.category.id)}
                <h3>{group.category.name}</h3>
                <SortableList items={group.items} label="{section.title}: {group.category.name}" onreorder={(ids) => update((l) => reorderItems(l, ids))}>
                    {#snippet row(item: ListItem)}
                        <input
                            class="grow"
                            aria-label="Item name"
                            value={item.name}
                            onchange={(e) => {
                                const name            = e.currentTarget.value.trim() || item.name;
                                e.currentTarget.value = name;
                                update((l) => updateItem(l, item.id, { name }));
                            }}
                        >
                        <input
                            class="grow"
                            aria-label="Notes for {item.name}"
                            placeholder="Notes"
                            value={item.notes}
                            onchange={(e) => { const notes = e.currentTarget.value; update((l) => updateItem(l, item.id, { notes })); }}
                        >
                        <select aria-label="Category for {item.name}" value={item.categoryId} onchange={(e) => setCategory(item.id, e.currentTarget.value)}>
                            {@render categoryOptions()}
                        </select>
                        <select
                            aria-label="Section for {item.name}"
                            value={item.section}
                            onchange={(e) => { const value = e.currentTarget.value as Section; update((l) => updateItem(l, item.id, { section: value })); }}
                        >
                            {#each SECTIONS as option (option.id)}
                                <option value={option.id}>{option.title}</option>
                            {/each}
                        </select>
                        <button type="button" aria-label="Remove {item.name}" onclick={() => update((l) => removeItem(l, item.id))}>&times;</button>
                    {/snippet}
                </SortableList>
            {/each}
        {/each}

        <h2>Add an item</h2>
        <form class="add-row" onsubmit={add}>
            <input class="grow" aria-label="New item name" placeholder="New item (Enter to add)" bind:value={newName}>
            <input class="grow" aria-label="New item notes" placeholder="Notes" bind:value={newNotes}>
            <select aria-label="New item category" value={chosen} onchange={(e) => (newCategory = e.currentTarget.value)}>
                {@render categoryOptions()}
            </select>
            <select aria-label="New item section" bind:value={newSection}>
                {#each SECTIONS as option (option.id)}
                    <option value={option.id}>{option.title}</option>
                {/each}
            </select>
            <button type="submit" class="primary">Add</button>
        </form>
    </div>
    <PrintView {list} />
{/if}
