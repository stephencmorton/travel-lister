export function download(name: string, content: string) {
    const link    = document.createElement('a');
    link.href     = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    link.download = `${name.replace(/[^\w -]+/g, '').trim() || 'travel-lister'}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
}

/** Reads the file picked in a file input, then resets the input so the same file can be picked again. */
export async function pickedFile(event: Event): Promise<string | null> {
    const input   = event.currentTarget as HTMLInputElement;
    const content = await input.files?.[0]?.text();
    input.value   = '';
    return content ?? null;
}
