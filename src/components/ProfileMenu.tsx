'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { UserButton, useUser } from '@clerk/nextjs';
import {
  ButtonGroup,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ThemeSwitcherControls,
  useThemeSwitcherControls,
  type ButtonGroupOption,
} from '@remos/ui';
import { useTheme } from '@/contexts/ThemeContext';

type ThemeMode = 'light' | 'dark' | 'system';

const MODE_OPTIONS: ButtonGroupOption<ThemeMode>[] = [
  { value: 'light', label: 'Light', icon: <Sun aria-hidden className="size-3.5" /> },
  { value: 'dark', label: 'Dark', icon: <Moon aria-hidden className="size-3.5" /> },
  { value: 'system', label: 'System', icon: <Monitor aria-hidden className="size-3.5" /> },
];

const MODE_ICONS: Record<ThemeMode, typeof Sun> = {
  light: Sun,
  dark: Moon,
  system: Monitor,
};

export function ProfileMenu() {
  const { theme, setTheme } = useTheme();
  const { controls } = useThemeSwitcherControls();
  const { isSignedIn } = useUser();

  // Mode gets its own segmented control; the rest stay as compact dropdowns.
  const pickerControls = controls.filter((control) => control.id !== 'mode');
  const ModeIcon = MODE_ICONS[theme];

  return (
    <div className="flex items-center gap-3">
      <Popover>
        <PopoverTrigger asChild>
          <IconButton
            variant="ghost"
            aria-label="Theme settings"
            data-testid="profile-theme-trigger"
          >
            <ModeIcon aria-hidden className="text-secondary" />
          </IconButton>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-3">
          <p className="type-xs mb-2 font-medium text-secondary">Appearance</p>
          <ButtonGroup
            size="sm"
            ariaLabel="Appearance mode"
            value={theme}
            onChange={setTheme}
            options={MODE_OPTIONS}
            className="w-full [&>button]:flex-1"
          />
          <div className="mt-3 flex flex-col gap-1.5">
            {pickerControls.map((control) => (
              <div key={control.id} className="flex items-center gap-2">
                <span aria-hidden className="type-xs w-[4.5rem] shrink-0 text-secondary">
                  {control.label}
                </span>
                <div role="group" aria-label={control.label} className="min-w-0 flex-1">
                  <ThemeSwitcherControls controls={[control]} testIdPrefix="profile-theme" />
                </div>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {isSignedIn && (
        <UserButton
          appearance={{
            elements: {
              avatarBox: 'w-8 h-8',
              userButtonPopoverFooter: 'hidden',
            },
          }}
        />
      )}
    </div>
  );
}
