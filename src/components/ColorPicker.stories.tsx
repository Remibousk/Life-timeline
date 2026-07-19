import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { ColorPicker, EVENT_COLORS, EventColorId, DEFAULT_EVENT_COLOR } from './ColorPicker';

const meta: Meta<typeof ColorPicker> = {
  title: 'Components/ColorPicker',
  component: ColorPicker,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    value: {
      control: 'select',
      options: EVENT_COLORS.map((c) => c.id),
      description: 'The selected color ID',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the picker is disabled',
    },
    onChange: {
      action: 'changed',
      description: 'Callback when a color is selected',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Basic Usage
// ============================================

export const Default: Story = {
  args: {
    value: DEFAULT_EVENT_COLOR,
  },
};

export const WithPurple: Story = {
  args: {
    value: 'purple',
  },
};

export const WithGreen: Story = {
  args: {
    value: 'green',
  },
};

export const WithYellow: Story = {
  args: {
    value: 'yellow',
  },
};

export const WithOrange: Story = {
  args: {
    value: 'orange',
  },
};

export const WithRed: Story = {
  args: {
    value: 'red',
  },
};

export const WithSky: Story = {
  args: {
    value: 'sky',
  },
};

// ============================================
// States
// ============================================

export const Disabled: Story = {
  args: {
    value: 'blue',
    disabled: true,
  },
};

// ============================================
// Interactive Example
// ============================================

function InteractiveColorPicker() {
  const [selectedColor, setSelectedColor] = useState<EventColorId>('blue');

  return (
    <div className="flex flex-col items-center gap-4">
      <ColorPicker value={selectedColor} onChange={setSelectedColor} />
      <p className="text-sm text-[var(--theme-text-low)]">
        Selected: <span className="font-medium text-[var(--theme-text-default)]">{selectedColor}</span>
      </p>
    </div>
  );
}

export const Interactive: Story = {
  render: () => <InteractiveColorPicker />,
};

// ============================================
// All Colors Preview
// ============================================

export const AllColors: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      {EVENT_COLORS.map((color) => (
        <div key={color.id} className="flex items-center gap-3">
          <ColorPicker value={color.id} />
          <span className="text-sm text-[var(--theme-text-low)]">{color.id}</span>
        </div>
      ))}
    </div>
  ),
};

// ============================================
// In Form Context
// ============================================

function FormExample() {
  const [color, setColor] = useState<EventColorId>('blue');

  return (
    <div className="flex flex-col gap-4 p-4 bg-[var(--theme-elevation-low)] rounded-lg border border-[var(--theme-border-neutral-default)] min-w-[300px]">
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-[var(--theme-text-default)]">Event Name</label>
        <input
          type="text"
          placeholder="My Event"
          className="h-10 px-4 rounded-xl bg-[var(--theme-background-input-default)] border border-[var(--theme-border-neutral-default)] text-[var(--theme-text-default)] placeholder:text-[var(--theme-text-disabled)]"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-[var(--theme-text-default)]">Color</label>
        <ColorPicker value={color} onChange={setColor} />
      </div>
      <div className="mt-2 p-3 rounded-lg border border-[var(--theme-border-neutral-default)]">
        <div className="flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: `var(--theme-event-color-${color})` }}
          />
          <span className="text-sm text-[var(--theme-text-default)]">Preview with selected color</span>
        </div>
      </div>
    </div>
  );
}

export const InFormContext: Story = {
  render: () => <FormExample />,
};
