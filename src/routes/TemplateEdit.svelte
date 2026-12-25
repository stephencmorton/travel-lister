<script lang="ts">
    import TemplateEditor from '../components/TemplateEditor.svelte';
    import type { Store } from '../lib/store.svelte';

    let { store, id }: { store: Store; id: string } = $props();
</script>

<p><a href="#/templates">Back to templates</a></p>
<TemplateEditor {store} templateId={id} oncopy={(copy) => (location.hash = `#/templates/${copy}`)} />
