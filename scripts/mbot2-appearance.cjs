// Playwright checks against the production preview. See blockly/appearance/README.md.
const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const playwright = require('playwright');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/pmg_digital_toolbox/';
const viewports = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024]];
const groups = ['Bewegung', 'Aussehen', 'Ereignisse', 'Steuerung', 'Sensoren', 'Operatoren', 'Display', 'Zeichnen', 'Zeichenstift', 'Diagramme', 'Variablen'];
const canvas = '.blocklyWorkspace > .blocklyBlockCanvas';
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const button = (page, name) => page.getByRole('button', { name, exact: true });
const select = (page, name) => page.getByLabel('Beispiele', { exact: true }).selectOption(name);
const category = (page, name) => page.locator('.blocklyToolboxCategory').filter({ hasText: name });

async function screenshot(page, name) {
  if (!process.env.SCREENSHOTS) return;
  await frame(page);
  await page.screenshot({ path: process.env.SCREENSHOTS + '/' + name + '.png' });
}

async function layouts(page) {
  const examples = await page.getByLabel('Beispiele', { exact: true }).locator('option:enabled')
    .evaluateAll(options => options.map(option => option.value));
  assert.equal(examples.length, 18);
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    await frame(page);
    for (const example of examples) {
      await select(page, example);
      await frame(page);
      const bounds = await page.locator(canvas + ' > .blocklyDraggable:visible')
        .evaluateAll(roots => roots.map(root => root.getBoundingClientRect().toJSON()).sort((a, b) => a.top - b.top));
      const host = await page.locator('.mbot-blockly-host').boundingBox();
      assert.ok(bounds.length && bounds[0].top >= host.y && bounds[0].top < host.y + 55, example);
      for (let i = 1; i < bounds.length; i++) {
        const gap = bounds[i].top - bounds[i - 1].bottom;
        assert.ok(gap > 20 && gap < 34, example + ' at ' + width + ' gap ' + gap);
      }
      if (width === 1440 && ['empty', 'square', 'driveButtons'].includes(example)) await screenshot(page, example);
      if (width === 1920 && example === 'joystick') await screenshot(page, 'joystick');
      if (width === 768 && example === 'monitor') await screenshot(page, 'portrait');
      if (width === 1024 && example === 'movement') await screenshot(page, 'landscape');
    }
    console.log(width, '×', height, examples.length, 'examples');
  }
}

async function palettes(page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await select(page, 'empty');
  const sidebar = page.locator('.blocklyToolboxCategoryLabel');
  assert.deepEqual(await sidebar.allTextContents(), groups);
  const flyout = page.locator('.blocklyFlyout:visible').first();
  const ids = ['motion', 'looks', 'events', 'control', 'sensing', 'operators', 'display', 'drawing', 'pen', 'charts', 'variables'];
  for (const [i, name] of groups.entries()) {
    if (name === 'Variablen') await select(page, 'counter');
    await category(page, name).click();
    await flyout.waitFor();
    await frame(page);
    const blocks = await flyout.locator('.blocklyBlockCanvas > g[data-id]').evaluateAll(roots => roots.map(root => ({
      classes: root.classList.value, box: root.getBoundingClientRect().toJSON(),
      fill: getComputedStyle(root.querySelector('.blocklyPath')).fill,
    })));
    assert.ok(blocks.length >= 3, name);
    const dot = await category(page, name).locator('[role=presentation]').evaluate(el => getComputedStyle(el).backgroundColor);
    assert.notEqual(dot, 'rgba(0, 0, 0, 0)');
    for (const [index, block] of blocks.entries()) {
      assert.ok(block.classes.split(' ').includes('mbot-' + ids[i]), block.classes);
      if (!/^(math_number|text) /.test(block.classes)) assert.equal(block.fill, dot);
      if (index) assert.ok(block.box.top > blocks[index - 1].box.bottom, name);
    }
    await screenshot(page, ids[i]);
  }
  await category(page, 'Variablen').click();
  await page.locator('.mbot-divider').focus();
  await page.keyboard.press('Home');
  await frame(page);
  await category(page, 'Ereignisse').click();
  await frame(page);
  const host = await page.locator('.mbot-blockly-host').boundingBox();
  const joystick = await flyout.locator('.robot_joystick').boundingBox();
  assert.ok(host.width < 400 && joystick.x + joystick.width <= host.x + host.width, JSON.stringify({ host, joystick }));
  await category(page, 'Sensoren').click();
  await page.setViewportSize({ width: 1366, height: 600 });
  await frame(page);
  const sensor = flyout.locator('.robot_pressed');
  const top = (await sensor.boundingBox()).y;
  await sensor.hover();
  await page.mouse.wheel(0, 240);
  await page.waitForFunction(y => document.querySelector('.blocklyFlyout .robot_pressed').getBoundingClientRect().top < y, top);
  await category(page, 'Sensoren').click();
}

