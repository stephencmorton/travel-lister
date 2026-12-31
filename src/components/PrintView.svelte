<script lang="ts">
    import { groupList } from '../lib/generate';
    import { arrangeGroups } from '../lib/layout';
    import type { PackingList } from '../lib/model';

    let { list }: { list: PackingList } = $props();

    const dates = $derived([list.departure, list.returnDate].filter(Boolean).join(' to '));
</script>

<div class="print-only">
    <header>
        <h1>{list.name}</h1>
        {#if dates}<p>{dates}</p>{/if}
    </header>
    {#each groupList(list) as section (section.id)}
        <h2>{section.title}</h2>
        <div class="columns">
            {#each arrangeGroups(section.groups, 3) as column}
                <div>
                    {#each column as group (group.category.id)}
                        <div class="print-category">
                            <h3>{group.category.name}</h3>
                            <ul>
                                {#each group.items as item (item.id)}
                                    <li>
                                        <span class="box"></span>
                                        <span>{item.name}{#if item.notes}<small>{item.notes}</small>{/if}</span>
                                    </li>
                                {/each}
                            </ul>
                        </div>
                    {/each}
                </div>
            {/each}
        </div>
    {/each}
</div>
