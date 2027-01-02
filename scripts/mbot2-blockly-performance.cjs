// Optional local comparison against a production preview, including file validation and painting.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

function project(count) {
  const number = { type: 'math_number', fields: { NUM: 1 } };
  let expression = number;
  for (let i = 0; i < (count === 20 ? 2 : 8); i++) {
    expression = { type: 'math_arithmetic', inputs: { A: { block: expression }, B: { block: number } } };
  }
  const blocks = Array.from({ length: 3 }, (_, i) => ({
    type: 'robot_start', x: 25, y: 25 + i * 210,
    next: { block: { type: 'robot_forever', inputs: { DO: { block: {
      type: 'robot_wait', inputs: { SECONDS: { block: i ? number : expression } },
    } } } } },
  }));
  function size(block) {
    return 1 + (block.next ? size(block.next.block) : 0) +
      Object.values(block.inputs || {}).reduce((sum, input) => sum + size(input.block), 0);
  }
  // Disconnected draft statements add rendering load without changing the running program.
  const remaining = count - blocks.reduce((sum, block) => sum + size(block), 0);
  for (let i = 0; i < remaining; i++) {
    blocks.push({ type: 'robot_stop', x: 550 + (i % 5) * 200, y: 25 + Math.floor(i / 5) * 65 });
  }
  return Buffer.from(JSON.stringify({ version: 1, workspace: { blocks: { languageVersion: 0, blocks } } }));
}

async function measure(page) {
  const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const press = name => page.getByRole('button', { name, exact: true }).click();
  await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4173/pmg_digital_toolbox/');
  const start = Date.now();
  await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().click();
  await page.locator('.mbot-blockly-host .robot_start').first().waitFor();
  console.log('Initial load (ms)', Date.now() - start);
  const cdp = await page.context().newCDPSession(page);
  for (const count of [20, 100, 300]) {
    const begin = Date.now();
    await page.locator('.mbot-programming input[accept*=json]').setInputFiles({
      name: 'last.json', mimeType: 'application/json', buffer: project(count),
    });
    await page.waitForFunction(n => document.querySelectorAll('.blocklyBlockCanvas g[data-id]').length === n, count);
    await frames();
    const loaded = Date.now();
    await page.getByLabel('Dunkelmodus').click();
    await frames();
    const switched = Date.now();
    await press('Blöcke verkleinern');
    await frames();
    const zoomed = Date.now();
    const box = await page.locator('.robot_start > .blocklyPath').first().boundingBox();
    await page.mouse.move(box.x + 30, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 45, { steps: 10 });
    await page.mouse.up();
    await frames();
    const dragged = Date.now();
    await page.mouse.wheel(0, 100);
    await frames();
    await press('Simulation starten');
    await page.waitForFunction(() => document.querySelectorAll('.blocklyHighlighted').length === 3);
    const time = async () => parseFloat(await page.locator('.mbot-state > span').textContent());
    const before = await time();
    await page.waitForTimeout(1000);
    const elapsed = await time() - before;
    assert.ok(elapsed > 0);
    await press('Simulation stoppen');
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    console.log(count, { load: loaded - begin, theme: switched - loaded, zoom: zoomed - switched,
      drag: dragged - zoomed, elapsed, heapMiB: Math.round(heap.usedSize / 1048576) });
    await page.getByLabel('Dunkelmodus').click();
    await press('Blöcke vergrößern');
  }
}

(async () => {
  const browser = await chromium.launch();
  try { await measure(await browser.newPage({ viewport: { width: 1440, height: 900 } })); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
