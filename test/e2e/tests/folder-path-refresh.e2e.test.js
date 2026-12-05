import { test } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowserWithExtension, waitForExtension, openNewTabPage, closeBrowser } from '../setup.js';

test('open Spotlight follows a real bookmark rename, move and deletion by folder ID', { timeout: 60000 }, async () => {
    const browser = await launchBrowserWithExtension({
        pipe: true, enableExtensions: true, ...(process.env.SPOTLIGHT_TEST_CHROMIUM ? { executablePath: process.env.SPOTLIGHT_TEST_CHROMIUM } : {})
    });
    try {
        const { worker, extensionId } = await waitForExtension(browser);
        const ids = await worker.evaluate(async () => {
            const root = (await chrome.bookmarks.getTree())[0].children.find(n => !n.url);
            const work = await chrome.bookmarks.create({ parentId: root.id, title: 'Fixture Work' });
            const other = await chrome.bookmarks.create({ parentId: root.id, title: 'Fixture Other' });
            const destination = await chrome.bookmarks.create({ parentId: root.id, title: 'Fixture Studio' });
            const a = await chrome.bookmarks.create({ parentId: work.id, title: 'QA Areas' });
            await chrome.bookmarks.create({ parentId: other.id, title: 'QA Areas' });
            return { work: work.id, a: a.id, destination: destination.id };
        });
        const page = await openNewTabPage(browser, extensionId); await page.bringToFront();
        const tabCount = () => worker.evaluate(async () => (await chrome.tabs.query({})).length);
        const before = await tabCount(), input = 'input[type="text"]', rows = '[data-result-type="bookmark-folder-action"]';
        await page.waitForSelector(input); await page.type(input, 'open QA Areas');
        const rowWith = async path => page.waitForFunction((selector, expected) =>
            [...document.querySelectorAll(selector)].find(el => el.textContent.includes(expected)), {}, rows, path);
        await rowWith('Fixture Work / QA Areas'); await rowWith('Fixture Other / QA Areas');
        await worker.evaluate(id => chrome.bookmarks.update(id, { title:'Fixture Renamed' }), ids.work);
        await (await rowWith('Fixture Renamed / QA Areas')).asElement().click();
        const heading = path => page.waitForFunction(expected => document.querySelector('.spotlight-folder-panel h3')?.textContent.includes(expected), {}, path);
        await heading('Fixture Renamed / QA Areas');
        await worker.evaluate(({ a, destination }) => chrome.bookmarks.move(a, { parentId: destination }), ids);
        await heading('Fixture Studio / QA Areas');
        assert.equal(await page.$eval(input, el => el.value), 'open QA Areas');
        await worker.evaluate(id => chrome.bookmarks.remove(id), ids.a);
        await page.waitForFunction(() => !document.querySelector('.spotlight-folder-panel'));
        await rowWith('Fixture Other / QA Areas');
        assert.equal(await page.$('.arcify-spotlight-result-item.selected'), null);
        assert.equal(await page.$eval(input, el => el === document.activeElement), true);
        await page.keyboard.press('Enter');
        assert.equal(await page.$('.spotlight-folder-panel'), null);
        assert.equal(await tabCount(), before);
    } finally { await closeBrowser(browser); }
});
