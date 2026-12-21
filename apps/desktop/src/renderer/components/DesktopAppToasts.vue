<script setup lang="ts">
import { computed, onUnmounted, watchEffect } from 'vue';
import { useIsMobile } from '@moonshot-ai/app-client/composables';
import {
  AppToasts,
  useAppToastGroups,
  type AppToastGroup,
  type AppToastGroupItem,
} from '@moonshot-ai/app-components';
import { trackToastSurface } from '@moonshot-ai/app-ui';
import type {
  BrowserToastEvent,
  BrowserToastGroup,
  BrowserToastItem,
  BrowserToastSync,
} from '../../shared/browser-toast';

interface DesktopToastBridge {
  browserOverlaySupported?: boolean;
  browserToastSync?: (payload: BrowserToastSync) => void;
  onBrowserToastEvent?: (cb: (payload: BrowserToastEvent) => void) => () => void;
}

function getToastBridge(): Required<Pick<DesktopToastBridge, 'browserToastSync' | 'onBrowserToastEvent'>> | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { kimiDesktop?: DesktopToastBridge }).kimiDesktop;
  if (
    candidate?.browserOverlaySupported !== true ||
    typeof candidate.browserToastSync !== 'function' ||
    typeof candidate.onBrowserToastEvent !== 'function'
  ) {
    return null;
  }
  return {
    browserToastSync: candidate.browserToastSync,
    onBrowserToastEvent: candidate.onBrowserToastEvent,
  };
}

const nativeBridge = getToastBridge();
const isMobile = useIsMobile();
const { groups, dockHeightPx, dockStyle, locale } = useAppToastGroups();

const usesNativeToastSurface = computed(() => nativeBridge !== null && !isMobile.value);

function serializeItem(item: AppToastGroupItem): BrowserToastItem {
  const { options } = item;
  return {
    key: item.key,
    ...(options.layout === undefined ? {} : { layout: options.layout }),
    ...(options.variant === undefined ? {} : { variant: options.variant }),
    ...(options.title === undefined ? {} : { title: options.title }),
    ...(options.message === undefined ? {} : { message: options.message }),
    ...(options.details === undefined
      ? {}
      : { details: options.details.map((d) => ({ label: d.label, value: d.value })) }),
    ...(options.copyLink === undefined
      ? {}
      : {
          copyLink: {
            url: options.copyLink.url,
            label: options.copyLink.label,
            copiedLabel: options.copyLink.copiedLabel,
          },
        }),
    ...(options.actions === undefined
      ? {}
      : { actions: options.actions.map((a) => ({ label: a.label })) }),
    ...(options.duration === undefined ? {} : { duration: options.duration }),
    ...(options.running === undefined ? {} : { running: options.running }),
    ...(options.dismissLabel === undefined ? {} : { dismissLabel: options.dismissLabel }),
  };
}

const nativeGroups = computed<BrowserToastGroup[]>(() => {
  if (!usesNativeToastSurface.value) return [];
  return groups.value
    .map((group) => ({
      position: group.position,
      items: group.items.filter((item) => item.options.body === undefined).map(serializeItem),
    }))
    .filter((group) => group.items.length > 0);
});

const fallbackGroups = computed<AppToastGroup[]>(() =>
  groups.value
    .map((group) => ({
      position: group.position,
      items: usesNativeToastSurface.value
        ? group.items.filter((item) => item.options.body !== undefined)
        : group.items,
    }))
    .filter((group) => group.items.length > 0),
);

trackToastSurface(computed(() => nativeGroups.value.some((group) => group.items.length > 0)));

function findLiveItem(key: string): AppToastGroupItem | undefined {
  for (const group of groups.value) {
    const found = group.items.find((candidate) => candidate.key === key);
    if (found !== undefined) return found;
  }
  return undefined;
}

const offEvent =
  nativeBridge?.onBrowserToastEvent((event) => {
    const item = findLiveItem(event.key);
    if (item === undefined) return;
    if (event.type === 'close') {
      item.close();
      return;
    }
    const action = item.options.actions?.[event.actionIndex];
    if (action !== undefined) {
      void action.onClick({ dismiss: () => item.close() });
    }
  }) ?? null;

watchEffect(() => {
  if (nativeBridge === null) return;
  const resolvedLocale = locale.value.startsWith('zh') ? 'zh' : 'en';
  nativeBridge.browserToastSync({
    groups: nativeGroups.value,
    ...(dockHeightPx.value !== null && dockHeightPx.value !== undefined
      ? { dockHeightPx: dockHeightPx.value }
      : {}),
    locale: resolvedLocale,
  });
});

onUnmounted(() => {
  offEvent?.();
  nativeBridge?.browserToastSync({ groups: [] });
});
</script>

<template>
  <AppToasts v-if="fallbackGroups.length > 0" :groups="fallbackGroups" :dock-style="dockStyle" />
</template>
