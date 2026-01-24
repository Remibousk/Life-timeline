import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from './Button';
import { Plus, ChevronRight, Trash2, Settings, X, Heart } from 'lucide-react';

const meta: Meta<typeof Button> = {
  title: 'Components/Button',
  component: Button,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'primary',
        'secondary',
        'tertiary',
        'text',
        'text-subtle',
        'link',
        'danger',
      ],
      description: 'The visual style variant of the button',
    },
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
      description: 'The size of the button',
    },
    kind: {
      control: 'select',
      options: ['button', 'icon-button'],
      description: 'Button type: regular button or icon-only button',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the button is disabled',
    },
    children: {
      control: 'text',
      description: 'Button label text',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Base Variants
// ============================================

export const Primary: Story = {
  args: {
    children: 'Primary Button',
    variant: 'primary',
  },
};

export const Secondary: Story = {
  args: {
    children: 'Secondary Button',
    variant: 'secondary',
  },
};

export const Tertiary: Story = {
  args: {
    children: 'Tertiary Button',
    variant: 'tertiary',
  },
};

export const Text: Story = {
  args: {
    children: 'Text Button',
    variant: 'text',
  },
};

export const TextSubtle: Story = {
  args: {
    children: 'Subtle Text',
    variant: 'text-subtle',
  },
};

export const Link: Story = {
  args: {
    children: 'Link Button',
    variant: 'link',
  },
};

export const Danger: Story = {
  args: {
    children: 'Delete',
    variant: 'danger',
  },
};

// ============================================
// With Icons
// ============================================

export const WithLeftIcon: Story = {
  args: {
    children: 'Add Item',
    icon: <Plus size={16} />,
  },
};

export const WithRightIcon: Story = {
  args: {
    children: 'Continue',
    iconRight: <ChevronRight size={16} />,
  },
};

export const WithBothIcons: Story = {
  args: {
    children: 'Settings',
    icon: <Settings size={16} />,
    iconRight: <ChevronRight size={16} />,
  },
};

// ============================================
// Icon Buttons
// ============================================

export const IconButton: Story = {
  args: {
    kind: 'icon-button',
    icon: <Plus size={18} />,
    'aria-label': 'Add',
  },
};

export const IconButtonSecondary: Story = {
  args: {
    kind: 'icon-button',
    variant: 'secondary',
    icon: <Settings size={18} />,
    'aria-label': 'Settings',
  },
};

export const IconButtonDanger: Story = {
  args: {
    kind: 'icon-button',
    variant: 'danger',
    icon: <Trash2 size={18} />,
    'aria-label': 'Delete',
  },
};

export const IconButtonText: Story = {
  args: {
    kind: 'icon-button',
    variant: 'text',
    icon: <X size={18} />,
    'aria-label': 'Close',
  },
};

// ============================================
// Sizes
// ============================================

export const Small: Story = {
  args: {
    children: 'Small',
    size: 'small',
  },
};

export const Medium: Story = {
  args: {
    children: 'Medium',
    size: 'medium',
  },
};

export const Large: Story = {
  args: {
    children: 'Large',
    size: 'large',
  },
};

// ============================================
// States
// ============================================

export const Disabled: Story = {
  args: {
    children: 'Disabled',
    disabled: true,
  },
};

export const DisabledSecondary: Story = {
  args: {
    children: 'Disabled Secondary',
    variant: 'secondary',
    disabled: true,
  },
};

export const DisabledDanger: Story = {
  args: {
    children: 'Disabled Danger',
    variant: 'danger',
    disabled: true,
  },
};

// ============================================
// Showcase Stories
// ============================================

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-medium text-[var(--theme-text-low)] mb-3">
          Default State
        </h3>
        <div className="flex gap-2 items-center flex-wrap">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="tertiary">Tertiary</Button>
          <Button variant="text">Text</Button>
          <Button variant="text-subtle">Text Subtle</Button>
          <Button variant="link">Link</Button>
          <Button variant="danger">Danger</Button>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-medium text-[var(--theme-text-low)] mb-3">
          Disabled State
        </h3>
        <div className="flex gap-2 items-center flex-wrap">
          <Button variant="primary" disabled>
            Primary
          </Button>
          <Button variant="secondary" disabled>
            Secondary
          </Button>
          <Button variant="tertiary" disabled>
            Tertiary
          </Button>
          <Button variant="text" disabled>
            Text
          </Button>
          <Button variant="danger" disabled>
            Danger
          </Button>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
  },
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <div>
        <h3 className="text-sm font-medium text-[var(--theme-text-low)] mb-3">
          Regular Buttons
        </h3>
        <div className="flex gap-3 items-end">
          <Button size="small">Small</Button>
          <Button size="medium">Medium</Button>
          <Button size="large">Large</Button>
        </div>
      </div>
      <div>
        <h3 className="text-sm font-medium text-[var(--theme-text-low)] mb-3">
          Icon Buttons
        </h3>
        <div className="flex gap-3 items-end">
          <Button kind="icon-button" size="small" icon={<Plus size={14} />} />
          <Button kind="icon-button" size="medium" icon={<Plus size={16} />} />
          <Button kind="icon-button" size="large" icon={<Plus size={18} />} />
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
  },
};

export const IconButtonShowcase: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <h3 className="text-sm font-medium text-[var(--theme-text-low)]">
        Icon Button Variants
      </h3>
      <div className="flex gap-2 items-center">
        <Button kind="icon-button" variant="primary" icon={<Plus size={18} />} />
        <Button
          kind="icon-button"
          variant="secondary"
          icon={<Settings size={18} />}
        />
        <Button kind="icon-button" variant="tertiary" icon={<Heart size={18} />} />
        <Button kind="icon-button" variant="text" icon={<X size={18} />} />
        <Button
          kind="icon-button"
          variant="text-subtle"
          icon={<ChevronRight size={18} />}
        />
        <Button kind="icon-button" variant="danger" icon={<Trash2 size={18} />} />
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
  },
};
