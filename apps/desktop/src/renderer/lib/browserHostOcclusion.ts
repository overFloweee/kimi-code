export interface BrowserHostOcclusionInput {
  initialized?: boolean;
  interruptiveOverlayOpen: boolean;
  globalFeedbackOpen: boolean;
  inAppMenuOpen: boolean;
  inAppTooltipOpen?: boolean;
  inAppToastOpen?: boolean;
}

export function isBrowserHostModalOccluded(
  input: Pick<BrowserHostOcclusionInput, 'initialized' | 'interruptiveOverlayOpen' | 'globalFeedbackOpen'>,
): boolean {
  return !(input.initialized ?? true) || input.interruptiveOverlayOpen || input.globalFeedbackOpen;
}

export function isBrowserHostFloatingOccluded(
  input: Pick<BrowserHostOcclusionInput, 'inAppMenuOpen' | 'inAppTooltipOpen' | 'inAppToastOpen'>,
): boolean {
  return input.inAppMenuOpen || Boolean(input.inAppTooltipOpen) || Boolean(input.inAppToastOpen);
}

export function isBrowserHostOccluded(input: BrowserHostOcclusionInput): boolean {
  return isBrowserHostModalOccluded(input) || isBrowserHostFloatingOccluded(input);
}
