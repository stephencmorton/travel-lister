<script lang="ts">
    import ConfirmDialog from '../components/ConfirmDialog.svelte';
    import ModeBar from '../components/ModeBar.svelte';
    import PrintView from '../components/PrintView.svelte';
    import { clearChecks, groupList, updateItem } from '../lib/generate';
    import type { Store } from '../lib/store.svelte';

    let { store, id }: { store: Store; id: string } = $props();

    const list    = $derived(store.lists.find((l) => l.id === id));
    const toBottom = $derived(store.libraryData.settings.completedToBottom);

    let clearing = $state(false);
</script>

{#if !list}
    <p>This list no longer exists. <a href="#/">Back to lists</a></p>
{:else}
    <div class="screen checklist">
        <ModeBar mode="pack" title="Packing: {list.name}" hint="Tick items off." listId={list.id}>
            {#snippet actions()}
                <button type="button" onclick={() => window.print()}>Print</button>
                <button type="button" onclick={() => (clearing = true)}>Clear all checks</button>
            {/snippet}
        </ModeBar>
        <label class="choice">
            <input
                type="checkbox"
                checked={toBottom}
                onchange={(e) => {
                    const completedToBottom = e.currentTarget.checked;
                    store.updateLibrary((data) => ({ ...data, settings: { ...data.settings, completedToBottom } }));
                }}
            >
            Move completed items to the bottom of their category
        </label>

        {#each groupList(list, toBottom) as section (section.id)}
            <h2>{section.title}</h2>
            <div class="board">
                {#each section.groups as group (group.category.id)}
                    <section>
                        <h3>{group.category.name}</h3>
                        <ul>
                            {#each group.items as item (item.id)}
                                <li>
                                    <label class={['check', { done: item.checked }]}>
                                        <input
                                            type="checkbox"
                                            checked={item.checked}
                                            onchange={(e) => {
                                                const checked = e.currentTarget.checked;
                                                store.updateList(list.id, (l) => updateItem(l, item.id, { checked }));
                                            }}
                                        >
                                        <span>{item.name}{#if item.notes}<small>{item.notes}</small>{/if}</span>
                                    </label>
                                </li>
                            {/each}
                        </ul>
                    </section>
                {/each}
            </div>
        {/each}
    </div>
    <PrintView {list} />

    {#if clearing}
        <ConfirmDialog
            message="Uncheck every item on this list?"
            actions={[{ label: 'Clear checks', danger: true, run: () => { store.updateList(id, clearChecks); clearing = false; } }]}
            oncancel={() => (clearing = false)}
        />
    {/if}
{/if}
