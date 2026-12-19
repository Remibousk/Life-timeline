'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';

// Event color definitions
// - `value` is a CSS variable for theme-aware rendering
// - `hex` is the storage value (light mode default, stored in DB)
export const EVENT_COLORS = [
  {
    id: 'purple',
    name: 'Purple',
    value: 'var(--theme-event-color-purple)',
    hex: '#A55FFF',
  },
  {
    id: 'blue',
    name: 'Blue',
    value: 'var(--theme-event-color-blue)',
    hex: '#5258FF',
  },
  {
    id: 'green',
    name: 'Green',
    value: 'var(--theme-event-color-green)',
    hex: '#4A8336',
  },
  {
    id: 'yellow',
    name: 'Yellow',
    value: 'var(--theme-event-color-yellow)',
    hex: '#D19C00',
  },
  {
    id: 'orange',
    name: 'Orange',
    value: 'var(--theme-event-color-orange)',
    hex: '#E05E17',
  },
  {
    id: 'red',
    name: 'Red',
    value: 'var(--theme-event-color-red)',
    hex: '#E14221',
  },
  {
    id: 'sky',
    name: 'Sky',
    value: 'var(--theme-event-color-sky)',
    hex: '#3C787E',
  },
] as const;

export type EventColorId = (typeof EVENT_COLORS)[number]['id'];

export const DEFAULT_EVENT_COLOR: EventColorId = 'blue';

export function getEventColor(colorId: EventColorId | undefined): string {
  const color = EVENT_COLORS.find((c) => c.id === colorId);
  return color?.value ?? EVENT_COLORS.find((c) => c.id === DEFAULT_EVENT_COLOR)!.value;
}

export function getEventColorHex(colorId: EventColorId | undefined): string {
  const color = EVENT_COLORS.find((c) => c.id === colorId);
  return color?.hex ?? EVENT_COLORS.find((c) => c.id === DEFAULT_EVENT_COLOR)!.hex;
}

export function getEventColorName(colorId: EventColorId | undefined): string {
  const color = EVENT_COLORS.find((c) => c.id === colorId);
  return color?.name ?? 'Blue';
}

// Convert hex to color ID (for loading from DB)
export function hexToColorId(hex: string | undefined): EventColorId {
  if (!hex) return DEFAULT_EVENT_COLOR;
  const color = EVENT_COLORS.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
  return color?.id ?? DEFAULT_EVENT_COLOR;
}

// Convert color ID to hex (for saving to DB)
export function colorIdToHex(colorId: EventColorId | undefined): string {
  return getEventColorHex(colorId);
}

// Get CSS variable for event color (theme-aware)
export function getEventColorVar(colorId: EventColorId | undefined): string {
  const id = colorId ?? DEFAULT_EVENT_COLOR;
  return `var(--theme-event-color-${id})`;
}

// Get CSS variable with 20% opacity (for backgrounds)
export function getEventColorVar20(colorId: EventColorId | undefined): string {
  const id = colorId ?? DEFAULT_EVENT_COLOR;
  return `var(--theme-event-color-${id}-20)`;
}

// Get CSS variable with 60% opacity
export function getEventColorVar60(colorId: EventColorId | undefined): string {
  const id = colorId ?? DEFAULT_EVENT_COLOR;
  return `var(--theme-event-color-${id}-60)`;
}

// Get theme-aware color and its variants from a stored hex value
export function getThemeColorFromHex(hex: string | undefined): {
  color: string;
  color20: string;
  color60: string;
} {
  const colorId = hexToColorId(hex);
  return {
    color: getEventColorVar(colorId),
    color20: getEventColorVar20(colorId),
    color60: getEventColorVar60(colorId),
  };
}

export interface ColorPickerProps {
  value?: EventColorId;
  onChange?: (colorId: EventColorId) => void;
  disabled?: boolean;
  className?: string;
}

export function ColorPicker({
  value = DEFAULT_EVENT_COLOR,
  onChange,
  disabled = false,
  className = '',
}: ColorPickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const selectedColor = EVENT_COLORS.find((c) => c.id === value) ?? EVENT_COLORS.find((c) => c.id === DEFAULT_EVENT_COLOR)!;

  // Close dropdown when clicking outside
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  // Close on escape key
  React.useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener('keydown', handleEscape, true);
      return () => document.removeEventListener('keydown', handleEscape, true);
    }
  }, [isOpen]);

  const handleSelect = (colorId: EventColorId) => {
    onChange?.(colorId);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        className={`
          flex items-center gap-2 px-3 py-1.5 rounded-xl border text-sm transition-colors
          ${disabled
            ? 'cursor-not-allowed opacity-60 bg-[var(--theme-background-disabled)] border-[var(--theme-border-disabled)]'
            : 'border-[var(--theme-border-neutral-default)] bg-[var(--theme-background-neutral-default)] hover:bg-[var(--theme-background-neutral-hover)] text-[var(--theme-text-default)]'
          }
        `}
      >
        <span
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: selectedColor.value }}
        />
        <span>{selectedColor.name}</span>
        <ChevronDown
          size={14}
          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 mt-2 p-1.5 bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-default)] rounded-lg shadow-lg z-20 min-w-[140px]">
          {EVENT_COLORS.map((color) => (
            <button
              key={color.id}
              type="button"
              onClick={() => handleSelect(color.id)}
              className={`
                w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm text-left transition-colors
                ${color.id === value
                  ? 'bg-[var(--theme-background-neutral-hover)]'
                  : 'hover:bg-[var(--theme-background-neutral-hover)]'
                }
              `}
            >
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: color.value }}
              />
              <span className="text-[var(--theme-text-default)]">{color.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
