import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AppMain, AppShell } from '@remos/ui';
import { Sidebar } from './Sidebar';
import { ViewProvider } from '@/contexts/ViewContext';
import { UIProvider } from '@/contexts/UIContext';
import { TimelineProvider } from '@/contexts/TimelineContext';
import { ThemeProvider } from '@/contexts/ThemeContext';

const meta: Meta<typeof Sidebar> = {
  title: 'Components/Sidebar',
  component: Sidebar,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <ThemeProvider>
        <TimelineProvider>
          <ViewProvider>
            <UIProvider>
              <AppShell className="h-screen w-screen overflow-hidden">
                <Story />
                <AppMain className="items-center justify-center p-8">
                  <div className="text-center">
                    <h2 className="mb-2 text-2xl font-bold text-primary">
                      Main Content Area
                    </h2>
                    <p className="text-secondary">
                      The sidebar appears on the left. Try toggling it!
                    </p>
                  </div>
                </AppMain>
              </AppShell>
            </UIProvider>
          </ViewProvider>
        </TimelineProvider>
      </ThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    profileMenu: <span className="text-sm font-semibold text-primary">LifeTimeline</span>,
  },
};

export const WithDescription: Story = {
  render: () => (
    <div className="max-w-4xl p-8">
      <h1 className="mb-4 text-3xl font-bold text-primary">
        Sidebar Component
      </h1>
      <p className="mb-6 text-primary">
        A collapsible navigation sidebar built on Remos AppShell with profile menu, action button, view switcher, and toggle functionality.
      </p>

      <div className="flex h-[600px] overflow-hidden rounded-lg border border-default">
        <ThemeProvider>
          <TimelineProvider>
            <ViewProvider>
              <UIProvider>
                <AppShell className="h-full w-full overflow-hidden">
                  <Sidebar
                    profileMenu={<span className="text-sm font-semibold text-primary">LifeTimeline</span>}
                  />
                  <AppMain className="items-center justify-center p-8">
                    <div className="text-center">
                      <h2 className="mb-2 text-xl font-semibold text-primary">
                        Content Area
                      </h2>
                      <p className="text-sm text-secondary">
                        Main application content goes here
                      </p>
                    </div>
                  </AppMain>
                </AppShell>
              </UIProvider>
            </ViewProvider>
          </TimelineProvider>
        </ThemeProvider>
      </div>

      <div className="mt-8 space-y-4">
        <div>
          <h3 className="mb-2 text-lg font-semibold text-primary">
            Features
          </h3>
          <ul className="list-inside list-disc space-y-1 text-primary">
            <li>Collapsible sidebar with smooth animations</li>
            <li>Profile menu with theme selection and sign out</li>
            <li>Quick action button for adding tasks</li>
            <li>Vertical navigation with active state indicators</li>
            <li>Responsive mobile drawer</li>
          </ul>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
  },
};
