<script lang="ts" generics="T extends { id: string }">
    import type { Snippet } from 'svelte';
    import { fromAction } from 'svelte/attachments';
    import { dragHandle, dragHandleZone, type DndEvent } from 'svelte-dnd-action';

    interface Props {
        items:     T[];
        label:     string;
        onreorder: (ids: string[]) => void;
        row:       Snippet<[T]>;
    }

    let { items, label, onreorder, row }: Props = $props();

    // follows items, but is overridden while a drag is in progress
    let shown = $derived(items);

    // each list is its own zone type, so rows cannot be dragged between lists
    const type = $props.id();
</script>

<ul
    class="sortable"
    aria-label={label}
    {@attach fromAction(dragHandleZone, () => ({ items: shown, type, flipDurationMs: 0, dropTargetStyle: {} }))}
    onconsider={(event: CustomEvent<DndEvent<T>>) => (shown = event.detail.items)}
    onfinalize={(event: CustomEvent<DndEvent<T>>) => {
        shown = event.detail.items;
        onreorder(shown.map((item) => item.id));
    }}
>
    {#each shown as item (item.id)}
        <li>
            <span class="handle" {@attach fromAction(dragHandle)} aria-label="Drag to reorder">&#8942;&#8942;</span>
            {@render row(item)}
        </li>
    {/each}
</ul>
