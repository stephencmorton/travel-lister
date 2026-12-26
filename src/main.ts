import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';
import { Store } from './lib/store.svelte';

// ask the browser not to evict our data when space runs short
navigator.storage?.persist?.();

const target = document.getElementById('app')!;
let   store: Store;
try {
    store = new Store(localStorage);
} catch (error) {
    const message       = document.createElement('p');
    message.className   = 'error';
    message.role        = 'alert';
    message.textContent = 'Travel Lister cannot start because this browser is not letting it use storage. '
        + `Check the privacy or cookie settings for this site. (${(error as Error).message})`;
    target.append(message);
    throw error;
}
mount(App, { target, props: { store } });
