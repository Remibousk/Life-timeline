import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { MainContentArea } from './MainContentArea';
import { Sidebar } from './Sidebar';
import { UIProvider } from '@/contexts/UIContext';
import { ViewProvider } from '@/contexts/ViewContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import React from 'react';

// Wrapper component that provides all required contexts for Sidebar
function WithProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <UIProvider>
        <ViewProvider>
          {children}
        </ViewProvider>
      </UIProvider>
    </ThemeProvider>
  );
}

const meta: Meta<typeof MainContentArea> = {
  title: 'Layout/MainContentArea',
  component: MainContentArea,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    className: {
      control: 'text',
      description: 'Additional CSS classes for the content area',
    },
    children: {
      control: false,
      description: 'Content to render inside the main content area',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Basic Examples
// ============================================

export const Default: Story = {
  args: {
    children: (
      <div className="p-6">
        <h1 className="text-2xl font-semibold text-[var(--theme-text-high)] mb-4">
          Main Content Area
        </h1>
        <p className="text-[var(--theme-text-default)]">
          This is the main content area with elevation.default background sitting on top of an elevation.low background frame.
        </p>
      </div>
    ),
  },
  decorators: [
    (Story) => (
      <div className="h-screen bg-[var(--theme-elevation-default)]">
        <Story />
      </div>
    ),
  ],
};

export const Empty: Story = {
  args: {},
  decorators: [
    (Story) => (
      <div className="h-screen bg-[var(--theme-elevation-default)]">
        <Story />
      </div>
    ),
  ],
};

// ============================================
// With Sidebar Layout
// ============================================

export const WithSidebar: Story = {
  render: () => (
    <WithProviders>
      <div className="flex h-screen bg-[var(--theme-elevation-default)]">
        <Sidebar />
        <MainContentArea>
        <div className="p-6">
          <h1 className="text-2xl font-semibold text-[var(--theme-text-high)] mb-4">
            Content with Sidebar
          </h1>
          <p className="text-[var(--theme-text-default)] mb-4">
            This demonstrates how the MainContentArea works alongside the Sidebar component.
            The content area has a subtle elevation difference from the background frame.
          </p>
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="p-4 rounded-lg bg-[var(--theme-background-neutral-default)] border border-[var(--theme-border-neutral-default)]"
              >
                <h3 className="font-medium text-[var(--theme-text-high)]">Card {item}</h3>
                <p className="text-sm text-[var(--theme-text-low)] mt-1">
                  Example content card
                </p>
              </div>
            ))}
          </div>
        </div>
      </MainContentArea>
      </div>
    </WithProviders>
  ),
  parameters: {
    layout: 'fullscreen',
  },
};

// ============================================
// Content Variations
// ============================================

export const WithScrollableContent: Story = {
  render: () => (
    <div className="h-screen bg-[var(--theme-elevation-default)]">
      <MainContentArea>
        <div className="p-6">
          <h1 className="text-2xl font-semibold text-[var(--theme-text-high)] mb-4">
            Scrollable Content
          </h1>
          {Array.from({ length: 20 }, (_, i) => (
            <div
              key={i}
              className="p-4 mb-4 rounded-lg bg-[var(--theme-background-neutral-default)] border border-[var(--theme-border-neutral-default)]"
            >
              <h3 className="font-medium text-[var(--theme-text-high)]">Item {i + 1}</h3>
              <p className="text-sm text-[var(--theme-text-low)] mt-1">
                This is a scrollable list item to demonstrate overflow behavior.
                The content area should scroll while the outer frame remains fixed.
              </p>
            </div>
          ))}
        </div>
      </MainContentArea>
    </div>
  ),
  decorators: [],
};

