export function download(name: string, content: string, extension: 'json' | 'yaml' = 'json') {
    const link    = document.createElement('a');
    link.href     = URL.createObjectURL(new Blob([content], { type: `application/${extension}` }));
    link.download = `${name.replace(/[^\w -]+/g, '').trim() || 'travel-lister'}.${extension}`;
    link.click();
    // some browsers, notably on iOS, may still be reading the file when click() returns
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

/** Reads the file picked in a file input, then resets the input so the same file can be picked again. */
export async function pickedFile(event: Event): Promise<string | null> {
    const input = event.currentTarget as HTMLInputElement;
    try {
        return (await input.files?.[0]?.text()) ?? null;
    } catch (cause) {
        throw new Error(`The file could not be read. (${(cause as Error).message})`);
    } finally {
        input.value = '';
    }
}
