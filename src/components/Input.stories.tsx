import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Input } from './Input';

const meta: Meta<typeof Input> = {
  title: 'Components/Input',
  component: Input,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  argTypes: {
    size: {
      control: 'select',
      options: ['small', 'medium', 'large'],
      description: 'The size of the input field',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the input is disabled',
    },
    label: {
      control: 'text',
      description: 'Label text displayed above the input',
    },
    hint: {
      control: 'text',
      description: 'Hint text displayed below the input',
    },
    error: {
      control: 'text',
      description: 'Error message displayed below the input',
    },
    placeholder: {
      control: 'text',
      description: 'Placeholder text',
    },
  },
  decorators: [
    (Story) => (
      <div style={{ width: '320px' }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Basic Usage
// ============================================

export const Default: Story = {
  args: {
    placeholder: 'Enter text...',
  },
};

export const WithLabel: Story = {
  args: {
    label: 'Email Address',
    placeholder: 'you@example.com',
    type: 'email',
  },
};

export const WithHint: Story = {
  args: {
    label: 'Username',
    placeholder: 'johndoe',
    hint: 'This will be your public display name',
  },
};

export const WithValue: Story = {
  args: {
    label: 'Full Name',
    defaultValue: 'John Doe',
  },
};

// ============================================
// States
// ============================================

export const WithError: Story = {
  args: {
    label: 'Email',
    placeholder: 'you@example.com',
    defaultValue: 'invalid-email',
    error: 'Please enter a valid email address',
  },
};

export const Disabled: Story = {
  args: {
    label: 'Disabled Input',
    defaultValue: 'Cannot edit this',
    disabled: true,
  },
};

export const DisabledWithHint: Story = {
  args: {
    label: 'Read Only Field',
    defaultValue: 'This field is locked',
    hint: 'Contact support to change this value',
    disabled: true,
  },
};

// ============================================
// Sizes
// ============================================

export const Small: Story = {
  args: {
    label: 'Small Input',
    placeholder: 'Small size',
    size: 'small',
  },
};

export const Medium: Story = {
  args: {
    label: 'Medium Input',
    placeholder: 'Medium size (default)',
    size: 'medium',
  },
};

export const Large: Story = {
  args: {
    label: 'Large Input',
    placeholder: 'Large size',
    size: 'large',
  },
};

// ============================================
// Input Types
// ============================================

export const Password: Story = {
  args: {
    label: 'Password',
    type: 'password',
    placeholder: 'Enter your password',
  },
};

export const Number: Story = {
  args: {
    label: 'Age',
    type: 'number',
    placeholder: '25',
    min: 0,
    max: 120,
  },
};

export const Date: Story = {
  args: {
    label: 'Birth Date',
    type: 'date',
  },
};

export const Search: Story = {
  args: {
    label: 'Search',
    type: 'search',
    placeholder: 'Search...',
  },
};

// ============================================
// Showcase Stories
// ============================================

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <Input label="Small" size="small" placeholder="Small input" />
      <Input label="Medium" size="medium" placeholder="Medium input (default)" />
      <Input label="Large" size="large" placeholder="Large input" />
    </div>
  ),
  decorators: [
    (Story) => (
      <div style={{ width: '320px' }}>
        <Story />
      </div>
    ),
  ],
};

export const AllStates: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <Input label="Default" placeholder="Default state" />
      <Input label="With Value" defaultValue="Filled input" />
      <Input label="With Hint" placeholder="Enter text" hint="Helpful hint text" />
      <Input
        label="With Error"
        defaultValue="Invalid value"
        error="This field has an error"
      />
      <Input label="Disabled" defaultValue="Disabled state" disabled />
    </div>
  ),
  decorators: [
    (Story) => (
      <div style={{ width: '320px' }}>
        <Story />
      </div>
    ),
  ],
};

export const FormExample: Story = {
  render: () => (
    <form className="flex flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
      <Input label="Full Name" placeholder="John Doe" />
      <Input
        label="Email"
        type="email"
        placeholder="john@example.com"
        hint="We'll never share your email"
      />
      <Input label="Password" type="password" placeholder="••••••••" />
      <Input
        label="Confirm Password"
        type="password"
        placeholder="••••••••"
        error="Passwords do not match"
      />
    </form>
  ),
  decorators: [
    (Story) => (
      <div style={{ width: '360px' }}>
        <Story />
      </div>
    ),
  ],
};
