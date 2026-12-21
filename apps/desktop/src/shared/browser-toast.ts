import { BrowserRequestIdSchema } from './browser-schema';
import { defineBrowserValidator } from './browser-validator';
import { Type, type Static } from 'typebox';

export const BROWSER_TOAST_PAD = 8;
export const BROWSER_TOAST_TOOLTIP_RESERVE = 36;

const ToastKeySchema = Type.String({
  minLength: 1,
  maxLength: 128,
  pattern: '^[A-Za-z0-9:_.-]+$',
});

const ToastPositionSchema = Type.Enum([
  'top-center',
  'top-right',
  'bottom-center',
  'bottom-right',
]);

const ToastVariantSchema = Type.Enum(['info', 'success', 'warning', 'danger']);
const ToastLayoutSchema = Type.Enum(['card', 'bar']);
const ToastLocaleSchema = Type.Enum(['en', 'zh']);

const ToastDetailSchema = Type.Object(
  {
    label: Type.String({ maxLength: 512 }),
    value: Type.String({ maxLength: 8192 }),
  },
  { additionalProperties: false },
);

const ToastCopyLinkSchema = Type.Object(
  {
    url: Type.String({ maxLength: 4096 }),
    label: Type.String({ maxLength: 256 }),
    copiedLabel: Type.String({ maxLength: 256 }),
  },
  { additionalProperties: false },
);

const ToastActionLabelSchema = Type.Object(
  {
    label: Type.String({ maxLength: 256 }),
  },
  { additionalProperties: false },
);

export const BrowserToastItemSchema = Type.Object(
  {
    key: ToastKeySchema,
    layout: Type.Optional(ToastLayoutSchema),
    variant: Type.Optional(ToastVariantSchema),
    title: Type.Optional(Type.String({ maxLength: 2048 })),
    message: Type.Optional(Type.String({ maxLength: 8192 })),
    details: Type.Optional(Type.Array(ToastDetailSchema, { maxItems: 64 })),
    copyLink: Type.Optional(ToastCopyLinkSchema),
    actions: Type.Optional(Type.Array(ToastActionLabelSchema, { maxItems: 8 })),
    duration: Type.Optional(Type.Number({ minimum: 0, maximum: 86_400_000 })),
    running: Type.Optional(Type.Boolean()),
    dismissLabel: Type.Optional(Type.String({ maxLength: 256 })),
  },
  { additionalProperties: false },
);

export const BrowserToastGroupSchema = Type.Object(
  {
    position: ToastPositionSchema,
    items: Type.Array(BrowserToastItemSchema, { maxItems: 64 }),
  },
  { additionalProperties: false },
);

export const BrowserToastSyncSchema = Type.Object(
  {
    groups: Type.Array(BrowserToastGroupSchema, { maxItems: 4 }),
    dockHeightPx: Type.Optional(Type.Number({ minimum: 0, maximum: 4096 })),
    locale: Type.Optional(ToastLocaleSchema),
  },
  { additionalProperties: false },
);

export const BrowserToastSurfaceConfigSchema = Type.Object(
  {
    revision: BrowserRequestIdSchema,
    position: ToastPositionSchema,
    items: Type.Array(BrowserToastItemSchema, { maxItems: 64 }),
    viewportWidth: Type.Number({ minimum: 1, maximum: 16384 }),
    viewportHeight: Type.Number({ minimum: 1, maximum: 16384 }),
    dockHeightPx: Type.Optional(Type.Number({ minimum: 0, maximum: 4096 })),
    locale: Type.Optional(ToastLocaleSchema),
  },
  { additionalProperties: false },
);

export const BrowserToastMeasuredSchema = Type.Object(
  {
    revision: BrowserRequestIdSchema,
    width: Type.Number({ minimum: 0, maximum: 16384 }),
    height: Type.Number({ minimum: 0, maximum: 16384 }),
    tooltipReserve: Type.Optional(Type.Boolean()),
  },
  { additionalProperties: false },
);

export const BrowserToastEventSchema = Type.Union([
  Type.Object(
    {
      type: Type.Literal('close'),
      key: ToastKeySchema,
    },
    { additionalProperties: false },
  ),
  Type.Object(
    {
      type: Type.Literal('action'),
      key: ToastKeySchema,
      actionIndex: Type.Integer({ minimum: 0, maximum: 7 }),
    },
    { additionalProperties: false },
  ),
]);

export type BrowserToastPosition = Static<typeof ToastPositionSchema>;
export type BrowserToastItem = Static<typeof BrowserToastItemSchema>;
export type BrowserToastGroup = Static<typeof BrowserToastGroupSchema>;
export type BrowserToastSync = Static<typeof BrowserToastSyncSchema>;
export type BrowserToastSurfaceConfig = Static<typeof BrowserToastSurfaceConfigSchema>;
export type BrowserToastMeasured = Static<typeof BrowserToastMeasuredSchema>;
export type BrowserToastEvent = Static<typeof BrowserToastEventSchema>;

export interface BrowserToastRendererBridge {
  ready: () => void;
  measured: (payload: BrowserToastMeasured) => void;
  emitEvent: (payload: BrowserToastEvent) => void;
  writeClipboardText: (text: string) => Promise<boolean>;
  onConfig: (cb: (config: BrowserToastSurfaceConfig) => void) => () => void;
}

export const browserValidators = {
  sync: defineBrowserValidator(BrowserToastSyncSchema),
  surfaceConfig: defineBrowserValidator(BrowserToastSurfaceConfigSchema),
  measured: defineBrowserValidator(BrowserToastMeasuredSchema),
  event: defineBrowserValidator(BrowserToastEventSchema),
};

export function asBrowserToastSync(value: unknown): BrowserToastSync | null {
  return browserValidators.sync.Parse(value);
}

export function isBrowserToastSurfaceConfig(value: unknown): value is BrowserToastSurfaceConfig {
  return browserValidators.surfaceConfig.Check(value);
}

export function asBrowserToastMeasured(value: unknown): BrowserToastMeasured | null {
  const parsed = browserValidators.measured.Parse(value);
  if (parsed === null || !Number.isFinite(parsed.width) || !Number.isFinite(parsed.height)) return null;
  return {
    revision: parsed.revision,
    width: Math.ceil(parsed.width),
    height: Math.ceil(parsed.height),
    ...(parsed.tooltipReserve === undefined ? {} : { tooltipReserve: parsed.tooltipReserve }),
  };
}

export function asBrowserToastEvent(value: unknown): BrowserToastEvent | null {
  return browserValidators.event.Parse(value);
}