export const WithDenseContent: Story = {
  render: () => (
    <div className="h-screen bg-[var(--theme-elevation-default)]">
      <MainContentArea className="p-0">
        <div className="divide-y divide-[var(--theme-border-neutral-default)]">
          {Array.from({ length: 15 }, (_, i) => (
            <div
              key={i}
              className="px-4 py-3 hover:bg-[var(--theme-background-neutral-hover)] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-[var(--theme-text-default)]">
                    List Item {i + 1}
                  </h3>
                  <p className="text-sm text-[var(--theme-text-low)]">
                    Secondary text description
                  </p>
                </div>
                <span className="text-xs text-[var(--theme-text-low)]">
                  {new Date().toLocaleDateString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      </MainContentArea>
    </div>
  ),
};

// ============================================
// Elevation Showcase
// ============================================

export const ElevationLevelsShowcase: Story = {
  render: () => (
    <div className="h-screen bg-[var(--theme-elevation-default)] p-6">
      <h2 className="text-xl font-semibold text-[var(--theme-text-high)] mb-4">
        Elevation Levels Comparison
      </h2>
      <div className="grid grid-cols-5 gap-4 h-48">
        <div className="bg-[var(--theme-elevation-default)] rounded-lg p-4 flex flex-col justify-end">
          <span className="text-xs font-mono text-[var(--theme-text-low)]">elevation.default</span>
        </div>
        <div className="bg-[var(--theme-elevation-low)] rounded-lg p-4 flex flex-col justify-end">
          <span className="text-xs font-mono text-[var(--theme-text-low)]">elevation.low</span>
        </div>
        <div className="bg-[var(--theme-elevation-medium)] rounded-lg p-4 flex flex-col justify-end">
          <span className="text-xs font-mono text-[var(--theme-text-low)]">elevation.medium</span>
        </div>
        <div className="bg-[var(--theme-elevation-high)] rounded-lg p-4 flex flex-col justify-end">
          <span className="text-xs font-mono text-[var(--theme-text-low)]">elevation.high</span>
        </div>
        <div className="bg-[var(--theme-elevation-highest)] rounded-lg p-4 flex flex-col justify-end">
          <span className="text-xs font-mono text-[var(--theme-text-low)]">elevation.highest</span>
        </div>
      </div>
      
      <div className="mt-8">
        <h3 className="text-lg font-medium text-[var(--theme-text-high)] mb-3">
          MainContentArea Structure
        </h3>
        <div className="bg-[var(--theme-elevation-low)] p-3 rounded-lg">
          <div className="text-xs text-[var(--theme-text-low)] mb-2 px-1">
            ← elevation.low (outer frame)
          </div>
          <div className="bg-[var(--theme-elevation-default)] rounded-lg p-6 min-h-32">
            <div className="text-xs text-[var(--theme-text-low)]">
              ← elevation.default (content area with 8px radius)
            </div>
            <p className="text-[var(--theme-text-default)] mt-4">
              The content sits here with proper visual hierarchy.
            </p>
          </div>
        </div>
      </div>
    </div>
  ),
  parameters: {
    layout: 'fullscreen',
  },
};

// ============================================
// Full App Layout Preview
// ============================================

export const FullAppLayout: Story = {
  render: () => (
    <WithProviders>
      <div className="flex h-screen bg-[var(--theme-elevation-default)]">
        <Sidebar />
        <MainContentArea>
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-2xl font-semibold text-[var(--theme-text-high)]">
              Timeline
            </h1>
            <div className="flex gap-2">
              <button className="px-3 py-1.5 text-sm rounded-md bg-[var(--theme-button-brand-default)] text-[var(--theme-button-brand-text)] hover:bg-[var(--theme-button-brand-hover)] transition-colors">
                Add Event
              </button>
            </div>
          </div>
          
          <div className="space-y-4">
            {['Today', 'This Week', 'This Month'].map((section) => (
              <div key={section}>
                <h2 className="text-sm font-medium text-[var(--theme-text-low)] uppercase tracking-wider mb-3">
                  {section}
                </h2>
                <div className="space-y-2">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="p-4 rounded-lg bg-[var(--theme-background-neutral-default)] border border-[var(--theme-border-neutral-default)] hover:border-[var(--theme-border-neutral-high)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-2 h-2 mt-2 rounded-full bg-[var(--theme-button-brand-default)]" />
                        <div className="flex-1">
                          <h3 className="font-medium text-[var(--theme-text-default)]">
                            {section} Task {item}
                          </h3>
                          <p className="text-sm text-[var(--theme-text-low)] mt-0.5">
                            Description of the task or event
                          </p>
                        </div>
                        <span className="text-xs text-[var(--theme-text-low)]">
                          2:00 PM
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </MainContentArea>
      </div>
    </WithProviders>
  ),
  parameters: {
    layout: 'fullscreen',
  },
};
