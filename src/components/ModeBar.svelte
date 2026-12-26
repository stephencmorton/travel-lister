<script lang="ts">
    import { onMount, type Snippet } from 'svelte';

    interface Props {
        mode:     'create' | 'template' | 'list' | 'pack';
        title:    string;
        hint:     string;
        listId?:  string;
        actions?: Snippet;
    }

    let { mode, title, hint, listId, actions }: Props = $props();

    // some screens are swapped in without the address changing
    onMount(() => window.scrollTo(0, 0));
</script>

<div class="mode-bar screen {mode}">
    <div class="grow">
        <h1>{title}</h1>
        <p>{hint}</p>
    </div>
    {#if listId}
        <nav class="toggle" aria-label="List view">
            <a href="#/list/{listId}" aria-current={mode === 'list' ? 'page' : undefined}>Edit</a>
            <a href="#/list/{listId}/check" aria-current={mode === 'pack' ? 'page' : undefined}>Checklist</a>
        </nav>
    {/if}
    {@render actions?.()}
</div>
