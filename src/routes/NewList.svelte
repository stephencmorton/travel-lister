<script lang="ts">
    import { untrack } from 'svelte';
    import ModeBar from '../components/ModeBar.svelte';
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import { expandIncludes, generateList, reuseSelection } from '../lib/generate';
    import { ownTemplates, resolveAll, setTemplateFavorite } from '../lib/library';
    import type { Season, Selection, Template } from '../lib/model';
    import type { Store } from '../lib/store.svelte';

    let { store, fromId }: { store: Store; fromId?: string } = $props();

    // the starting values are taken once; later changes to the source list do not alter the form
    const source = untrack(() => store.lists.find((list) => list.id === fromId));
    const reused = untrack(() => (source ? reuseSelection(source, store.library) : { selections: [], missing: [] }));

    let name       = $state(source?.name ?? '');
    let departure  = $state('');
    let returnDate = $state('');
    let season     = $state<Season | ''>(source?.season ?? '');
    let selections = $state<Selection[]>(reused.selections);
    let editing    = $state<string | null>(null);
    let view       = $state<'all' | 'mine' | 'favorites'>('all');

    const views             = [{ value: 'all', label: 'All templates' }, { value: 'mine', label: 'My templates' }, { value: 'favorites', label: 'Favourites' }] as const;
    const ownIds           = $derived(new Set(ownTemplates(store.libraryData).map((template) => template.id)));
    const visibleTemplates = $derived(store.library.templates.filter((template) =>
        view === 'all' || (view === 'mine' ? ownIds.has(template.id) : store.libraryData.favoriteTemplates.includes(template.id)),
    ));

    // hiding a template only removes it from view: one already ticked stays selected
    const all    = $derived(resolveAll(store.libraryData));
    const chosen = $derived(selections.flatMap((selection) => {
        const template = all.templates.find((t) => t.id === selection.templateId);
        return template ? [{ ...selection, template }] : [];
    }));

    function toggle(templateId: string) {
        selections = selections.some((s) => s.templateId === templateId)
            ? selections.filter((s) => s.templateId !== templateId)
            : [...selections, { templateId, season: null }];
    }

    function replace(templateId: string, changes: Partial<Selection>) {
        selections = selections.map((s) => (s.templateId === templateId ? { ...s, ...changes } : s));
    }

    const missingIn = (template: Template) => [...new Set(expandIncludes(template, all.templates).missing)];

    function generate(event: SubmitEvent) {
        event.preventDefault();
        if (!season) {
            return;
        }
        const list = generateList({ name: name.trim() || 'Packing list', departure, returnDate, season }, chosen, all);
        store.addList(list);
        location.hash = `#/list/${list.id}`;
    }
</script>

{#if editing && chosen.length > 0}
    {#key editing}
        <TemplateEditor {store} templateId={editing} oncopy={(id) => { replace(editing!, { templateId: id }); editing = id; }}>
            {#snippet actions()}
                {#each chosen as entry (entry.templateId)}
                    <button type="button" aria-pressed={entry.templateId === editing} onclick={() => (editing = entry.templateId)}>{entry.template.name}</button>
                {/each}
                <button type="button" class="primary" onclick={() => (editing = null)}>Done editing</button>
            {/snippet}
        </TemplateEditor>
    {/key}
{:else}
    <ModeBar mode="create" title="New list" hint="Choose templates to combine." />
    {#if reused.missing.length > 0}
        <p class="error" role="alert">These templates have been deleted or hidden and cannot be reused: {reused.missing.join(', ')}.</p>
    {/if}
    <form onsubmit={generate}>
        <div class="fields">
            <label class="field">List name <input bind:value={name} required></label>
            <label class="field">
                Season
                <select bind:value={season} required>
                    <option value="" disabled>Choose</option>
                    <option value="summer">Summer</option>
                    <option value="winter">Winter</option>
                </select>
            </label>
            <label class="field">Departure (optional) <input type="date" bind:value={departure}></label>
            <label class="field">Return (optional) <input type="date" bind:value={returnDate} min={departure}></label>
        </div>

        <div class="two-column">
            <fieldset>
                <legend>Templates</legend>
                <div class="template-filters">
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
                </div>
                {#each visibleTemplates as template (template.id)}
                    <div class="choice">
                        <label>
                            <input type="checkbox" checked={selections.some((s) => s.templateId === template.id)} onchange={() => toggle(template.id)}>
                            {template.name}
                        </label>
                        <button
                            type="button"
                            class="favorite-star"
                            aria-pressed={store.libraryData.favoriteTemplates.includes(template.id)}
                            aria-label="{store.libraryData.favoriteTemplates.includes(template.id) ? 'Unfavourite' : 'Favourite'} {template.name}"
                            onclick={(event) => {
                                event.preventDefault();
                                store.updateLibrary((data) => setTemplateFavorite(data, template.id, !data.favoriteTemplates.includes(template.id)));
                            }}
                        ></button>
                    </div>
                {/each}
            </fieldset>

            <fieldset>
                <legend>Selected, in order</legend>
                {#if chosen.length === 0}
                    <p>Tick the templates to combine. Where two share an item, the first one selected wins.</p>
                {/if}
                <ol>
                    {#each chosen as entry (entry.templateId)}
                        <li>
                            {entry.template.name}
                            {#if entry.template.includes?.length}<small>includes {entry.template.includes.map((i) => i.name).join(', ')}</small>{/if}
                            {#if missingIn(entry.template).length > 0}
                                <p class="error" role="alert">{entry.template.name} includes {missingIn(entry.template).join(', ')}, which no longer exists. It will be left out.</p>
                            {/if}
                        </li>
                    {/each}
                </ol>
            </fieldset>
        </div>

        <div class="actions">
            <button type="button" disabled={chosen.length === 0} onclick={() => (editing = chosen[0].templateId)}>Edit selected templates</button>
            <button type="submit" class="primary" disabled={chosen.length === 0 || !season}>Generate list</button>
        </div>
    </form>
{/if}
