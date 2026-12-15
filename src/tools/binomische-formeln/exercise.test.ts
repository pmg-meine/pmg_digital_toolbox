import { readFileSync } from 'node:fs';
// jsdom is provided by Vitest; this project does not install its type declarations.
// @ts-expect-error jsdom has no bundled type declarations
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';

function exercise() {
  const html = readFileSync('public/binomische-formeln/index.html', 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', beforeParse(window: Window & typeof globalThis) {
    let calls = 0;
    window.Math.random = () => (++calls % 5 === 2 ? 0.2 : 0.1);
  }});
  return dom.window.document;
}

function input(document: Document, id: string, value: string) {
  (document.getElementById(id) as HTMLInputElement).value = value;
}

function click(document: Document, selector: string) {
  (document.querySelector(selector) as HTMLElement).click();
}

describe('binomial exercise', () => {
  it('checks the selected sign and accepts a fraction in tab 1', () => {
    const document = exercise();
    click(document, '[data-answer="a1"] button');
    input(document, 'a1', '4');
    (document.querySelector('[data-answer="a1"] [data-denominator]') as HTMLInputElement).value = '1';
    input(document, 'a2', '4');
    click(document, '#bCheck');
    expect(document.querySelector('#fb')?.className).toContain('ok');
    (document.getElementById('sg') as HTMLSelectElement).value = '-1';
    click(document, '#bCheck');
    expect(document.querySelector('#fb')?.className).toContain('bad');
  });

  it('checks the missing term and bracket together in tab 3', () => {
    const document = exercise();
    click(document, '[data-tab="3"]');
    expect((document.getElementById('B') as HTMLInputElement).disabled).toBe(false);
    input(document, 'm', '4');
    input(document, 'B', '1');
    click(document, '#bCheck');
    expect(document.getElementById('m')?.className).toContain('ok');
    expect(document.getElementById('B')?.className).toContain('bad');
    input(document, 'B', '2');
    click(document, '#bCheck');
    expect(document.querySelector('#fb')?.className).toContain('ok');
  });
});
