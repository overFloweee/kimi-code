import { computed, ref, watch, type WatchSource } from 'vue';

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
  watch(
    open,
    (isOpen, _prev, onCleanup) => {
      if (!isOpen) return;
      const release = registerTooltipSurface();
      onCleanup(release);
    },
    { immediate: true },
  );
}