async function edit(page) {
  const block = type => page.locator(canvas + ' .' + type).first();
  const click = name => button(page, name).click();
  async function drag(from, x, y) {
    await page.mouse.move(from.x + 15, from.y + 16);
    await page.mouse.down();
    await page.mouse.move(x + 15, y + 16, { steps: 15 });
    await page.mouse.up();
  }
  await select(page, 'empty');
  const start = await block('robot_start').boundingBox();
  await category(page, 'Bewegung').click();
  await drag(await page.locator('.blocklyFlyout .robot_stop').boundingBox(), start.x, start.y + start.height - 7);
  const connected = page.locator(canvas + ' .robot_start > .robot_stop');
  await connected.waitFor();
  const stop = await connected.boundingBox();
  await drag(stop, stop.x + 110, stop.y + 70);
  await connected.waitFor({ state: 'detached' });
  await page.getByLabel('Dunkelmodus').click();
  await click('Rückgängig');
  await connected.waitFor();
  await click('Wiederholen');
  await connected.waitFor({ state: 'detached' });
  await page.getByLabel('Dunkelmodus').click();
  await select(page, 'movement');
  await block('math_number').click();
  const input = page.locator('.blocklyHtmlInput');
  await input.fill('-25.75');
  await input.press('Enter');
  await page.locator('.math_number').filter({ hasText: '-25.75' }).first().waitFor();
  await select(page, 'distance');
  await page.locator(canvas + ' .text .blocklyTextInputField').click();
  await input.fill('Grüße aus der Schule');
  await input.press('Enter');
  await page.locator('.mbot-renderer .text').filter({ hasText: /Grüße/ }).first().waitFor();
  await category(page, 'Variablen').click();
  page.once('dialog', d => d.accept('Messung'));
  await page.locator('.blocklyFlyoutButton').click();
  const variable = page.locator('.blocklyFlyout .variables_get');
  await variable.waitFor();
  await drag(await variable.boundingBox(), start.x + 220, start.y + 180);
  const field = page.locator(canvas + ' .variables_get:visible .blocklyDropdownField');
  await field.click();
  const menu = page.locator('.blocklyDropDownDiv .blocklyMenuItem');
  page.once('dialog', d => d.accept('Geschwindigkeit links'));
  await menu.filter({ hasText: /umbenennen/ }).click();
  await field.filter({ hasText: /Geschwindigkeit/ }).waitFor();
  await field.click();
  page.once('dialog', d => d.accept());
  await menu.filter({ hasText: /löschen/ }).click();
  await field.waitFor({ state: 'detached' });
}

async function zoomAndPan(page) {
  const host = await page.locator('.mbot-blockly-host').boundingBox();
  const top = page.locator(canvas + ' > .robot_start:visible').first();
  const original = await top.boundingBox();
  await button(page, 'Blöcke vergrößern').click();
  await frame(page);
  assert.ok((await top.boundingBox()).width > original.width);
  const x = host.x + host.width - 90;
  const y = host.y + 110;
  const before = await top.boundingBox();
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 50, { steps: 10 });
  await page.mouse.up();
  const after = await top.boundingBox();
  assert.ok(after.x > before.x && after.y > before.y);
  const transform = () => page.locator(canvas).first().getAttribute('transform');
  const panned = await transform();
  await page.getByLabel('Dunkelmodus').click();
  await frame(page);
  assert.equal(await transform(), panned);
  await page.getByLabel('Dunkelmodus').click();
  await button(page, 'Blöcke einpassen').click();
}

