import type { Meta, StoryObj } from '@storybook/nextjs-vite';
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
              <div className="flex h-screen bg-[var(--theme-elevation-default)]">
                <Story />
                <div className="flex-1 p-8 flex items-center justify-center">
                  <div className="text-center">
                    <h2 className="text-2xl font-bold text-[var(--theme-text-high)] mb-2">
                      Main Content Area
                    </h2>
                    <p className="text-[var(--theme-text-low)]">
                      The sidebar appears on the left. Try toggling it!
                    </p>
                  </div>
                </div>
              </div>
            </UIProvider>
          </ViewProvider>
        </TimelineProvider>
      </ThemeProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  render: () => (
    <div className="p-8 max-w-4xl">
      <h1 className="text-3xl font-bold text-[var(--theme-text-high)] mb-4">
        Sidebar Component
      </h1>
      <p className="text-[var(--theme-text-default)] mb-6">
        A collapsible navigation sidebar with profile menu, action button, view switcher, and toggle functionality.
      </p>
      
      <div className="flex h-[600px] border border-[var(--theme-border-neutral-default)] rounded-lg overflow-hidden">
        <ThemeProvider>
          <TimelineProvider>
            <ViewProvider>
              <UIProvider>
                <Sidebar />
                <div className="flex-1 bg-[var(--theme-elevation-default)] p-8 flex items-center justify-center">
                  <div className="text-center">
                    <h2 className="text-xl font-semibold text-[var(--theme-text-high)] mb-2">
                      Content Area
                    </h2>
                    <p className="text-sm text-[var(--theme-text-low)]">
                      Main application content goes here
                    </p>
                  </div>
                </div>
              </UIProvider>
            </ViewProvider>
          </TimelineProvider>
        </ThemeProvider>
      </div>

      <div className="mt-8 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-[var(--theme-text-high)] mb-2">
            Features
          </h3>
          <ul className="list-disc list-inside space-y-1 text-[var(--theme-text-default)]">
            <li>Collapsible sidebar with smooth animations</li>
            <li>Profile menu with theme selection and sign out</li>
            <li>Quick action button for adding tasks</li>
            <li>Vertical navigation with active state indicators</li>
            <li>Floating toggle button when collapsed</li>
          </ul>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-[var(--theme-text-high)] mb-2">
            Components Used
          </h3>
          <ul className="list-disc list-inside space-y-1 text-[var(--theme-text-default)]">
            <li>ProfileMenu - User profile and settings</li>
            <li>Button - Action buttons</li>
            <li>ViewSwitcher - Navigation tabs in vertical orientation</li>
          </ul>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'padded',
  },
};
