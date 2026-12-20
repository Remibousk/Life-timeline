import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AppMain, AppShell } from '@remos/ui';
import { FilterBar } from './FilterBar';
import { MockAppProviders } from '@/test/mockProviders';
import { createSampleWorkspaceData } from '@/test/fixtures';

const sample = createSampleWorkspaceData();

const meta: Meta<typeof FilterBar> = {
  title: 'Components/FilterBar',
  component: FilterBar,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders
        timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
      >
        <AppShell className="min-h-[160px] w-full">
          <AppMain>
            <Story />
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};

export const WithActiveFilters: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders
        timeline={{ initialTasks: sample.tasks, initialSections: sample.sections }}
        view={{
          initialFilters: {
            searchQuery: 'Remos',
            sectionId: 'sec-career',
            tags: ['design'],
          },
        }}
      >
        <AppShell className="min-h-[160px] w-full">
          <AppMain>
            <Story />
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};

export const EmptyWorkspace: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders timeline={{ initialTasks: [], initialSections: [] }}>
        <AppShell className="min-h-[120px] w-full">
          <AppMain>
            <Story />
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};
