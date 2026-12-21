import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  class FakeWebContents {
    handlers = new Map<string, Array<(...args: unknown[]) => void>>();
    destroyed = false;
    focused = false;
    zoomFactor = 1;
    url = 'app://renderer/index.html';
    send = vi.fn();
    focus = vi.fn(() => {
      this.focused = true;
      mocks.focusedWebContents = this;
    });
    isFocused(): boolean {
      return this.focused;
    }
    isDestroyed(): boolean {
      return this.destroyed;
    }
    getURL(): string {
      return this.url;
    }
    getZoomFactor(): number {
      return this.zoomFactor;
    }
    setZoomFactor(factor: number): void {
      this.zoomFactor = factor;
    }
    setWindowOpenHandler = vi.fn();
    loadURL = vi.fn(async (url: string) => {
      this.url = url;
    });
    close = vi.fn(() => {
      this.destroyed = true;
      this.emit('destroyed');
    });
    on(event: string, listener: (...args: unknown[]) => void): void {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), listener]);
    }
    once(event: string, listener: (...args: unknown[]) => void): void {
      this.on(event, listener);
    }
    removeListener(event: string, listener: (...args: unknown[]) => void): void {
      this.handlers.set(
        event,
        (this.handlers.get(event) ?? []).filter((candidate) => candidate !== listener),
      );
    }
    emit(event: string, ...args: unknown[]): void {
      for (const listener of this.handlers.get(event) ?? []) listener(...args);
    }
  }

  class FakeWebContentsView {
    static instances: FakeWebContentsView[] = [];
    webContents = new FakeWebContents();
    visible = false;
    bounds = { x: 0, y: 0, width: 0, height: 0 };
    constructor() {
      FakeWebContentsView.instances.push(this);
    }
    setVisible(visible: boolean): void {
      this.visible = visible;
    }
    getVisible(): boolean {
      return this.visible;
    }
    setBackgroundColor = vi.fn();
    setBounds(bounds: { x: number; y: number; width: number; height: number }): void {
      this.bounds = bounds;
    }
    getBounds(): { x: number; y: number; width: number; height: number } {
      return this.bounds;
    }
  }

  class FakeBaseWindow {
    destroyed = false;
    visible = true;
    focused = true;
    width = 1280;
    height = 800;
    handlers = new Map<string, Array<(...args: unknown[]) => void>>();
    contentView = {
      children: [] as unknown[],
      handlers: new Map<string, Array<(...args: unknown[]) => void>>(),
      getBounds: () => ({ x: 0, y: 0, width: this.width, height: this.height }),
      addChildView: vi.fn((view: unknown, at?: number) => {
        const children = this.contentView.children;
        const existing = children.indexOf(view);
        if (existing !== -1) children.splice(existing, 1);
        children.splice(at ?? children.length, 0, view);
      }),
      removeChildView: vi.fn((view: unknown) => {
        const children = this.contentView.children;
        const existing = children.indexOf(view);
        if (existing !== -1) children.splice(existing, 1);
      }),
      on(event: string, listener: (...args: unknown[]) => void): void {
        this.handlers.set(event, [...(this.handlers.get(event) ?? []), listener]);
      },
      emit(event: string, ...args: unknown[]): void {
        for (const listener of this.handlers.get(event) ?? []) listener(...args);
      },
    };
    isDestroyed(): boolean {
      return this.destroyed;
    }
    isVisible(): boolean {
      return this.visible;
    }
    isFocused(): boolean {
      return this.focused;
    }
    getContentSize(): [number, number] {
      return [this.width, this.height];
    }
    getContentBounds(): { x: number; y: number; width: number; height: number } {
      return { x: 0, y: 0, width: this.width, height: this.height };
    }
    getBounds(): { x: number; y: number; width: number; height: number } {
      return { x: 0, y: 0, width: this.width, height: this.height };
    }
    on(event: string, listener: (...args: unknown[]) => void): void {
      this.handlers.set(event, [...(this.handlers.get(event) ?? []), listener]);
    }
    once(event: string, listener: (...args: unknown[]) => void): void {
      this.on(event, listener);
    }
    emit(event: string, ...args: unknown[]): void {
      for (const listener of this.handlers.get(event) ?? []) listener(...args);
    }
  }

  return {
    FakeBaseWindow,
    FakeWebContents,
    FakeWebContentsView,
    focusedWebContents: null as unknown,
  };
});

