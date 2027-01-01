<script lang="ts">
    import type { Snippet } from 'svelte';
    import { groupItems, reorderTemplateCategories, usedCategories } from '../lib/generate';
    import { duplicateTemplate, isDefaultTemplate, resolveAll, saveTemplate } from '../lib/library';
    import { newId, reorderSubset, type Template } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import ItemBoard from './ItemBoard.svelte';
    import ModeBar from './ModeBar.svelte';

    let { store, templateId, oncopy, actions }: { store: Store; templateId: string; oncopy: (id: string) => void; actions: Snippet } = $props();

    const library    = $derived(resolveAll(store.libraryData));
    const template   = $derived(library.templates.find((t) => t.id === templateId));
    const categories = $derived(library.categories);
    const used       = $derived(usedCategories(template?.items ?? [], categories));
    const included   = $derived(template?.includes ?? []);
    const addable    = $derived(library.templates.filter((t) => t.id !== templateId && !included.some((i) => i.id === t.id)));
    // a default that the user has not yet changed: offer to edit a copy instead
    const untouched  = $derived(isDefaultTemplate(templateId) && !store.libraryData.templates.some((t) => t.id === templateId));

    let editOriginal = $state(false);

    function save(changes: Partial<Template>) {
        store.updateLibrary((data) => saveTemplate(data, { ...template!, ...changes }));
    }

    function copy() {
        let id = '';
        store.updateLibrary((data) => {
            const result = duplicateTemplate(data, templateId);
            id           = result.id;
            return result.data;
        });
        oncopy(id);
    }
</script>

<ModeBar mode="template" title="Editing template: {template?.name ?? 'unknown'}" hint="Changes affect future lists, not existing ones." {actions} />

{#if !template}
    <p>This template no longer exists.</p>
{:else if untouched && !editOriginal}
    <div class="panel">
        <p><strong>{template.name}</strong> is a default template. Edit it directly, or make your own copy and leave the default as it is?</p>
        <div class="actions">
            <button type="button" onclick={() => (editOriginal = true)}>Edit the original</button>
            <button type="button" class="primary" onclick={copy}>Make a copy</button>
        </div>
        <div class="template-preview">
            {#if included.length > 0}<p>Includes: {included.map((i) => i.name).join(', ')}</p>{/if}
            {#each groupItems(used, template.items) as group (group.id)}
                <h2>{group.title}</h2>
                {#each group.groups as { category, items } (category.id)}
                    <h3>{category.name}</h3>
                    <ul>
                        {#each items as item (item.id)}
                            <li>{item.name}{#if item.notes} <small>{item.notes}</small>{/if}{#if item.season} <small>({item.season})</small>{/if}</li>
                        {/each}
                    </ul>
                {/each}
            {/each}
        </div>
    </div>
{:else}
    <label class="field">
        Template name
        <input value={template.name} onchange={(e) => { const name = e.currentTarget.value.trim() || template.name; e.currentTarget.value = name; save({ name }); }}>
    </label>

    <details class="panel">
        <summary>Included templates ({included.length})</summary>
        <ul class="included">
            {#each included as include (include.id)}
                <li>
                    <span class="grow">{include.name}</span>
                    {#if !library.templates.some((t) => t.id === include.id)}<small class="missing" title="This template no longer exists, so it is left out">missing</small>{/if}
                    <button type="button" class="danger" aria-label="Remove {include.name}" onclick={() => save({ includes: included.filter((i) => i.id !== include.id) })}>Remove</button>
                </li>
            {:else}
                <li><small>None. Items from included templates are added when a list is generated.</small></li>
            {/each}
            <li>
                <select aria-label="Include a template" onchange={(e) => {
                    const found = addable.find((t) => t.id === e.currentTarget.value);
                    if (found) {
                        save({ includes: [...included, { id: found.id, name: found.name }] });
                    }
                }}>
                    <option value="">Add a template</option>
                    {#each addable as option (option.id)}
                        <option value={option.id}>{option.name}</option>
                    {/each}
                </select>
            </li>
        </ul>
    </details>

    <ItemBoard
        sections={groupItems(used, template.items)}
        {categories}
        {used}
        seasons
        onchange={(id, changes) => save({ items: template.items.map((item) => (item.id === id ? { ...item, ...changes } : item)) })}
        onremove={(id) => save({ items: template.items.filter((item) => item.id !== id) })}
        onadd={(item) => save({ items: [...template.items, { ...item, id: newId() }] })}
        onreorder={(ids) => save({ items: reorderSubset(template.items, ids) })}
        onreordercategories={(ids) => save({ items: reorderTemplateCategories(template.items, ids) })}
    />
{/if}
