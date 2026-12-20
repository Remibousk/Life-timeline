import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { MilestoneSidebar } from './MilestoneSidebar';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';
import type { Task } from '@/types/goals';

const sample = createSampleWorkspaceData();
const launchMilestones = sample.tasks.filter((t) => t.parentId === 'task-launch');

const meta: Meta<typeof MilestoneSidebar> = {
  title: 'Components/MilestoneSidebar',
  component: MilestoneSidebar,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const WithMilestones: Story = {
  render: function WithMilestonesStory() {
    const [selected, setSelected] = useState<string | null>(null);
    const [milestones, setMilestones] = useState<Task[]>(launchMilestones);

    return (
      <MockAppProviders
        timeline={{
          initialTasks: sample.tasks,
          initialSections: sample.sections,
          onCreateTask: (_input, created) => {
            setMilestones((prev) => [...prev, created]);
          },
        }}
      >
        <div className="flex h-[520px] overflow-hidden rounded-window border border-subtle bg-surface">
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-medium text-primary">Parent Goal Details</p>
            <p className="mt-1 text-xs text-secondary">
              {selected
                ? `Last clicked milestone: ${selected}`
                : 'Select a milestone, add a new one, or collapse the panel.'}
            </p>
          </div>
          <MilestoneSidebar
            parentId="task-launch"
            milestones={milestones}
            onMilestoneClick={(milestone) => setSelected(milestone.title)}
          />
        </div>
      </MockAppProviders>
    );
  },
};

export const Empty: Story = {
  render: function EmptyMilestonesStory() {
    const [milestones, setMilestones] = useState<Task[]>([]);

    return (
      <MockAppProviders
        timeline={{
          initialTasks: sample.tasks,
          initialSections: sample.sections,
          onCreateTask: (_input, created) => {
            setMilestones((prev) => [...prev, created]);
          },
        }}
      >
        <div className="flex h-[420px] overflow-hidden rounded-window border border-subtle bg-surface">
          <div className="flex flex-1 items-center justify-center p-6 text-xs text-secondary">
            Goal with no milestones yet
          </div>
          <MilestoneSidebar
            parentId="task-docs"
            milestones={milestones}
            onMilestoneClick={() => {}}
          />
        </div>
      </MockAppProviders>
    );
  },
};
