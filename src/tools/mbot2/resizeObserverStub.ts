import { vi } from 'vitest';

// jsdom has no layout engine. Tests can deliver a new size to the workspace explicitly.
export function stubResizeObserver() {
  const observers = new Map<Element, TestObserver>();

  class TestObserver implements ResizeObserver {
    constructor(readonly callback: ResizeObserverCallback) {}
    observe(element: Element) { observers.set(element, this); }
    unobserve(element: Element) { observers.delete(element); }
    disconnect() {
      for (const [element, observer] of observers) {
        if (observer === this) this.unobserve(element);
      }
    }
  }

  vi.stubGlobal('ResizeObserver', TestObserver);
  return (element: Element, width: number, height: number) => {
    const observer = observers.get(element);
    if (!observer) throw new Error('Element is not observed');
    const contentRect = new DOMRect(0, 0, width, height);
    observer.callback([{ target: element, contentRect } as ResizeObserverEntry], observer);
  };
}
