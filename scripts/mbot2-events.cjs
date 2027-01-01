// Optional Playwright smoke test against the production preview. See src/tools/mbot2/python/README.md.
const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/pmg_digital_toolbox/';
const byName = (page, name) => page.getByRole('button', { name, exact: true });

async function editEvents(page) {
  const starts = page.locator('.blocklyBlockCanvas > .robot_start:visible');
  const workspace = await page.locator('.mbot-blockly-host').boundingBox();
  const from = await page.locator('.blocklyFlyout .robot_start').first().boundingBox();
  const x = workspace.x + 185;
  const y = workspace.y + 180;
  await page.mouse.move(from.x + 25, from.y + 12);
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 15 });
  await page.mouse.up();
  await starts.nth(1).waitFor();
  const original = await starts.nth(1).boundingBox();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 50, y + 80, { steps: 10 });
  await page.mouse.up();
  assert.ok((await starts.nth(1).boundingBox()).y > original.y);
  await page.mouse.click(x + 50, y + 80);
  await page.keyboard.press('Control+c');
  await page.mouse.move(x + 50, y + 180);
  await page.keyboard.press('Control+v');
  await starts.nth(2).waitFor();
  await page.keyboard.press('Delete');
  await starts.nth(2).waitFor({ state: 'hidden' });
}

