// events dispatched by svelte-dnd-action
declare namespace svelteHTML {
    interface HTMLAttributes<T> {
        onconsider?: (event: CustomEvent<import('svelte-dnd-action').DndEvent<any>>) => void;
        onfinalize?: (event: CustomEvent<import('svelte-dnd-action').DndEvent<any>>) => void;
    }
}
