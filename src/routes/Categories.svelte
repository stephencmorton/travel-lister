<script lang="ts">
    import SortableList from '../components/SortableList.svelte';
    import { createCategory, deleteCategory, renameCategory, reorderCategories, resolveAll, setCategoryGroup, setCategoryOnlyWhenUsed, templatesUsingCategory } from '../lib/library';
    import type { Category, LibraryData } from '../lib/model';
    import type { Store } from '../lib/store.svelte';

    let { store }: { store: Store } = $props();

    let name  = $state('');
    let error = $state('');

    // counts include hidden default templates, as deletion does
    const all    = $derived(resolveAll(store.libraryData));
    const groups = $derived([...new Set(store.library.categories.flatMap((c) => (c.group ? [c.group] : [])))].sort());

    /** Applies a change, showing why if it is refused. */
    function attempt(change: (data: LibraryData) => LibraryData): boolean {
        try {
            store.updateLibrary(change);
            error = '';
            return true;
        } catch (cause) {
            error = (cause as Error).message;
            return false;
        }
    }

    function create(event: SubmitEvent) {
        event.preventDefault();
        if (attempt((data) => createCategory(data, name))) {
            name = '';
        }
    }
</script>

<h1>Categories</h1>
<p>Shared by all templates. Existing lists keep the names they were created with.</p>
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#snippet categoryList(items: Category[], label: string)}
    <SortableList {items} {label} onreorder={(ids) => attempt((data) => reorderCategories(data, ids))}>
        {#snippet row(category: Category)}
            <input
                class="grow"
                aria-label="Category name"
                value={category.name}
                onchange={(e) => { if (!attempt((data) => renameCategory(data, category.id, e.currentTarget.value))) e.currentTarget.value = category.name; }}
            >
            <input
                class="group"
                aria-label="Group for {category.name}"
                placeholder="Group"
                value={category.group ?? ''}
                onchange={(e) => { if (!attempt((data) => setCategoryGroup(data, category.id, e.currentTarget.value))) e.currentTarget.value = category.group ?? ''; }}
            >
            <label class="only-when-used">
                <input
                    type="checkbox"
                    aria-label="Only when used: {category.name}"
                    checked={category.onlyWhenUsed ?? false}
                    onchange={(e) => { if (!attempt((data) => setCategoryOnlyWhenUsed(data, category.id, e.currentTarget.checked))) e.currentTarget.checked = !e.currentTarget.checked; }}
                >
                <small>Only when used</small>
            </label>
            {@render usage(templatesUsingCategory(all, category.id).length)}
            <button type="button" class="danger" aria-label="Delete {category.name}" onclick={() => attempt((data) => deleteCategory(data, category.id))}>Delete</button>
        {/snippet}
    </SortableList>
{/snippet}

{#snippet usage(count: number)}
    <small class="usage">{count} {count === 1 ? 'template' : 'templates'}</small>
{/snippet}

{#if groups.length > 0}<h2>General</h2>{/if}
{@render categoryList(store.library.categories.filter((c) => !c.group), 'Categories')}
{#each groups as group (group)}
    <h2>{group}</h2>
    {@render categoryList(store.library.categories.filter((c) => c.group === group), `Categories: ${group}`)}
{/each}

<form class="add-row" onsubmit={create}>
    <input class="grow" aria-label="New category name" placeholder="New category" bind:value={name}>
    <button type="submit" class="primary">Add</button>
</form>
