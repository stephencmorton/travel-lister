import { svelte } from '@sveltejs/vite-plugin-svelte';
import { svelteTesting } from '@testing-library/svelte/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    base:    './',
    plugins: [
        svelte(),
        svelteTesting(),
        VitePWA({
            registerType: 'autoUpdate',
            manifest:     {
                name:             'Travel Lister',
                short_name:       'Lister',
                description:      'Packing lists from reusable templates',
                display:          'standalone',
                start_url:        './',
                theme_color:      '#ffffff',
                background_color: '#ffffff',
                icons:            [
                    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
        }),
    ],
    test: {
        environment: 'jsdom',
        include:     ['src/**/*.test.ts'],
        setupFiles:  ['src/test-setup.ts'],
        coverage:    {
            include:    ['src/lib/**/*.ts'],
            exclude:    ['src/lib/test-helpers.ts'],
            thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
        },
    },
});
