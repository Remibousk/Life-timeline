import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AppMain, AppShell, AppSidebar, AppSidebarContent } from '@remos/ui';
import { ViewSwitcher } from './ViewSwitcher';
import { MockAppProviders } from '@/test/mockProviders';

const meta: Meta<typeof ViewSwitcher> = {
  title: 'Components/ViewSwitcher',
  component: ViewSwitcher,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const TimelineActive: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders view={{ initialView: 'timeline' }}>
        <AppShell className="h-[320px] w-full overflow-hidden">
          <AppSidebar aria-label="Views">
            <AppSidebarContent>
              <Story />
            </AppSidebarContent>
          </AppSidebar>
          <AppMain className="items-center justify-center p-6">
            <p className="text-sm text-secondary">Click any view item to switch active state.</p>
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};

export const CalendarActive: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders view={{ initialView: 'calendar' }}>
        <AppShell className="h-[320px] w-full overflow-hidden">
          <AppSidebar aria-label="Views">
            <AppSidebarContent>
              <Story />
            </AppSidebarContent>
          </AppSidebar>
          <AppMain className="items-center justify-center p-6">
            <p className="text-sm text-secondary">Calendar view selected.</p>
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};

export const CollapsedRail: Story = {
  decorators: [
    (Story) => (
      <MockAppProviders view={{ initialView: 'list' }}>
        <AppShell defaultCollapsed className="h-[320px] w-full overflow-hidden">
          <AppSidebar aria-label="Views">
            <AppSidebarContent>
              <Story />
            </AppSidebarContent>
          </AppSidebar>
          <AppMain className="items-center justify-center p-6">
            <p className="text-sm text-secondary">Collapsed icon-only navigation rail.</p>
          </AppMain>
        </AppShell>
      </MockAppProviders>
    ),
  ],
};
