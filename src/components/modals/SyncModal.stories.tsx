import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '@remos/ui';
import { SyncModal } from './SyncModal';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof SyncModal> = {
  title: 'Modals/SyncModal',
  component: SyncModal,
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 560,
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const WithPushableTasks: Story = {
  render: function WithPushableTasksStory() {
    const [isOpen, setIsOpen] = useState(true);

    return (
      <MockAppProviders
        timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      >
        <div className="flex h-screen items-center justify-center p-6">
          <Button variant="secondary" onClick={() => setIsOpen(true)}>
            Open Google Calendar Sync
          </Button>
          <SyncModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </div>
      </MockAppProviders>
    );
  },
};

export const EmptyTaskList: Story = {
  render: function EmptyTaskListStory() {
    const [isOpen, setIsOpen] = useState(true);

    return (
      <MockAppProviders timeline={{ initialTasks: [], initialSections: [] }}>
        <div className="flex h-screen items-center justify-center p-6">
          <Button variant="secondary" onClick={() => setIsOpen(true)}>
            Open Empty Sync Modal
          </Button>
          <SyncModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
        </div>
      </MockAppProviders>
    );
  },
};
