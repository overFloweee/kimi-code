import { computed, ref, watchEffect, type WatchSource } from 'vue';

export const openTooltipCount = ref(0);

export const inAppTooltipOpen = computed(() => openTooltipCount.value > 0);

export function registerTooltipSurface(): () => void {
  openTooltipCount.value++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    openTooltipCount.value--;
  };
}

export function trackTooltipSurface(open: WatchSource<boolean>): void {
  let release: (() => void) | undefined;
  watchEffect((onCleanup) => {
    const isOpen = typeof open === 'function' ? open() : open.value;
    if (isOpen) {
      release ??= registerTooltipSurface();
    } else {
      release?.();
      release = undefined;
    }
    onCleanup(() => {
      release?.();
      release = undefined;
    });
  });
}
