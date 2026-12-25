<script lang="ts">
    import { duplicateTemplate, isDefaultTemplate, saveTemplate } from '../lib/library';
    import { newId, reorderSubset, SECTIONS, type Season, type Section, type Template, type TemplateItem } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import SortableList from './SortableList.svelte';

    let { store, templateId, oncopy }: { store: Store; templateId: string; oncopy: (id: string) => void } = $props();

    const template   = $derived(store.library.templates.find((t) => t.id === templateId));
    const categories = $derived(store.library.categories);
    // a default that the user has not yet changed: offer to edit a copy instead
    const untouched  = $derived(isDefaultTemplate(templateId) && !store.libraryData.templates.some((t) => t.id === templateId));

    let editOriginal = $state(false);
    let name         = $state('');
    let categoryId   = $state('');
    let section      = $state<Section>('pack');
    let season       = $state<Season | ''>('');

    function save(changes: Partial<Template>) {
        store.updateLibrary((data) => saveTemplate(data, { ...template!, ...changes }));
    }

    function change(id: string, changes: Partial<TemplateItem>) {
        save({ items: template!.items.map((item) => (item.id === id ? { ...item, ...changes } : item)) });
    }

    /** Saves a required name field, restoring the old value if it was blanked. */
    function rename(input: HTMLInputElement, old: string, apply: (value: string) => void) {
        const value = input.value.trim();
        if (value) {
            apply(value);
        } else {
            input.value = old;
        }
    }

    function add(event: SubmitEvent) {
        event.preventDefault();
        const category = categories.find((c) => c.id === categoryId) ?? categories[0];
        if (name.trim() && category) {
            save({ items: [...template!.items, { id: newId(), name: name.trim(), categoryId: category.id, section, notes: '', season: season || null }] });
            name = '';
        }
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

{#if !template}
    <p>This template no longer exists.</p>
{:else if untouched && !editOriginal}
    <div class="panel">
        <p><strong>{template.name}</strong> is a default template. Edit it directly, or make your own copy and leave the default as it is?</p>
        <div class="actions">
            <button type="button" onclick={() => (editOriginal = true)}>Edit the original</button>
            <button type="button" class="primary" onclick={copy}>Make a copy</button>
        </div>
    </div>
{:else}
    <label class="field">
        Template name
        <input value={template.name} onchange={(e) => rename(e.currentTarget, template.name, (value) => save({ name: value }))}>
    </label>

    <SortableList items={template.items} label="Template items" onreorder={(ids) => save({ items: reorderSubset(template.items, ids) })}>
        {#snippet row(item: TemplateItem)}
            <input class="grow" aria-label="Item name" value={item.name} onchange={(e) => rename(e.currentTarget, item.name, (value) => change(item.id, { name: value }))}>
            <input class="grow" aria-label="Notes for {item.name}" placeholder="Notes" value={item.notes} onchange={(e) => change(item.id, { notes: e.currentTarget.value })}>
            <select aria-label="Category for {item.name}" value={item.categoryId} onchange={(e) => change(item.id, { categoryId: e.currentTarget.value })}>
                {#each categories as category (category.id)}
                    <option value={category.id}>{category.name}</option>
                {/each}
            </select>
            <select aria-label="Section for {item.name}" value={item.section} onchange={(e) => change(item.id, { section: e.currentTarget.value as Section })}>
                {#each SECTIONS as option (option.id)}
                    <option value={option.id}>{option.title}</option>
                {/each}
            </select>
            <select aria-label="Season for {item.name}" value={item.season ?? ''} onchange={(e) => change(item.id, { season: (e.currentTarget.value || null) as Season | null })}>
                <option value="">Always</option>
                <option value="summer">Summer only</option>
                <option value="winter">Winter only</option>
            </select>
            <button type="button" aria-label="Remove {item.name}" onclick={() => save({ items: template.items.filter((other) => other.id !== item.id) })}>&times;</button>
        {/snippet}
    </SortableList>

    {#if categories.length === 0}
        <p>Create a <a href="#/categories">category</a> before adding items.</p>
    {:else}
        <form class="add-row" onsubmit={add}>
            <input class="grow" aria-label="New item name" placeholder="New item (Enter to add)" bind:value={name}>
            <select aria-label="New item category" value={categoryId || categories[0].id} onchange={(e) => (categoryId = e.currentTarget.value)}>
                {#each categories as category (category.id)}
                    <option value={category.id}>{category.name}</option>
                {/each}
            </select>
            <select aria-label="New item section" bind:value={section}>
                {#each SECTIONS as option (option.id)}
                    <option value={option.id}>{option.title}</option>
                {/each}
            </select>
            <select aria-label="New item season" bind:value={season}>
                <option value="">Always</option>
                <option value="summer">Summer only</option>
                <option value="winter">Winter only</option>
            </select>
            <button type="submit" class="primary">Add</button>
        </form>
    {/if}
{/if}
