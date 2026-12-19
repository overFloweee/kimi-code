export interface BrowserHostOcclusionInput {
  initialized?: boolean;
  interruptiveOverlayOpen: boolean;
  globalFeedbackOpen: boolean;
  inAppMenuOpen: boolean;
}

export function isBrowserHostOccluded(input: BrowserHostOcclusionInput): boolean {
  return !(input.initialized ?? true) || input.interruptiveOverlayOpen || input.globalFeedbackOpen || input.inAppMenuOpen;
}
