import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { EditorLoadingSkeleton, ViewLoadingSkeleton } from './LoadingState';

const meta: Meta<typeof ViewLoadingSkeleton> = {
  title: 'Components/LoadingState',
  component: ViewLoadingSkeleton,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const ViewSkeleton: Story = {
  args: {
    title: 'Loading tasks',
    rows: 6,
  },
  render: (args) => (
    <div className="h-[520px] overflow-hidden rounded-window border border-subtle bg-surface">
      <ViewLoadingSkeleton {...args} />
    </div>
  ),
};

export const CompactViewSkeleton: Story = {
  args: {
    title: 'Loading workspace',
    rows: 3,
  },
  render: (args) => (
    <div className="h-[320px] overflow-hidden rounded-window border border-subtle bg-surface">
      <ViewLoadingSkeleton {...args} />
    </div>
  ),
};

export const EditorSkeleton: Story = {
  render: () => (
    <div className="max-w-2xl">
      <EditorLoadingSkeleton />
    </div>
  ),
};
