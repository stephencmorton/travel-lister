<script lang="ts">
    import { pickerOrder, type SectionGroup } from '../lib/generate';
    import { SECTIONS, type Category, type Season, type Section } from '../lib/model';
    import SortableList from './SortableList.svelte';

    interface BoardItem {
        id:         string;
        name:       string;
        notes:      string;
        categoryId: string;
        section:    Section;
        season?:    Season | null;
    }

    interface NewItem {
        name:       string;
        notes:      string;
        categoryId: string;
        section:    Section;
        season:     Season | null;
    }

    interface Props {
        sections:            SectionGroup<Category, BoardItem>[];
        /** The choices for an item's category. */
        categories:          Category[];
        /** The categories in use, in order, for reordering. */
        used:                Category[];
        seasons?:            boolean;
        onchange:            (id: string, changes: Partial<NewItem>) => void;
        onremove:            (id: string) => void;
        /** May return the category's id if adding the item changed it. */
        onadd:               (item: NewItem) => string | void;
        onreorder:           (ids: string[]) => void;
        onreordercategories: (ids: string[]) => void;
    }

    let { sections, categories, used, seasons = false, onchange, onremove, onadd, onreorder, onreordercategories }: Props = $props();

    let openId      = $state('');
    let addingIn    = $state('');
    let quickName   = $state('');
    let name        = $state('');
    let notes       = $state('');
    let categoryId  = $state('');
    let section     = $state<Section>('pack');
    let season      = $state<Season | ''>('');
    // the item to give focus back to when its editor is closed from the keyboard or the Done button
    let returnTo    = '';

    const usedIds      = $derived(new Set(used.map((c) => c.id)));
    const offered      = $derived(pickerOrder(categories.filter((c) => !c.onlyWhenUsed || usedIds.has(c.id)), used));
    const chosen       = $derived(offered.find((c) => c.id === categoryId) ?? offered[0]);
    const optionGroups = $derived(offered.reduce<{ label: string; items: Category[] }[]>((all, category) => {
        const label = category.group ?? '';
        if (all.at(-1)?.label === label) {
            all.at(-1)!.items.push(category);
        } else {
            all.push({ label, items: [category] });
        }
        return all;
    }, []));

    const focus   = (node: HTMLElement) => node.focus();
    const refocus = (id: string) => (node: HTMLElement) => {
        if (returnTo === id) {
            returnTo = '';
            node.focus();
        }
    };

    function close(id: string) {
        // leaving the field first saves what was typed
        (document.activeElement as HTMLElement | null)?.blur();
        returnTo = id;
        openId   = '';
    }

    function escape(event: KeyboardEvent, id: string) {
        if (event.key === 'Escape') {
            close(id);
        }
    }

    /** Saves a name, restoring the old value if it was blanked. */
    function rename(input: HTMLInputElement, item: BoardItem) {
        const value = input.value.trim();
        if (value) {
            onchange(item.id, { name: value });
        } else {
            input.value = item.name;
        }
    }

    function quickAdd(event: SubmitEvent, category: Category, inSection: Section) {
        event.preventDefault();
        if (quickName.trim()) {
            onadd({ name: quickName.trim(), notes: '', categoryId: category.id, section: inSection, season: null });
            quickName = '';
        }
    }

    function add(event: SubmitEvent) {
        event.preventDefault();
        if (name.trim() && chosen) {
            categoryId = onadd({ name: name.trim(), notes: notes.trim(), categoryId: chosen.id, section, season: season || null }) ?? chosen.id;
            name       = '';
            notes      = '';
        }
    }
</script>

