<script lang="ts">
    import ConfirmDialog from '../components/ConfirmDialog.svelte';
    import { download, pickedFile } from '../files';
    import { resolveAll } from '../lib/library';
    import type { PackingList } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import { listToYaml, parseListFile } from '../lib/yaml';

    let { store }: { store: Store } = $props();

    let deleting = $state<PackingList | null>(null);
    let clashing = $state<PackingList | null>(null);
    let error    = $state('');

    async function importFile(event: Event) {
        error = '';
        try {
            const content = await pickedFile(event);
            if (content === null) {
                return;
            }
            const list = parseListFile(content, resolveAll(store.libraryData));
            if (store.listNamed(list.name)) {
                clashing = list;
            } else {
                store.importList(list, 'keep');
            }
        } catch (cause) {
            error = (cause as Error).message;
        }
    }

    function resolveClash(choice: 'replace' | 'keep') {
        store.importList(clashing!, choice);
        clashing = null;
    }
</script>

<h1>Lists</h1>
<div class="actions">
    <a class="button primary" href="#/new">New list</a>
    <label class="button">Import list<input type="file" accept=".yaml,.yml" class="visually-hidden" onchange={importFile}></label>
</div>
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if store.lists.length === 0}
    <p>No lists yet. Create one from your templates.</p>
{/if}
<ul class="cards">
    {#each store.lists as list (list.id)}
        <li>
            <div class="grow">
                <a href="#/list/{list.id}"><strong>{list.name}</strong></a>
                <small>{[list.departure, list.returnDate].filter(Boolean).join(' to ')} {list.items.length} items</small>
            </div>
            <a class="button" href="#/list/{list.id}/check">Checklist</a>
            <a class="button" href="#/new/{list.id}">Reuse templates</a>
            <button type="button" onclick={() => download(list.name, listToYaml(list), 'yaml')}>Export</button>
            <button type="button" class="danger" onclick={() => (deleting = list)}>Delete</button>
        </li>
    {/each}
</ul>

{#if deleting}
    <ConfirmDialog
        message={`Delete the list "${deleting.name}"? This cannot be undone.`}
        actions={[{ label: 'Delete', danger: true, run: () => { store.deleteList(deleting!.id); deleting = null; } }]}
        oncancel={() => (deleting = null)}
    />
{/if}
{#if clashing}
    <ConfirmDialog
        message={`You already have "${clashing.name}". Replace it, including its check marks, or keep both?`}
        actions={[{ label: 'Keep both', run: () => resolveClash('keep') }, { label: 'Replace', danger: true, run: () => resolveClash('replace') }]}
        oncancel={() => (clashing = null)}
    />
{/if}
