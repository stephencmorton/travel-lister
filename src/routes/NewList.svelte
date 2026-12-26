<script lang="ts">
    import { untrack } from 'svelte';
    import ModeBar from '../components/ModeBar.svelte';
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import { generateList, reuseSelection } from '../lib/generate';
    import type { Season, Selection } from '../lib/model';
    import type { Store } from '../lib/store.svelte';

    let { store, fromId }: { store: Store; fromId?: string } = $props();

    // the starting values are taken once; later changes to the source list do not alter the form
    const source = untrack(() => store.lists.find((list) => list.id === fromId));
    const reused = untrack(() => (source ? reuseSelection(source, store.library) : { selections: [], missing: [] }));

    let name       = $state(source?.name ?? '');
    let departure  = $state('');
    let returnDate = $state('');
    let selections = $state<Selection[]>(reused.selections);
    let editing    = $state<string | null>(null);

    const chosen = $derived(selections.flatMap((selection) => {
        const template = store.library.templates.find((t) => t.id === selection.templateId);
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

    function generate(event: SubmitEvent) {
        event.preventDefault();
        const list = generateList({ name: name.trim() || 'Packing list', departure, returnDate }, chosen, store.library);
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
            <label class="field">Departure (optional) <input type="date" bind:value={departure}></label>
            <label class="field">Return (optional) <input type="date" bind:value={returnDate} min={departure}></label>
        </div>

        <div class="two-column">
            <fieldset>
                <legend>Templates</legend>
                {#each store.library.templates as template (template.id)}
                    <label class="choice">
                        <input type="checkbox" checked={selections.some((s) => s.templateId === template.id)} onchange={() => toggle(template.id)}>
                        {template.name}
                    </label>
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
                            {#if entry.template.items.some((item) => item.season)}
                                <select
                                    aria-label="Season for {entry.template.name}"
                                    value={entry.season ?? ''}
                                    onchange={(e) => replace(entry.templateId, { season: (e.currentTarget.value || null) as Season | null })}
                                >
                                    <option value="">Common items only</option>
                                    <option value="summer">Summer</option>
                                    <option value="winter">Winter</option>
                                </select>
                            {/if}
                        </li>
                    {/each}
                </ol>
            </fieldset>
        </div>

        <div class="actions">
            <button type="button" disabled={chosen.length === 0} onclick={() => (editing = chosen[0].templateId)}>Edit selected templates</button>
            <button type="submit" class="primary" disabled={chosen.length === 0}>Generate list</button>
        </div>
    </form>
{/if}
