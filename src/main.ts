import { mount } from 'svelte';
import App from './App.svelte';
import './app.css';
import { Store } from './lib/store.svelte';

// ask the browser not to evict our data when space runs short
navigator.storage?.persist?.();

mount(App, { target: document.getElementById('app')!, props: { store: new Store(localStorage) } });
