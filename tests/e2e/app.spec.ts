import { expect, test, type Page } from '@playwright/test';

async function createList(page: Page, name: string, templates: string[]) {
    await page.goto('./#/new');
    await page.getByLabel('List name').fill(name);
    await page.getByLabel('Season').selectOption('summer');
    for (const template of templates) {
        await page.getByRole('checkbox', { name: template }).check();
    }
    await page.getByRole('button', { name: 'Generate list' }).click();
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
}

/** Drags the handle of one row onto another row with the mouse. */
async function drag(page: Page, list: string, from: number, to: number) {
    const rows   = page.getByRole('list', { name: list }).getByRole('listitem');
    const start  = (await rows.nth(from).getByLabel('Drag to reorder').boundingBox())!;
    const target = (await rows.nth(to).boundingBox())!;
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(start.x + start.width / 2, target.y + target.height / 2, { steps: 10 });
    await page.mouse.up();
}

const values = (page: Page, list: string) =>
    page.getByRole('list', { name: list }).getByRole('button', { name: /^Edit / }).evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')));

test('a list made from two templates keeps its checks across a reload', async ({ page }) => {
    await createList(page, 'Alps', ['Ski holiday', 'Travel electronics']);
    await page.getByRole('link', { name: 'Checklist', exact: true }).click();
    await page.getByRole('checkbox', { name: 'Ski jacket' }).check();
    await page.reload();
    await expect(page.getByRole('checkbox', { name: 'Ski jacket' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Power bank' })).not.toBeChecked();
});

test('editing a template does not change an existing list', async ({ page }) => {
    await createList(page, 'Alps', ['Ski holiday']);
    const listUrl = page.url();
    await page.goto('./#/templates/tpl-ski');
    await page.getByRole('button', { name: 'Edit the original' }).click();
    await page.getByRole('button', { name: 'Edit Ski jacket' }).click();
    await page.getByRole('button', { name: 'Remove Ski jacket' }).click();
    await page.goto(listUrl);
    await expect(page.getByRole('button', { name: 'Edit Ski jacket' })).toBeVisible();
});

test('an item is edited in place, saved by Enter, Escape or clicking elsewhere', async ({ page }) => {
    await createList(page, 'Alps', ['Ski holiday']);
    const open = (name: string) => page.getByRole('button', { name: `Edit ${name}` }).click();
    await open('Ski jacket');
    await page.getByLabel('Item name', { exact: true }).fill('Shell jacket');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Item name', { exact: true })).toHaveCount(0);
    await open('Shell jacket');
    await page.getByLabel('Notes for Shell jacket').fill('the red one');
    await page.keyboard.press('Escape');
    await open('Ski pants');
    await page.getByLabel('Item name', { exact: true }).fill('Bib trousers');
    await open('Helmet');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Edit Shell jacket' })).toContainText('the red one');
    await expect(page.getByRole('button', { name: 'Edit Bib trousers' })).toBeVisible();
});

test('items can be reordered by dragging, and the order is saved', async ({ page }) => {
    await createList(page, 'Alps', ['Ski holiday']);
    const group  = 'To pack: Sports gear';
    const before = await values(page, group);
    await drag(page, group, 0, 2);
    const expected = [before[1], before[2], before[0], ...before.slice(3)];
    // the drop is applied after a short animation
    await expect.poll(() => values(page, group)).toEqual(expected);
    await page.reload();
    await expect.poll(() => values(page, group)).toEqual(expected);
});

test('categories can be reordered by dragging', async ({ page }) => {
    await page.goto('./#/categories');
    const names = () => page.getByLabel('Category name', { exact: true }).evaluateAll((inputs) => inputs.map((i) => (i as HTMLInputElement).value));
    await drag(page, 'Categories', 1, 0);
    await page.reload();
    expect((await names()).slice(0, 2)).toEqual(['Toiletries', 'Clothing']);
});

test('a list and a backup can be moved to another browser', async ({ page, browser }, testInfo) => {
    await createList(page, 'Alps', ['Ski holiday']);
    const save = async (button: string) => {
        const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()]);
        const path       = testInfo.outputPath(download.suggestedFilename());
        await download.saveAs(path);
        return path;
    };
    const listFile = await save('Export');
    await page.goto('./#/data');
    const backupFile = await save('Export backup');

    const other = await (await browser.newContext()).newPage();
    await other.goto('./');
    await other.getByLabel('Import list').setInputFiles(listFile);
    await expect(other.getByRole('link', { name: 'Alps', exact: true })).toBeVisible();
    await other.goto('./#/data');
    await other.getByLabel('Restore backup').setInputFiles(backupFile);
    await other.getByRole('button', { name: 'Replace everything' }).click();
    await expect(other.getByRole('status')).toHaveText('Backup restored.');
});

test('your own templates can be moved to another browser', async ({ page, browser }, testInfo) => {
    await page.goto('./#/templates');
    await page.getByLabel('New template name').fill('Dog trip');
    await page.getByRole('button', { name: 'Create template' }).click();
    await page.getByLabel('New item name').fill('Lead');
    await page.keyboard.press('Enter');
    await page.getByRole('link', { name: 'Back to templates' }).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export my templates' }).click()]);
    expect(download.suggestedFilename()).toBe('my-templates.yaml');
    const path = testInfo.outputPath('my-templates.yaml');
    await download.saveAs(path);

    const other = await (await browser.newContext()).newPage();
    await other.goto('./#/templates');
    await other.getByLabel('Import templates').setInputFiles(path);
    await other.getByLabel('Hide unchanged default templates').check();
    await expect(other.getByRole('listitem')).toHaveCount(1);
    await expect(other.getByRole('link', { name: 'Dog trip' })).toBeVisible();
});

test('printing shows only the packing layout', async ({ page }) => {
    await createList(page, 'Alps', ['Week away', 'Ski holiday']);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation')).toBeHidden();
    await expect(page.locator('.print-only')).toBeVisible();
    await expect(page.locator('.print-only .box').first()).toBeVisible();
    await expect(page.locator('.print-only li', { hasText: 'Service skis' }).locator('small')).toHaveText('Wax and sharpen edges');
    await expect(page.getByRole('button', { name: 'Print' })).toBeHidden();
});

test('works offline once loaded', async ({ page, context }) => {
    await page.goto('./');
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
    });
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Lists' })).toBeVisible();
});

test('each new screen opens at the top', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 500 });
    const top        = () => expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    const scrollDown = async () => {
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    };
    await page.goto('./#/new');
    await page.getByLabel('List name').fill('Alps');
    await page.getByLabel('Season').selectOption('summer');
    await page.getByRole('checkbox', { name: 'Ski holiday' }).check();
    // these steps stay at the same address
    await scrollDown();
    await page.getByRole('button', { name: 'Edit selected templates' }).click();
    await top();
    await page.getByRole('button', { name: 'Edit the original' }).click();
    await scrollDown();
    await page.getByRole('button', { name: 'Done editing' }).dispatchEvent('click');
    await top();
    // and this one moves to another
    await scrollDown();
    await page.getByRole('button', { name: 'Generate list' }).click();
    await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
    await top();
    await scrollDown();
    await page.getByRole('link', { name: 'Templates', exact: true }).dispatchEvent('click');
    await top();
});

test('explains itself when the browser blocks storage', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
        get: () => {
            throw new DOMException('The operation is insecure.', 'SecurityError');
        },
    }));
    await page.goto('./');
    await expect(page.getByRole('alert')).toContainText('storage');
});
