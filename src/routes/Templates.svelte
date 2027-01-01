<script lang="ts">
    import ConfirmDialog from '../components/ConfirmDialog.svelte';
    import { download, pickedFile } from '../files';
    import { clashingTemplates, createTemplate, deleteTemplate, duplicateTemplate, importTemplates, isDefaultTemplate, ownTemplates, resolveAll, setTemplateFavorite, templatesIncluding } from '../lib/library';
    import type { Template } from '../lib/model';
    import type { Store } from '../lib/store.svelte';
    import { parseTemplatesFile, templatesToYaml, type TemplatesFile } from '../lib/yaml';

    let { store }: { store: Store } = $props();

    let name     = $state('');
    let deleting = $state<Template | null>(null);
    let clashing = $state<{ file: TemplatesFile; names: string[] } | null>(null);
    let message  = $state('');
    let error    = $state('');
    let view     = $state<'all' | 'mine' | 'favorites'>('all');

    const views   = [{ value: 'all', label: 'All templates' }, { value: 'mine', label: 'My templates' }, { value: 'favorites', label: 'Favourites' }] as const;
    const ownIds  = $derived(new Set(ownTemplates(store.libraryData).map((template) => template.id)));
    const visible = $derived(store.library.templates.filter((template) =>
        view === 'all' || (view === 'mine' ? ownIds.has(template.id) : store.libraryData.favoriteTemplates.includes(template.id)),
    ));

    const includers = $derived(deleting ? templatesIncluding(resolveAll(store.libraryData), deleting.id).map((t) => t.name) : []);

    function exportOwn() {
        download('my-templates', templatesToYaml(resolveAll(store.libraryData).categories, ownTemplates(store.libraryData)), 'yaml');
    }

    function apply(file: TemplatesFile, onClash: 'replace' | 'keep') {
        store.updateLibrary((data) => importTemplates(data, file, onClash));
        clashing = null;
        message  = 'Templates imported.';
    }

    async function importFile(event: Event) {
        message = error = '';
        try {
            const content = await pickedFile(event);
            if (content === null) {
                return;
            }
            const file  = parseTemplatesFile(content);
            const names = clashingTemplates(store.libraryData, file);
            if (names.length > 0) {
                clashing = { file, names };
            } else {
                apply(file, 'keep');
            }
        } catch (cause) {
            error = (cause as Error).message;
        }
    }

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
<div class="actions">
    <button type="button" onclick={exportOwn}>Export my templates</button>
    <label class="button">Import templates<input type="file" accept=".yaml,.yml" class="visually-hidden" onchange={importFile}></label>
</div>
<fieldset class="template-filters">
    <legend>Show templates</legend>
    <div class="filter-options" role="group" aria-label="Template view">
        {#each views as option (option.value)}
            <button type="button" aria-pressed={view === option.value} onclick={() => (view = option.value)}>{option.label}</button>
        {/each}
    </div>
    <label class="choice">
        <input
            type="checkbox"
            checked={store.libraryData.settings.hideDefaultTemplates ?? false}
            onchange={(e) => {
                const hideDefaultTemplates = e.currentTarget.checked;
                store.updateLibrary((data) => ({ ...data, settings: { ...data.settings, hideDefaultTemplates } }));
            }}
        >
        Hide unchanged default templates
    </label>
</fieldset>
{#if message}<p role="status">{message}</p>{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}
<ul class="cards">
    {#each visible as template (template.id)}
        <li>
            <div class="grow">
                <a href="#/templates/{template.id}"><strong>{template.name}</strong></a>
                <small>{template.items.length} items{#if status(template.id)}<span class="tag">{status(template.id)}</span>{/if}</small>
            </div>
            <button
                type="button"
                class="favorite-star"
                aria-pressed={store.libraryData.favoriteTemplates.includes(template.id)}
                aria-label="{store.libraryData.favoriteTemplates.includes(template.id) ? 'Unfavourite' : 'Favourite'} {template.name}"
                onclick={() => store.updateLibrary((data) => setTemplateFavorite(data, template.id, !data.favoriteTemplates.includes(template.id)))}
            ></button>
            <button type="button" onclick={() => store.updateLibrary((data) => duplicateTemplate(data, template.id).data)}>Duplicate</button>
            <button type="button" class="danger" onclick={() => (deleting = template)}>Delete</button>
        </li>
    {/each}
</ul>

{#if deleting}
    <ConfirmDialog
        message={`Permanently delete the template "${deleting.name}"? Lists already made from it are not affected.${includers.length > 0 ? ` It is included by ${includers.join(', ')}, which will warn that it is missing.` : ''}`}
        actions={[{ label: 'Delete', danger: true, run: () => { const { id } = deleting!; store.updateLibrary((data) => deleteTemplate(data, id)); deleting = null; } }]}
        oncancel={() => (deleting = null)}
    />
{/if}
{#if clashing}
    <ConfirmDialog
        message={`These templates already exist with different items: ${clashing.names.join(', ')}. Replace them, or keep both?`}
        actions={[{ label: 'Keep both', run: () => apply(clashing!.file, 'keep') }, { label: 'Replace', danger: true, run: () => apply(clashing!.file, 'replace') }]}
        oncancel={() => (clashing = null)}
    />
{/if}