async function feedback(page) {
  const click = name => button(page, name).click();
  const active = page.locator('.blocklyHighlighted > .blocklyPath:not(.blocklyPathSelected)');
  const toggle = () => page.getByLabel('Dunkelmodus').click();
  await select(page, 'movement');
  await click('Simulation starten');
  await page.locator('.robot_wait.blocklyHighlighted').waitFor();
  await click('Simulation pausieren');
  assert.equal(await active.count(), 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await screenshot(page, 'blockly-pause');
  await click('Zurücksetzen');
  await select(page, 'parallel');
  await click('CyberPi');
  await click('Programmausgabe');
  await click('Simulation starten');
  await active.nth(1).waitFor();
  await click('Simulation pausieren');
  await page.evaluate(() => window.scrollTo(0, 0));
  const transform = () => page.locator(canvas).first().getAttribute('transform');
  const before = await transform();
  for (const name of ['concurrent', 'dark']) {
    await frame(page);
    assert.deepEqual(await active.evaluateAll(paths => paths.map(path => {
      const { fill, stroke } = getComputedStyle(path);
      return [fill, stroke];
    })), Array(2).fill(['rgb(255, 171, 25)', 'rgb(255, 242, 0)']));
    assert.equal(await transform(), before);
    await screenshot(page, name);
    await toggle();
  }
  await click('Simulation fortsetzen');
  await toggle();
  await active.nth(1).waitFor();
  await button(page, 'Simulation pausieren').waitFor();
  await toggle();
  await click('Simulation stoppen');
  await active.first().waitFor({ state: 'detached' });
  await click('CyberPi');
  const number = NUM => ({ block: { type: 'math_number', fields: { NUM } } });
  const division = { type: 'math_arithmetic', fields: { OP: 'DIVIDE' }, inputs: { A: number(7), B: number(0) } };
  const output = { type: 'text_print', inputs: { TEXT: { block: division } } };
  const repeat = { type: 'controls_repeat_ext', inputs: { TIMES: number(2), DO: { block: output } } };
  const forever = { type: 'robot_forever', inputs: { DO: { block: repeat } } };
  const root = { type: 'robot_start', x: 65, y: 80, next: { block: forever } };
  await page.locator('.mbot-programming input[accept*=json]').setInputFiles({
    name: 'fehler.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ version: 1, workspace: { blocks: { languageVersion: 0, blocks: [root] } } })),
  });
  await page.locator('.robot_forever .controls_repeat_ext .math_arithmetic').waitFor();
  await click('MicroPython-Vorschau');
  assert.match(await page.locator('.mbot-source').textContent(),
    /while True:\n {8}for count in range\(2\):\n {12}print\(7 \/ 0\)/);
  await page.keyboard.press('Escape');
  await click('Datei');
  const download = page.waitForEvent('download');
  await click('Exportieren');
  const file = await (await download).path();
  const saved = JSON.parse(await readFile(file, 'utf8')).workspace.blocks.blocks[0];
  assert.deepEqual([saved.x, saved.y], [root.x, root.y]);
  await page.keyboard.press('Escape');
  await click('Simulation starten');
  await page.locator('.math_arithmetic.blocklyHighlighted').waitFor();
  assert.equal(await active.evaluate(path => getComputedStyle(path).stroke), 'rgb(227, 7, 54)');
  await screenshot(page, 'blockly-error');
  await click('Zurücksetzen');
  await active.first().waitFor({ state: 'detached' });
}

async function touchGestures(browser) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  await page.goto(base);
  await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().click();
  await category(page, 'Ereignisse').tap();
  const cdp = await page.context().newCDPSession(page);
  async function gesture(points) {
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', points(0));
    for (let i = 1; i <= 16; i++) await send('touchMove', points(i));
    await send('touchEnd', []);
  }
  const source = await page.locator('.blocklyFlyout .robot_start').boundingBox();
  await gesture(i => [{ x: source.x + 30 + 12 * i, y: source.y + 25 + 9 * i, id: 1 }]);
  const stacks = page.locator(canvas + ' > .robot_start:visible');
  await stacks.nth(1).waitFor();
  const before = await stacks.first().boundingBox();
  await gesture(i => [{ x: 185 - 3 * i, y: 536, id: 1 }, { x: 305 + 3 * i, y: 536, id: 2 }]);
  assert.ok((await stacks.first().boundingBox()).width > before.width);
  await page.locator('.blocklyToolboxCategoryContainer').first().focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('.blocklyToolboxSelected').textContent(), 'Aussehen');
  await page.close();
}

async function inspect(name) {
  const browser = await playwright[name].launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: name !== 'chromium' });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  async function open(theme = 'light') {
    await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().click();
    await page.locator(`.mbot-renderer.mbot-${theme}-theme .robot_start`).first().waitFor();
  }
  try {
    await page.goto(base);
    await open();
    if (name === 'chromium') {
      await edit(page);
      await zoomAndPan(page);
      await page.goBack();
      await open();
    }
    await layouts(page);
    await palettes(page);
    await page.goBack();
    await page.setViewportSize({ width: 1440, height: 900 });
    await open();
    await feedback(page);
    await page.goBack();
    await page.getByLabel('Dunkelmodus').click();
    await open('dark');
    await select(page, 'monitor');
    await page.locator('.controls_if .blocklyIconGroup').first().click();
    await page.locator('.blocklyMiniWorkspaceBubble .controls_if_elseif.mbot-control').waitFor();
    if (name === 'chromium') await touchGestures(browser);
    assert.deepEqual(errors, []);
    console.log(name, browser.version(), 'passed');
  } catch (error) {
    console.error(name, errors);
    await screenshot(page, 'failure');
    throw error;
  } finally { await browser.close(); }
}

(async () => {
  const names = process.argv.length > 2 ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'];
  for (const name of names) await inspect(name);
})().catch(error => { console.error(error); process.exitCode = 1; });
