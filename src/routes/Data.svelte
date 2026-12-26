<script lang="ts">
    import ConfirmDialog from '../components/ConfirmDialog.svelte';
    import { download, pickedFile } from '../files';
    import { LIBRARY_KEY, LISTS_KEY, type Store } from '../lib/store.svelte';
    import { parseBackup } from '../lib/transfer';

    let { store }: { store: Store } = $props();

    const KEYS = [{ key: LIBRARY_KEY, title: 'Templates and categories' }, { key: LISTS_KEY, title: 'Lists' }] as const;

    let pending    = $state<string | null>(null);
    let discarding = $state<{ key: typeof LIBRARY_KEY | typeof LISTS_KEY; title: string } | null>(null);
    let message    = $state('');
    let error      = $state('');

    async function choose(event: Event) {
        message = error = '';
        try {
            const content = await pickedFile(event);
            if (content === null) {
                return;
            }
            parseBackup(content);
            pending = content;
        } catch (cause) {
            error = (cause as Error).message;
        }
    }

    function restore() {
        try {
            store.restore(pending!);
            message = 'Backup restored.';
        } catch (cause) {
            error = (cause as Error).message;
        }
        pending = null;
    }
</script>

<h1>Backup</h1>
<p>Your data is stored only in this browser. Export a backup to keep it safe or to move it to another device.</p>

{#each KEYS as { key, title } (key)}
    {#if store.loadErrors[key]}
        <div class="panel error" role="alert">
            <p><strong>{title} could not be read.</strong> {store.loadErrors[key]}</p>
            <div class="actions">
                <button type="button" onclick={() => download(`${key}-damaged`, store.rawData(key))}>Download the stored data</button>
                <button type="button" class="danger" onclick={() => (discarding = { key, title })}>Discard it and start again</button>
            </div>
        </div>
    {/if}
{/each}

<div class="actions">
    <button
        type="button"
        class="primary"
        disabled={Object.keys(store.loadErrors).length > 0}
        onclick={() => download(`travel-lister-${new Date().toISOString().slice(0, 10)}`, store.backup())}
    >
        Export backup
    </button>
    <label class="button">Restore backup<input type="file" accept=".json,application/json" class="visually-hidden" onchange={choose}></label>
</div>
{#if message}<p role="status">{message}</p>{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if pending !== null}
    <ConfirmDialog
        message="Replace all templates, categories and lists on this device with the backup?"
        actions={[{ label: 'Replace everything', danger: true, run: restore }]}
        oncancel={() => (pending = null)}
    />
{/if}
{#if discarding}
    <ConfirmDialog
        message={`Permanently discard the stored ${discarding.title.toLowerCase()}? Download a copy first if you might want to recover them.`}
        actions={[{ label: 'Discard', danger: true, run: () => { store.discard(discarding!.key); discarding = null; } }]}
        oncancel={() => (discarding = null)}
    />
{/if}
