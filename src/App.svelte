<script lang="ts">
    import { onMount } from 'svelte';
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
    let installPrompt = $state<BeforeInstallPromptEvent | null>(null);
    let installHelp   = $state(false);
    let installed     = $state(false);

    interface BeforeInstallPromptEvent extends Event {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    }

    const iosInstall = (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
        && !window.matchMedia('(display-mode: standalone)').matches
        && !(navigator as Navigator & { standalone?: boolean }).standalone;
    const chromiumInstall = /Chrome|Chromium|Edg\//.test(navigator.userAgent)
        && !window.matchMedia('(display-mode: standalone)').matches;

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

    async function install() {
        if (iosInstall) {
            installHelp = true;
        } else if (installPrompt) {
            await installPrompt.prompt();
            await installPrompt.userChoice;
            installPrompt = null;
        } else {
            installHelp = true;
        }
    }

    onMount(() => {
        const beforeInstall = (event: Event) => {
            event.preventDefault();
            installPrompt = event as BeforeInstallPromptEvent;
        };
        const onInstalled = () => {
            installed     = true;
            installHelp   = false;
            installPrompt = null;
        };
        window.addEventListener('beforeinstallprompt', beforeInstall);
        window.addEventListener('appinstalled', onInstalled);
        return () => {
            window.removeEventListener('beforeinstallprompt', beforeInstall);
            window.removeEventListener('appinstalled', onInstalled);
        };
    });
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
        {#if !installed && (installPrompt || iosInstall || chromiumInstall)}
            <button type="button" class="install-app" onclick={install}>Install app</button>
        {/if}
    </div>
    {#if installHelp}
        <p class="install-help" role="status">
            {#if iosInstall}
                In Safari, tap Share, then Add to Home Screen.
            {:else}
                In Chrome, open the menu and choose Install Travel Lister.
            {/if}
            <button type="button" onclick={() => (installHelp = false)}>Close</button>
        </p>
    {/if}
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