vi.mock('electron', () => ({
  app: { isPackaged: true },
  WebContentsView: mocks.FakeWebContentsView,
  webContents: { getFocusedWebContents: () => mocks.focusedWebContents },
}));
vi.mock('../../../src/main/app/protocol', () => ({ rendererDevBase: () => undefined }));
vi.mock('../../../src/main/diagnostics/log', () => ({
  log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  attachBrowserToastWindow,
  browserToastBounds,
  destroyBrowserToast,
  forwardBrowserToastEvent,
  isBrowserToastSender,
  markBrowserToastReady,
  showBrowserToastMeasured,
  syncBrowserToast,
} from '../../../src/main/browser/browser-toast';
import { IPC } from '../../../src/main/ipc/ipc-channels';
import { windowViewStack } from '../../../src/main/window/window-view-stack';

function createHostWindow() {
  const win = new mocks.FakeBaseWindow();
  const hostView = new mocks.FakeWebContentsView();
  hostView.setVisible(true);
  const host = Object.assign(win, {
    hostView,
    webContents: hostView.webContents,
    loadURL: (url: string) => hostView.webContents.loadURL(url),
  });
  windowViewStack(host as never).setHostView(hostView as never);
  return host;
}

beforeEach(() => {
  destroyBrowserToast();
  mocks.FakeWebContentsView.instances = [];
  mocks.focusedWebContents = null;
});

describe('browserToastBounds', () => {
  it('aligns top-right, top-center, bottom-center, and bottom-right toast boxes to AppToasts coordinates and reserves tooltip room without shifting card edges', () => {
    const topRight = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'top-right',
      boxWidth: 376,
      boxHeight: 64,
    });
    expect(topRight).toEqual({ x: 892, y: 52, width: 376, height: 64 });

    const topRightWithTooltip = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'top-right',
      boxWidth: 376,
      boxHeight: 64,
      tooltipReserve: true,
    });
    expect(topRightWithTooltip).toEqual({ x: 892, y: 52, width: 376, height: 100 });

    const topCenter = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'top-center',
      boxWidth: 320,
      boxHeight: 56,
    });
    expect(topCenter).toEqual({ x: 480, y: 52, width: 320, height: 56 });

    const bottomCenter = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'bottom-center',
      boxWidth: 300,
      boxHeight: 60,
    });
    expect(bottomCenter).toEqual({ x: 490, y: 720, width: 300, height: 60 });

    const bottomCenterWithTooltip = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'bottom-center',
      boxWidth: 300,
      boxHeight: 60,
      tooltipReserve: true,
    });
    expect(bottomCenterWithTooltip.y + bottomCenterWithTooltip.height).toBe(
      bottomCenter.y + bottomCenter.height,
    );
    expect(bottomCenterWithTooltip.height).toBe(96);

    const bottomRight = browserToastBounds({
      contentWidth: 1280,
      contentHeight: 800,
      position: 'bottom-right',
      boxWidth: 456,
      boxHeight: 80,
      dockHeightPx: 112,
    });
    expect(bottomRight).toEqual({ x: 812, y: 604, width: 456, height: 80 });
  });
});