{#snippet categoryOptions()}
    {#each optionGroups as { label, items }}
        {#if label}
            <optgroup {label}>
                {#each items as option (option.id)}
                    <option value={option.id}>{option.name}</option>
                {/each}
            </optgroup>
        {:else}
            {#each items as option (option.id)}
                <option value={option.id}>{option.name}</option>
            {/each}
        {/if}
    {/each}
{/snippet}

{#if used.length > 1}
    <details class="panel">
        <summary>Reorder categories</summary>
        <SortableList items={used} label="Category order" onreorder={onreordercategories}>
            {#snippet row(category: Category)}
                <span class="grow">{category.name}</span>
            {/snippet}
        </SortableList>
    </details>
{/if}

{#each sections as group (group.id)}
    <h2>{group.title}</h2>
    <div class="board">
        {#each group.groups as { category, items } (category.id)}
            {const key = $derived(`${group.id}/${category.id}`)}
            <section>
                <h3>{category.name}</h3>
                <SortableList {items} label="{group.title}: {category.name}" {onreorder}>
                    {#snippet row(item: BoardItem)}
                        {#if openId === item.id}
                            <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                            <form class="editor" onsubmit={(e) => { e.preventDefault(); close(item.id); }} onkeydown={(e) => escape(e, item.id)}>
                                <input aria-label="Item name" value={item.name} onchange={(e) => rename(e.currentTarget, item)} {@attach focus}>
                                <input
                                    aria-label="Notes for {item.name}" placeholder="Notes" value={item.notes}
                                    onchange={(e) => onchange(item.id, { notes: e.currentTarget.value.trim() })}
                                >
                                <select aria-label="Category for {item.name}" value={item.categoryId} onchange={(e) => onchange(item.id, { categoryId: e.currentTarget.value })}>
                                    {@render categoryOptions()}
                                </select>
                                <select
                                    aria-label="Section for {item.name}" value={item.section}
                                    onchange={(e) => onchange(item.id, { section: e.currentTarget.value as Section })}
                                >
                                    {#each SECTIONS as option (option.id)}
                                        <option value={option.id}>{option.title}</option>
                                    {/each}
                                </select>
                                {#if seasons}
                                    <select
                                        aria-label="Season for {item.name}"
                                        value={item.season ?? ''}
                                        onchange={(e) => onchange(item.id, { season: (e.currentTarget.value || null) as Season | null })}
                                    >
                                        <option value="">Always</option>
                                        <option value="summer">Summer only</option>
                                        <option value="winter">Winter only</option>
                                    </select>
                                {/if}
                                <div class="actions">
                                    <button type="button" class="danger" aria-label="Remove {item.name}" onclick={() => onremove(item.id)}>Remove</button>
                                    <button type="submit" class="primary">Done</button>
                                </div>
                            </form>
                        {:else}
                            <button type="button" class="item" aria-label="Edit {item.name}" onclick={() => (openId = item.id)} {@attach refocus(item.id)}>
                                {item.name}
                                {#if item.notes}<small>{item.notes}</small>{/if}
                                {#if item.season}<span class="tag">{item.season}</span>{/if}
                            </button>
                        {/if}
                    {/snippet}
                </SortableList>
                {#if addingIn === key}
                    <form onsubmit={(e) => quickAdd(e, category, group.id)}>
                        <input
                            class="quick"
                            aria-label="New item in {category.name} ({group.title})"
                            placeholder="Enter to add, Esc to stop"
                            bind:value={quickName}
                            onkeydown={(e) => e.key === 'Escape' && (addingIn = '')}
                            onblur={() => !quickName.trim() && (addingIn = '')}
                            {@attach focus}
                        >
                    </form>
                {:else}
                    <button type="button" class="add-item" aria-label="Add item to {category.name} ({group.title})" onclick={() => { addingIn = key; quickName = ''; }}>
                        + Add item
                    </button>
                {/if}
            </section>
        {/each}
    </div>
{/each}

{#if categories.length === 0}
    <p>Create a <a href="#/categories">category</a> before adding items.</p>
{:else}
    <h2>Add an item</h2>
    <form class="add-row" onsubmit={add}>
        <input class="grow" aria-label="New item name" placeholder="New item (Enter to add)" bind:value={name}>
        <input class="grow" aria-label="New item notes" placeholder="Notes" bind:value={notes}>
        <select aria-label="New item category" value={chosen.id} onchange={(e) => (categoryId = e.currentTarget.value)}>
            {@render categoryOptions()}
        </select>
        <select aria-label="New item section" bind:value={section}>
            {#each SECTIONS as option (option.id)}
                <option value={option.id}>{option.title}</option>
            {/each}
        </select>
        {#if seasons}
            <select aria-label="New item season" bind:value={season}>
                <option value="">Always</option>
                <option value="summer">Summer only</option>
                <option value="winter">Winter only</option>
            </select>
        {/if}
        <button type="submit" class="primary">Add</button>
    </form>
{/if}
