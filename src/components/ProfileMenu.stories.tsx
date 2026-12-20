import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ProfileMenu } from './ProfileMenu';

const meta: Meta<typeof ProfileMenu> = {
  title: 'Components/ProfileMenu',
  component: ProfileMenu,
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <div className="flex items-center gap-4 rounded-window border border-subtle bg-surface p-4">
      <ProfileMenu />
      <span className="text-xs text-secondary">
        Click the theme icon to open the compact Remos appearance popover.
      </span>
    </div>
  ),
};
