import { getCurrentScope, onScopeDispose, ref, watch, type Ref } from 'vue';

export interface ComposerFocusHandle {
  focus: () => void;
}

export interface ComposerAutoFocusDeps {
  sessionId: () => string | undefined;
  mobile: () => boolean;
  starting: () => boolean;
  dockedComposer: Ref<ComposerFocusHandle | null>;
  emptyComposer: Ref<ComposerFocusHandle | null>;
}

function isTextEntry(el: Element | null): boolean {
  if (!el) return false;
  return (
    el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    (el as HTMLElement).isContentEditable === true
  );
}

const MAX_FOCUS_RETRIES = 20;
const FOCUS_RETRY_DELAY_MS = 50;

export function useComposerAutoFocus(deps: ComposerAutoFocusDeps): void {
  const { sessionId, mobile, starting, dockedComposer, emptyComposer } = deps;

  const focusPending = ref(false);
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let retries = 0;

  function clearRetry(): void {
    if (retryTimer !== undefined) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
    }
  }

  function stopPending(): void {
    focusPending.value = false;
    clearRetry();
    retries = 0;
  }

  function scheduleRetry(): void {
    clearRetry();
    if (retries >= MAX_FOCUS_RETRIES) {
      stopPending();
      return;
    }
    retries += 1;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      attemptFocus();
    }, FOCUS_RETRY_DELAY_MS);
  }

  function attemptFocus(): void {
    if (!focusPending.value) return;
    if (mobile()) {
      stopPending();
      return;
    }
    const composer = dockedComposer.value ?? emptyComposer.value;
    if (!composer) {
      scheduleRetry();
      return;
    }
    const before = typeof document !== 'undefined' ? document.activeElement : null;
    if (isTextEntry(before)) {
      stopPending();
      return;
    }
    composer.focus();
    if (typeof document === 'undefined' || document.activeElement !== before) {
      stopPending();
      return;
    }
    scheduleRetry();
  }

  watch(sessionId, () => {
    clearRetry();
    retries = 0;
    if (mobile()) {
      focusPending.value = false;
      return;
    }
    focusPending.value = true;
  });

  watch(
    [sessionId, focusPending, dockedComposer, emptyComposer, starting],
    () => {
      clearRetry();
      attemptFocus();
    },
    { flush: 'post' },
  );

  if (getCurrentScope()) {
    onScopeDispose(stopPending);
  }
}
