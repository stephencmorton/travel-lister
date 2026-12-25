<script lang="ts">
    export interface Action {
        label:   string;
        run:     () => void;
        danger?: boolean;
    }

    let { message, actions, oncancel }: { message: string; actions: Action[]; oncancel: () => void } = $props();
</script>

<dialog {@attach (dialog: HTMLDialogElement) => dialog.showModal()} {oncancel}>
    <p>{message}</p>
    <div class="actions">
        <button type="button" onclick={oncancel}>Cancel</button>
        {#each actions as action (action.label)}
            <button type="button" class={action.danger ? 'danger' : 'primary'} onclick={action.run}>{action.label}</button>
        {/each}
    </div>
</dialog>
