<script lang="ts">
    import SortableList from '../components/SortableList.svelte';
    import { createCategory, deleteCategory, renameCategory, reorderCategories, resolveAll, templatesUsingCategory } from '../lib/library';
    import type { Category, LibraryData } from '../lib/model';
    import type { Store } from '../lib/store.svelte';

    let { store }: { store: Store } = $props();

    let name  = $state('');
    let error = $state('');

    // counts include hidden default templates, as deletion does
    const all = $derived(resolveAll(store.libraryData));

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

{#snippet usage(count: number)}
    <small>{count} {count === 1 ? 'template' : 'templates'}</small>
{/snippet}

<SortableList items={store.library.categories} label="Categories" onreorder={(ids) => attempt((data) => reorderCategories(data, ids))}>
    {#snippet row(category: Category)}
        <input
            class="grow"
            aria-label="Category name"
            value={category.name}
            onchange={(e) => { if (!attempt((data) => renameCategory(data, category.id, e.currentTarget.value))) e.currentTarget.value = category.name; }}
        >
        {@render usage(templatesUsingCategory(all, category.id).length)}
        <button type="button" class="danger" aria-label="Delete {category.name}" onclick={() => attempt((data) => deleteCategory(data, category.id))}>Delete</button>
    {/snippet}
</SortableList>

<form class="add-row" onsubmit={create}>
    <input class="grow" aria-label="New category name" placeholder="New category" bind:value={name}>
    <button type="submit" class="primary">Add</button>
</form>