async function test(browserName) {
  const browser = await playwright[browserName].launch();
  const tablet = browserName !== 'chromium';
  const page = await browser.newPage({
    viewport: tablet ? { width: 1024, height: 768 } : { width: 1440, height: 900 },
    hasTouch: tablet,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(7000);
  const click = name => byName(page, name).click();
  const start = () => click('Simulation starten');
  const stop = () => click('Simulation stoppen');
  async function example(name) {
    await page.getByLabel('Beispiele', { exact: true }).selectOption(name);
    // Each event example places its stacks in one column. Check their actual
    // rendered bounds because the height depends on the renderer and fields.
    const stacks = page.locator('.blocklyWorkspace > .blocklyBlockCanvas > .blocklyDraggable:visible');
    const bounds = await stacks.evaluateAll(async blocks => {
      await new Promise(requestAnimationFrame);
      return blocks.map(block => block.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top);
    });
    assert.ok(bounds.length > 1, name);
    for (let i = 1; i < bounds.length; i++) {
      assert.ok(bounds[i].top > bounds[i - 1].bottom, name + ' has overlapping event stacks');
    }
  }
  const press = name => tablet ? byName(page, name).tap() : byName(page, name).press('Space');
  const capture = async name => {
    if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + browserName + '-' + name + '.png' });
  };
  const waitForBlocks = count => page.waitForFunction(n => document.querySelectorAll('.blocklyHighlighted').length === n, count);
  const time = () => page.locator('.mbot-state > span').textContent();
  const waitForSpeed = value => page.getByText(value + ' U/min', { exact: true }).first().waitFor({ state: 'attached' });
  try {
    await page.goto(base);
    await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().click();
    await page.locator('.mbot-blockly-host .zelos-renderer').waitFor();
    await page.locator('.blocklyToolboxCategory').filter({ hasText: 'Ereignisse' }).click();
    await page.locator('.blocklyFlyout').getByText(/Joystick/).first().waitFor();
    await capture('events');
    if (!tablet) await editEvents(page);
    else await page.locator('.blocklyToolboxCategory').filter({ hasText: 'Ereignisse' }).click();
    await example('parallel');
    await click('CyberPi');
    await click('Programmausgabe');
    await start();
    await waitForBlocks(2);
    await page.waitForFunction(() => parseFloat(document.querySelector('.mbot-state span').textContent) >= 1.1);
    await capture('parallel');
    await click('Simulation pausieren');
    const before = await time();
    await page.waitForTimeout(200);
    assert.equal(await time(), before);
    await waitForBlocks(2);
    await click('Simulation fortsetzen');
    await page.waitForFunction(value => document.querySelector('.mbot-state span').textContent !== value, before);
    await stop();
    await waitForBlocks(0);
    await click('Messwerte');
    await example('driveButtons');
    await start();
    await page.locator('.mbot-state').getByText(/Warte auf Ereignis/).waitFor();
    await capture('waiting');
    await press('Taste A');
    await waitForSpeed('40 / 40');
    await press('Taste B');
    await waitForSpeed('0 / 0');
    await stop();
    await example('joystick');
    await start();
    await press('Joystick Links');
    await waitForSpeed('-25 / 25');
    const display = page.getByLabel('CyberPi-Display');
    await display.filter({ hasText: 'Links' }).waitFor();
    await press('Joystick Mitte');
    await waitForSpeed('0 / 0');
    await page.keyboard.down('ArrowUp');
    await display.filter({ hasText: 'Vorwärts' }).waitFor();
    assert.equal(await byName(page, 'Joystick Oben').getAttribute('data-held'), 'true');
    await capture('joystick');
    await page.keyboard.up('ArrowUp');
    await click('CyberPi');
    await page.keyboard.press('ArrowRight');
    await page.locator('.mbot-display-preview').filter({ hasText: 'Rechts' }).waitFor();
    await capture('display-preview');
    await page.keyboard.press('x');
    await waitForSpeed('0 / 0');
    await click('CyberPi');
    await display.filter({ hasText: 'Stopp' }).waitFor();
    await click('Zurücksetzen');
    await click('CyberPi');
    for (const name of ['monitor', 'counter']) {
      await example(name);
      await start();
      await waitForBlocks(2);
      await capture(name);
      await click('Zurücksetzen');
      await waitForBlocks(0);
    }
    await click('MicroPython-Vorschau');
    const preview = await page.locator('.mbot-source').textContent();
    await click('Im Editor öffnen');
    await page.locator('.cm-content').waitFor();
    assert.equal((await page.locator('.cm-line').allTextContents()).join('\n'), preview);
    await start();
    await page.locator('.mbot-active-line').nth(1).waitFor();
    await capture('editor');
    await stop();
    await page.locator('.cm-content').fill(`import event
@event.start
def a():
    while True: pass
@event.start
def b():
    while True: pass`);
    await start();
    await page.locator('.mbot-active-line').nth(1).waitFor();
    const begin = await time();
    await page.waitForTimeout(2000);
    const end = await time();
    await stop();
    assert.ok(parseFloat(end) > parseFloat(begin));
    await page.locator('.mbot-active-line').first().waitFor({ state: 'detached' });
    console.log(browserName, browser.version(), 'two busy loops in 2 seconds', begin, end);
    await page.locator('.mbot-selectors select').selectOption('blockly');
    await page.locator('.mbot-programming input[type=file][accept*=json]').setInputFiles({
      name: 'alt.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({
        version: 1,
        workspace: { blocks: { languageVersion: 0, blocks: [
          { type: 'robot_start', deletable: false, x: 25, y: 25, next: { block: { type: 'robot_stop' } } },
        ] } },
      })),
    });
    await page.locator('.blocklyBlockCanvas').getByText('Stoppe Motoren').first().waitFor();
    await start();
    await page.locator('.mbot-state').getByText('Beendet').waitFor();
    await page.getByLabel('Dunkelmodus').click();
    await page.setViewportSize({ width: 768, height: 1024 });
    await example('parallel');
    await start();
    await waitForBlocks(2);
    await capture('portrait');
    await stop();
    await page.goBack();
    await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().waitFor();
    assert.deepEqual(errors, []);
  } catch (error) {
    await capture('failure');
    console.log(browserName, errors, await page.locator('.mbot-state').allTextContents());
    throw error;
  } finally { await browser.close(); }
}

(async () => {
  const names = process.argv.length > 2 ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'];
  for (const name of names) await test(name);
})().catch(error => { console.error(error); process.exitCode = 1; });
