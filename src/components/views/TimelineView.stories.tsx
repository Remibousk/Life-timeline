import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { TimelineView } from './TimelineView';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof TimelineView> = {
  title: 'Views/TimelineView',
  component: TimelineView,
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
      view={{ initialView: 'timeline' }}
    >
      <div className="h-screen bg-surface">
        <TimelineView />
      </div>
    </MockAppProviders>
  ),
};

export const Empty: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: [], initialSections: [] }}
      view={{ initialView: 'timeline' }}
    >
      <div className="h-screen bg-surface">
        <TimelineView />
      </div>
    </MockAppProviders>
  ),
};
