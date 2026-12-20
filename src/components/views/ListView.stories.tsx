import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ListView } from './ListView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof ListView> = {
  title: 'Views/ListView',
  component: ListView,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      view={{ initialView: 'list' }}
    >
      <div className="h-screen bg-surface">
        <ListView />
      </div>
    </MockAppProviders>
  ),
};

export const Filtered: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      view={{ initialView: 'list', initialFilters: { tags: ['frontend'] } }}
    >
      <div className="h-screen bg-surface">
        <ListView />
      </div>
    </MockAppProviders>
  ),
};

export const Empty: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: [], initialSections: [] }}
      view={{ initialView: 'list' }}
    >
      <div className="h-screen bg-surface">
        <ListView />
      </div>
    </MockAppProviders>
  ),
};
