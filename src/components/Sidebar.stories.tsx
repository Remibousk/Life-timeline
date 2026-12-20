import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AppMain, AppShell } from '@remos/ui';
import { Sidebar } from './Sidebar';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof Sidebar> = {
  title: 'Components/Sidebar',
  component: Sidebar,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <MockAppProviders
        timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
        view={{ initialView: 'timeline' }}
      >
        <AppShell className="h-screen w-screen overflow-hidden">
          <Story />
          <AppMain className="items-center justify-center p-8">
            <div className="text-center">
              <h2 className="mb-2 text-2xl font-bold text-primary">
                Main Content Area
              </h2>
              <p className="text-secondary">
                The sidebar appears on the left. Try collapsing it or opening the theme popover.
              </p>
            </div>
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const CustomHeaderSlot: Story = {
  args: {
    profileMenu: <span className="text-sm font-semibold text-primary">LifeTimeline</span>,
  },
};

export const Collapsed: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders
        timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
        view={{ initialView: 'list' }}
      >
        <AppShell defaultCollapsed className="h-screen w-screen overflow-hidden">
          <Story />
          <AppMain className="items-center justify-center p-8">
            <div className="text-center">
              <h2 className="mb-2 text-xl font-semibold text-primary">
                Collapsed Navigation Rail
              </h2>
              <p className="text-sm text-secondary">
                Click the sidebar toggle button to expand the rail.
              </p>
            </div>
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};
