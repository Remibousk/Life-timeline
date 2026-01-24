import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { ConfirmDialog } from './ConfirmDialog';
import { useState } from 'react';
import { Button } from '../Button';

const meta: Meta<typeof ConfirmDialog> = {
  title: 'Components/Modals/ConfirmDialog',
  component: ConfirmDialog,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: ['danger', 'warning', 'info'],
      description: 'The visual style variant affecting the confirm button',
    },
    isOpen: {
      control: 'boolean',
      description: 'Whether the dialog is visible',
    },
    title: {
      control: 'text',
      description: 'Dialog title',
    },
    message: {
      control: 'text',
      description: 'Dialog message/description',
    },
    confirmLabel: {
      control: 'text',
      description: 'Text for the confirm button',
    },
    cancelLabel: {
      control: 'text',
      description: 'Text for the cancel button',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// ============================================
// Variants
// ============================================

export const Danger: Story = {
  args: {
    isOpen: true,
    title: 'Delete Event',
    message:
      'Are you sure you want to delete this event? This action cannot be undone.',
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    variant: 'danger',
    onConfirm: () => console.log('Confirmed'),
    onCancel: () => console.log('Cancelled'),
  },
};

export const Warning: Story = {
  args: {
    isOpen: true,
    title: 'Discard Changes',
    message: 'You have unsaved changes. Are you sure you want to discard them?',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep Editing',
    variant: 'warning',
    onConfirm: () => console.log('Confirmed'),
    onCancel: () => console.log('Cancelled'),
  },
};

export const Info: Story = {
  args: {
    isOpen: true,
    title: 'Confirm Action',
    message: 'This will mark all items as complete. Do you want to proceed?',
    confirmLabel: 'Proceed',
    cancelLabel: 'Cancel',
    variant: 'info',
    onConfirm: () => console.log('Confirmed'),
    onCancel: () => console.log('Cancelled'),
  },
};

// ============================================
// Use Cases
// ============================================

export const DeleteConfirmation: Story = {
  args: {
    isOpen: true,
    title: 'Delete Milestone',
    message:
      'This will permanently delete "Launch MVP" and all associated events. This action cannot be undone.',
    confirmLabel: 'Delete Milestone',
    cancelLabel: 'Cancel',
    variant: 'danger',
    onConfirm: () => console.log('Deleted'),
    onCancel: () => console.log('Cancelled'),
  },
};

export const UnsavedChanges: Story = {
  args: {
    isOpen: true,
    title: 'Unsaved Changes',
    message:
      'You have unsaved changes to your timeline. Would you like to save before leaving?',
    confirmLabel: 'Leave Without Saving',
    cancelLabel: 'Go Back',
    variant: 'warning',
    onConfirm: () => console.log('Left without saving'),
    onCancel: () => console.log('Went back'),
  },
};

export const MarkComplete: Story = {
  args: {
    isOpen: true,
    title: 'Mark as Complete',
    message:
      'This will mark "Q1 Goals" as complete and archive all sub-tasks. You can undo this later.',
    confirmLabel: 'Mark Complete',
    cancelLabel: 'Cancel',
    variant: 'info',
    onConfirm: () => console.log('Marked complete'),
    onCancel: () => console.log('Cancelled'),
  },
};

// ============================================
// Interactive Examples
// ============================================

const InteractiveDeleteTemplate = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);

  if (deleted) {
    return (
      <div className="p-8 flex flex-col items-center gap-4">
        <p className="text-[var(--theme-text-default)]">Item deleted!</p>
        <Button
          onClick={() => {
            setDeleted(false);
          }}
          variant="secondary"
        >
          Reset Demo
        </Button>
      </div>
    );
  }

  return (
    <div className="p-8">
      <Button onClick={() => setIsOpen(true)} variant="danger">
        Delete Item
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        title="Delete Event"
        message="Are you sure you want to delete this event? This action cannot be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          setDeleted(true);
          setIsOpen(false);
        }}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  );
};

export const InteractiveDelete: Story = {
  render: () => <InteractiveDeleteTemplate />,
};

const InteractiveDiscardTemplate = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasChanges, setHasChanges] = useState(true);

  return (
    <div className="p-8 flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span className="text-[var(--theme-text-default)]">
          {hasChanges ? 'You have unsaved changes' : 'No changes'}
        </span>
        <Button
          onClick={() => setHasChanges(true)}
          variant="secondary"
          size="small"
          disabled={hasChanges}
        >
          Make Changes
        </Button>
      </div>
      <Button
        onClick={() => {
          if (hasChanges) {
            setIsOpen(true);
          }
        }}
        variant="tertiary"
      >
        Navigate Away
      </Button>
      <ConfirmDialog
        isOpen={isOpen}
        title="Discard Changes"
        message="You have unsaved changes. Are you sure you want to discard them?"
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        variant="warning"
        onConfirm={() => {
          setHasChanges(false);
          setIsOpen(false);
        }}
        onCancel={() => setIsOpen(false)}
      />
    </div>
  );
};

export const InteractiveDiscard: Story = {
  render: () => <InteractiveDiscardTemplate />,
};

// ============================================
// Custom Labels
// ============================================

export const CustomLabels: Story = {
  args: {
    isOpen: true,
    title: 'Sign Out',
    message: 'Are you sure you want to sign out of your account?',
    confirmLabel: 'Yes, Sign Out',
    cancelLabel: 'Stay Signed In',
    variant: 'info',
    onConfirm: () => console.log('Signed out'),
    onCancel: () => console.log('Stayed'),
  },
};

export const LongMessage: Story = {
  args: {
    isOpen: true,
    title: 'Export Data',
    message:
      'You are about to export all your timeline data. This includes all milestones, events, goals, and associated metadata. The export process may take a few minutes depending on the amount of data. A download link will be sent to your email when ready.',
    confirmLabel: 'Start Export',
    cancelLabel: 'Cancel',
    variant: 'info',
    onConfirm: () => console.log('Export started'),
    onCancel: () => console.log('Cancelled'),
  },
};
