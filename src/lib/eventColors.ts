import type { ColorSwatchOption } from '@remos/ui';

/**
 * Task/event colours.
 *
 * - `hex` is the storage value persisted in the DB (and sent to Google Calendar).
 * - Rendering uses the Remos 7-hue category palette (`--category-*`), which is
 *   theme-adaptive, so stored hex values never leak into the UI directly.
 */
export const EVENT_COLORS = [
  { id: 'purple', name: 'Purple', hex: '#A55FFF' },
  { id: 'blue', name: 'Blue', hex: '#5258FF' },
  { id: 'green', name: 'Green', hex: '#4A8336' },
  { id: 'yellow', name: 'Yellow', hex: '#D19C00' },
  { id: 'orange', name: 'Orange', hex: '#E05E17' },
  { id: 'red', name: 'Red', hex: '#E14221' },
  { id: 'sky', name: 'Sky', hex: '#3C787E' },
] as const;

export type EventColorId = (typeof EVENT_COLORS)[number]['id'];

export const DEFAULT_EVENT_COLOR: EventColorId = 'blue';

const EVENT_COLOR_IDS = new Set<string>(EVENT_COLORS.map((c) => c.id));

export function isEventColorId(value: string | undefined | null): value is EventColorId {
  return typeof value === 'string' && EVENT_COLOR_IDS.has(value);
}

export function getEventColorHex(colorId: EventColorId | undefined): string {
  const color = EVENT_COLORS.find((c) => c.id === colorId);
  return color?.hex ?? EVENT_COLORS.find((c) => c.id === DEFAULT_EVENT_COLOR)!.hex;
}

/** Convert a stored hex value to a colour id (unknown values fall back to the default). */
export function hexToColorId(hex: string | undefined | null): EventColorId {
  if (!hex) return DEFAULT_EVENT_COLOR;
  const color = EVENT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
  return color?.id ?? DEFAULT_EVENT_COLOR;
}

/** Convert a colour id to its stored hex value. */
export function colorIdToHex(colorId: EventColorId | undefined): string {
  return getEventColorHex(colorId);
}

/** Theme-aware solid colour (Remos category token). */
export function getEventColorVar(colorId: EventColorId | undefined): string {
  return `var(--category-${colorId ?? DEFAULT_EVENT_COLOR})`;
}

/** Theme-aware colour at 20% strength (backgrounds). */
export function getEventColorVar20(colorId: EventColorId | undefined): string {
  return `var(--category-${colorId ?? DEFAULT_EVENT_COLOR}-20)`;
}

/** Theme-aware colour at 60% strength (progress fills). */
export function getEventColorVar60(colorId: EventColorId | undefined): string {
  return `var(--category-${colorId ?? DEFAULT_EVENT_COLOR}-60)`;
}

export interface EventColorSet {
  color: string;
  color20: string;
  color60: string;
}

/** Theme-aware colour and its tints for a stored hex value. */
export function getThemeColorFromHex(hex: string | undefined | null): EventColorSet {
  const colorId = hexToColorId(hex);
  return {
    color: getEventColorVar(colorId),
    color20: getEventColorVar20(colorId),
    color60: getEventColorVar60(colorId),
  };
}

/** Options for Remos `ColorSwatchPicker`. */
export const EVENT_COLOR_SWATCHES: readonly ColorSwatchOption[] = EVENT_COLORS.map((color) => ({
  value: color.id,
  label: color.name,
  swatchColor: getEventColorVar(color.id),
}));
