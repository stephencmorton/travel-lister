<script lang="ts">
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import type { Store } from '../lib/store.svelte';

    let { store, id }: { store: Store; id: string } = $props();
</script>

<TemplateEditor {store} templateId={id} oncopy={(copy) => (location.hash = `#/templates/${copy}`)}>
    {#snippet actions()}
        <a class="button" href="#/templates">Back to templates</a>
    {/snippet}
</TemplateEditor>
