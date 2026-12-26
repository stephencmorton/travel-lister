<script lang="ts">
    import { LIBRARY_KEY, LISTS_KEY, type Store } from './lib/store.svelte';
    import Categories from './routes/Categories.svelte';
    import Checklist from './routes/Checklist.svelte';
    import Data from './routes/Data.svelte';
    import ListEdit from './routes/ListEdit.svelte';
    import Lists from './routes/Lists.svelte';
    import NewList from './routes/NewList.svelte';
    import TemplateEdit from './routes/TemplateEdit.svelte';
    import Templates from './routes/Templates.svelte';

    let { store }: { store: Store } = $props();

    let hash = $state(location.hash);

    const route  = $derived(hash.replace(/^#\/?/, '').split('/'));
    const page   = $derived(route[0]);
    const broken = $derived(Object.keys(store.loadErrors).length > 0);

    function onhashchange() {
        hash = location.hash;
        window.scrollTo(0, 0);
    }

    function onstorage(event: StorageEvent) {
        for (const key of [LIBRARY_KEY, LISTS_KEY] as const) {
            if (event.key === key || event.key === null) {
                store.load(key);
            }
        }
    }
</script>

<svelte:window {onhashchange} {onstorage} />

<header class="screen">
    <div class="bar">
        <span class="brand"><img src="./icon.svg" alt="">Travel Lister</span>
        <nav>
            <a href="#/" aria-current={['', 'list', 'new'].includes(page) ? 'page' : undefined}>Lists</a>
            <a href="#/templates" aria-current={page === 'templates' ? 'page' : undefined}>Templates</a>
            <a href="#/categories" aria-current={page === 'categories' ? 'page' : undefined}>Categories</a>
            <a href="#/data" aria-current={page === 'data' ? 'page' : undefined}>Backup</a>
        </nav>
    </div>
</header>

{#if broken}
    <p class="error screen" role="alert">Some stored data could not be read. It has been left untouched. See the <a href="#/data">Backup page</a>.</p>
{/if}
{#if store.saveError}
    <p class="error screen" role="alert">{store.saveError}</p>
{/if}

<main>
    {#key hash}
        {#if page === 'new'}
            <NewList {store} fromId={route[1]} />
        {:else if page === 'list' && route[2] === 'check'}
            <Checklist {store} id={route[1]} />
        {:else if page === 'list'}
            <ListEdit {store} id={route[1]} />
        {:else if page === 'templates' && route[1]}
            <TemplateEdit {store} id={route[1]} />
        {:else if page === 'templates'}
            <Templates {store} />
        {:else if page === 'categories'}
            <Categories {store} />
        {:else if page === 'data'}
            <Data {store} />
        {:else}
            <Lists {store} />
        {/if}
    {/key}
</main>
