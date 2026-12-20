import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '@remos/ui';
import { EventFullScreen } from './EventFullScreen';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';
import { useUI } from '@/contexts/UIContext';

const sample = createSampleWorkspaceData();

function ReopenBackdrop({
  label,
  onOpen,
}: {
  label: string;
  onOpen: (ui: ReturnType<typeof useUI>) => void;
}) {
  const ui = useUI();
  return (
    <div className="flex h-screen items-center justify-center p-6">
      <Button variant="secondary" onClick={() => onOpen(ui)}>
        {label}
      </Button>
      <EventFullScreen />
    </div>
  );
}

const meta: Meta<typeof EventFullScreen> = {
  title: 'Views/EventFullScreen',
  component: EventFullScreen,
  parameters: {
    layout: 'fullscreen',
    docs: {
      story: {
        inline: false,
        iframeHeight: 720,
      },
    },
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const EditGoal: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      ui={{ initialState: { viewingEventId: 'task-launch', selectedTaskId: 'task-launch' } }}
    >
      <ReopenBackdrop
        label="Reopen goal editor"
        onOpen={(ui) => ui.openEventFullScreen('task-launch')}
      />
    </MockAppProviders>
  ),
};

export const CreateEvent: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      ui={{ initialState: { isCreatingEvent: true } }}
    >
      <ReopenBackdrop
        label="Reopen create event modal"
        onOpen={(ui) => ui.openAddEventModal()}
      />
    </MockAppProviders>
  ),
};

export const EditMilestone: Story = {
  render: () => (
    <MockAppProviders
      timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      ui={{
        initialState: {
          viewingEventId: 'ms-storybook',
          selectedTaskId: 'ms-storybook',
          parentEventId: 'task-launch',
        },
      }}
    >
      <ReopenBackdrop
        label="Reopen milestone editor"
        onOpen={(ui) => ui.openEventFullScreen('ms-storybook', 'task-launch')}
      />
    </MockAppProviders>
  ),
};
