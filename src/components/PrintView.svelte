<script lang="ts">
    import { groupList } from '../lib/generate';
    import type { PackingList } from '../lib/model';

    let { list }: { list: PackingList } = $props();

    const dates = $derived([list.departure, list.returnDate].filter(Boolean).join(' to '));
</script>

<div class="print-only">
    <h1>{list.name} {#if dates}<small>{dates}</small>{/if}</h1>
    {#each groupList(list) as section (section.id)}
        <h2>{section.title}</h2>
        <div class="columns">
            {#each section.groups as group (group.category.id)}
                <div class="print-category">
                    <h3>{group.category.name}</h3>
                    <ul>
                        {#each group.items as item (item.id)}
                            <li>
                                <span class="box"></span>
                                <span>{item.name}{#if item.notes}<em>{` - ${item.notes}`}</em>{/if}</span>
                            </li>
                        {/each}
                    </ul>
                </div>
            {/each}
        </div>
    {/each}
</div>