describe('browser-toast surface manager', () => {
  it('mounts surface-scoped toastView above pageView and controlView while keeping hostView at index 0 and preserving page focus', () => {
    const host = createHostWindow();
    const stack = windowViewStack(host as never);
    const pageView = new mocks.FakeWebContentsView();
    pageView.setVisible(true);
    pageView.setBounds({ x: 320, y: 56, width: 944, height: 700 });
    stack.attachPage(pageView as never);
    pageView.webContents.focus();

    const controlView = new mocks.FakeWebContentsView();
    controlView.setVisible(true);
    stack.setControlView(controlView as never);

    const overlayView = new mocks.FakeWebContentsView();
    stack.setOverlayView(overlayView as never);

    attachBrowserToastWindow(host as never);
    const toastView = mocks.FakeWebContentsView.instances.at(-1)!;
    expect(isBrowserToastSender(toastView.webContents as never)).toBe(true);
    expect(toastView.getVisible()).toBe(false);
    expect(host.contentView.children).toEqual([
      host.hostView,
      pageView,
      controlView,
      toastView,
      overlayView,
    ]);

    markBrowserToastReady(toastView.webContents as never);
    syncBrowserToast({
      groups: [
        {
          position: 'top-right',
          items: [
            {
              key: 'n1',
              variant: 'warning',
              title: 'Configuration warning (loopControl)',
              duration: 0,
            },
          ],
        },
      ],
      locale: 'en',
    });

    const sentConfig = toastView.webContents.send.mock.calls.at(-1)?.[1] as { revision: number };
    expect(sentConfig.revision).toBeGreaterThan(0);

    showBrowserToastMeasured(toastView.webContents as never, {
      revision: sentConfig.revision,
      width: 376,
      height: 64,
    });

    expect(toastView.getVisible()).toBe(true);
    expect(toastView.getBounds()).toEqual({ x: 892, y: 52, width: 376, height: 64 });
    expect(stack.isOccluded()).toBe(false);
    expect(host.contentView.children[0]).toBe(host.hostView);
    expect(toastView.webContents.focus).not.toHaveBeenCalled();
    expect(mocks.focusedWebContents).toBe(pageView.webContents);

    forwardBrowserToastEvent(toastView.webContents as never, { type: 'close', key: 'n1' });
    expect(host.webContents.send).toHaveBeenCalledWith(IPC.browserToastEvent, {
      type: 'close',
      key: 'n1',
    });

    syncBrowserToast({ groups: [] });
    const leaveConfig = toastView.webContents.send.mock.calls.at(-1)?.[1] as { revision: number };
    showBrowserToastMeasured(toastView.webContents as never, {
      revision: leaveConfig.revision,
      width: 0,
      height: 0,
    });
    expect(toastView.getVisible()).toBe(false);
  });

  it('allocates separate tight WebContentsViews when multiple toast positions are active simultaneously and scales bounds with host zoom', () => {
    const host = createHostWindow();
    host.webContents.setZoomFactor(1.25);
    attachBrowserToastWindow(host as never);
    const firstToastView = mocks.FakeWebContentsView.instances.at(-1)!;
    markBrowserToastReady(firstToastView.webContents as never);

    syncBrowserToast({
      groups: [
        {
          position: 'top-right',
          items: [{ key: 'n1', variant: 'warning', title: 'Config warning', duration: 0 }],
        },
        {
          position: 'bottom-center',
          items: [{ key: 'c1', variant: 'success', title: 'Archived' }],
        },
      ],
    });

    const secondToastView = mocks.FakeWebContentsView.instances.at(-1)!;
    expect(secondToastView).not.toBe(firstToastView);
    markBrowserToastReady(secondToastView.webContents as never);

    const firstCfg = firstToastView.webContents.send.mock.calls.at(-1)?.[1] as { revision: number };
    const secondCfg = secondToastView.webContents.send.mock.calls.at(-1)?.[1] as { revision: number };
    showBrowserToastMeasured(firstToastView.webContents as never, {
      revision: firstCfg.revision,
      width: 340,
      height: 60,
    });
    showBrowserToastMeasured(secondToastView.webContents as never, {
      revision: secondCfg.revision,
      width: 260,
      height: 52,
    });

    expect(firstToastView.getVisible()).toBe(true);
    expect(secondToastView.getVisible()).toBe(true);
    expect(firstToastView.getBounds().y).toBe(65);
    expect(secondToastView.getBounds().y).toBeGreaterThan(600);
    expect(host.contentView.children).toEqual([host.hostView, firstToastView, secondToastView]);
  });
});
