// Run with Playwright against the production preview. See python/display/README.md.
const assert = require('node:assert/strict');
const playwright = require('playwright');
const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173/pmg_digital_toolbox/';

async function drag(page, handle, dx, dy, touch) {
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (touch) {
    const session = await page.context().newCDPSession(page);
    const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x, y }]);
    await send('touchMove', [{ x: x + dx, y: y + dy }]);
    await send('touchEnd', []);
    await session.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  }
}

async function test(name) {
  const browser = await playwright[name].launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(9000);
  const button = name => page.getByRole('button', { name, exact: true });
  const click = name => button(name).click();
  const panel = page.locator('.mbot-cyber');
  const screen = page.locator('.mbot-screen canvas');
  const capture = async id => {
    if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + '/' + id + '.png' });
  };
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const example = async id => {
    await page.getByLabel('Beispiele', { exact: true }).selectOption(id);
    await click('Simulation starten');
  };
  async function checkBounds() {
    await settle();
    const area = await page.locator('.mbot-space').boundingBox();
    const box = await panel.boundingBox();
    const canvas = await screen.boundingBox();
    assert.ok(box.x >= area.x && box.y >= area.y && box.x + box.width <= area.x + area.width + 1 &&
      box.y + box.height <= area.y + area.height + 1, JSON.stringify({ box, area }));
    assert.equal(canvas.width, canvas.height);
    assert.deepEqual(await screen.evaluate(c => [c.width, c.height]), [128, 128]);
  }
  async function choose(menu, option) {
    await click(menu);
    await page.getByRole('checkbox', { name: option, exact: true }).click();
    await page.keyboard.press('Escape');
    await settle();
  }
  try {
    await page.goto(base);
    await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().click();
    await page.locator('.mbot-blockly-host .mbot-renderer').waitFor();
    await click('CyberPi');
    for (const id of ['hello', 'polygon', 'spiral', 'shapes']) {
      await example(id);
      await page.locator('.mbot-state').getByText('Beendet').waitFor();
      await settle();
      await checkBounds();
      await capture(id);
    }
    const pixels = () => screen.evaluate(c => c.toDataURL());
    const picture = await pixels();
    const initial = await panel.boundingBox();
    await drag(page, button('CyberPi verschieben'), -340, 25);
    const moved = await panel.boundingBox();
    assert.ok(moved.x < initial.x - 330 && moved.y > initial.y);
    await drag(page, button('CyberPi-Größe ändern'), -80, 80);
    const bigger = await panel.boundingBox();
    assert.ok(bigger.width > moved.width + 70);
    assert.equal(bigger.x + bigger.width, moved.x + moved.width);
    assert.equal(bigger.y, moved.y);
    await click('CyberPi schließen');
    await panel.waitFor({ state: 'hidden' });
    await click('CyberPi');
    assert.deepEqual(await panel.boundingBox(), bigger);
    await click('CyberPi maximieren');
    await checkBounds();
    assert.ok((await panel.boundingBox()).width > bigger.width);
    await click('CyberPi wiederherstellen');
    assert.deepEqual(await panel.boundingBox(), bigger);
    await drag(page, button('CyberPi-Größe ändern'), 250, -250);
    assert.equal((await panel.boundingBox()).width, 240);
    await button('CyberPi verschieben').press('ArrowLeft');
    await click('CyberPi-Fenster zurücksetzen');
    assert.deepEqual(await panel.boundingBox(), initial);
    assert.equal(await pixels(), picture);

    await page.setViewportSize({ width: 1024, height: 768 });
    await checkBounds();
    if (name === 'chromium') {
      const before = await panel.boundingBox();
      await drag(page, button('CyberPi verschieben'), -80, -45, true);
      await drag(page, button('CyberPi-Größe ändern'), -50, 50, true);
      await settle();
      const after = await panel.boundingBox();
      assert.ok(after.x < before.x - 120 && after.width > before.width + 40);
      await click('CyberPi-Fenster zurücksetzen');
    }
    assert.equal(await pixels(), picture);
    await example('meter');
    await screen.filter({ hasText: 'Abstand' }).waitFor();
    await page.locator('.mbot-divider').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await drag(page, button('CyberPi-Größe ändern'), 28, -28);
    await page.waitForTimeout(2300);
    await capture('landscape');
    await click('Zurücksetzen');
    await page.setViewportSize({ width: 768, height: 1024 });
    await checkBounds();
    await example('table');
    await screen.filter({ hasText: 'EM1' }).waitFor();
    await drag(page, button('CyberPi verschieben'), 0, 330);
    await capture('portrait');
    await click('Simulation pausieren');
    const table = await pixels();
    await page.getByLabel('Dunkelmodus').click();
    await click('CyberPi maximieren');
    await checkBounds();
    assert.equal(await pixels(), table);
    await click('CyberPi wiederherstellen');
    await click('Simulation fortsetzen');
    await click('Zurücksetzen');
    await page.setViewportSize({ width: 1440, height: 900 });
    await click('CyberPi-Fenster zurücksetzen');
    await example('drawJoystick');
    await page.locator('.mbot-state').getByText(/Warte/).waitFor();
    const blank = await pixels();
    await button('Joystick Rechts').tap();
    await page.waitForFunction(url => document.querySelector('.mbot-screen canvas').toDataURL() !== url, blank);
    await button('Taste A').tap();
    await button('Joystick Oben').tap();
    await page.waitForFunction(() => document.querySelector('.mbot-screen canvas').getContext('2d')
      .getImageData(72, 58, 1, 1).data[0] === 255);
    await button('Taste B').tap();
    await page.waitForFunction(() => !document.querySelector('.mbot-screen canvas').getContext('2d')
      .getImageData(72, 58, 1, 1).data[0]);
    await click('Zurücksetzen');

    await drag(page, button('CyberPi verschieben'), -810, 0);
    await choose('Arbeitsbereich', 'Simulation');
    await click('Simulationsfenster öffnen');
    await click('Vollbild im Simulationsfenster');
    await checkBounds();
    await click('Vollbild im Simulationsfenster verlassen');
    await click('Simulationsfenster schließen');
    await choose('Arbeitsbereich', 'Simulation');
    await checkBounds();

    await page.locator('.mbot-selectors select').selectOption('python');
    await page.getByLabel('MicroPython-Beispiele').selectOption('spiral');
    await click('Simulation starten');
    await page.locator('.mbot-state').getByText('Beendet').waitFor();
    await click('CyberPi-Fenster zurücksetzen');
    await capture('python');
    await page.getByLabel('Dunkelmodus').click();
    await click('Zurücksetzen');
    await page.locator('.cm-content').fill(`import cyberpi, time, event
@event.start
def pixel():
    i = 0
    while True:
        cyberpi.screen.set_pixel(i % 128, i // 128, i, 150, 255)
        i = (i + 1) % 16384

@event.start
def daten():
    while True:
        cyberpi.linechart.add(cyberpi.timer.get() * 20)
        time.sleep(0.1)`);
    if (name === 'chromium') {
      await choose('Ansicht', '3D');
      await page.locator('.mbot-three canvas').first().waitFor();
      await page.locator('.mbot-top-view svg.mbot-map').first().waitFor();
    }
    await click('Simulation starten');
    await page.locator('.mbot-active-line').nth(1).waitFor();
    const time = async () => parseFloat(await page.locator('.mbot-state > span').textContent());
    const start = await time();
    const wall = Date.now();
    await drag(page, button('CyberPi verschieben'), -100, 0);
    await drag(page, button('CyberPi-Größe ändern'), -55, 55);
    await page.waitForTimeout(2000);
    const elapsed = Number((await time() - start).toFixed(1));
    console.log(name, browser.version(), 'drawing and charts', elapsed, 'simulated seconds in', Date.now() - wall, 'ms');
    assert.ok(elapsed > 0);
    await click('Simulation stoppen');
    if (name === 'chromium') {
      await choose('Ansicht', '2D');
      await page.locator('.mbot-top-view').waitFor({ state: 'hidden' });
      await checkBounds();
    }
    await page.goBack();
    await page.locator('a[href$="/werkzeuge/mbot2-simulator"]').first().waitFor();
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(name, errors, await page.locator('.mbot-state').allTextContents());
    await capture('failure');
    throw error;
  } finally { await browser.close(); }
}

(async () => {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : ['chromium']) await test(name);
})().catch(error => { console.error(error); process.exitCode = 1; });
