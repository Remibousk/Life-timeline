import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { CompletedView } from './CompletedView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof CompletedView> = {
  title: 'Views/CompletedView',
  component: CompletedView,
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
      view={{ initialView: 'completed' }}
    >
      <div className="h-screen bg-surface">
        <CompletedView />
      </div>
    </MockAppProviders>
  ),
};

export const Empty: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: [], initialSections: [] }}
      view={{ initialView: 'completed' }}
    >
      <div className="h-screen bg-surface">
        <CompletedView />
      </div>
    </MockAppProviders>
  ),
};
