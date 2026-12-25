<script lang="ts">
    import ConfirmDialog from '../components/ConfirmDialog.svelte';
    import { createTemplate, deleteTemplate, duplicateTemplate, isDefaultTemplate } from '../lib/library';
    import type { Template } from '../lib/model';
    import type { Store } from '../lib/store.svelte';

    let { store }: { store: Store } = $props();

    let name     = $state('');
    let deleting = $state<Template | null>(null);

    function create(event: SubmitEvent) {
        event.preventDefault();
        store.updateLibrary((data) => {
            const result  = createTemplate(data, name);
            location.hash = `#/templates/${result.id}`;
            return result.data;
        });
    }

    function status(id: string): string {
        if (!isDefaultTemplate(id)) {
            return '';
        }
        return store.libraryData.templates.some((t) => t.id === id) ? 'default, edited' : 'default';
    }
</script>

<h1>Templates</h1>
<form class="add-row" onsubmit={create}>
    <input class="grow" aria-label="New template name" placeholder="New template name" bind:value={name} required>
    <button type="submit" class="primary">Create template</button>
</form>
<ul class="cards">
    {#each store.library.templates as template (template.id)}
        <li>
            <div class="grow">
                <a href="#/templates/{template.id}"><strong>{template.name}</strong></a>
                <small>{template.items.length} items {status(template.id)}</small>
            </div>
            <button type="button" onclick={() => store.updateLibrary((data) => duplicateTemplate(data, template.id).data)}>Duplicate</button>
            <button type="button" class="danger" onclick={() => (deleting = template)}>Delete</button>
        </li>
    {/each}
</ul>

{#if deleting}
    <ConfirmDialog
        message={`Permanently delete the template "${deleting.name}"? Lists already made from it are not affected.`}
        actions={[{ label: 'Delete', danger: true, run: () => { const { id } = deleting!; store.updateLibrary((data) => deleteTemplate(data, id)); deleting = null; } }]}
        oncancel={() => (deleting = null)}
    />
{/if}
