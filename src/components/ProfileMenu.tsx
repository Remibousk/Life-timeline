'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon, Monitor } from 'lucide-react';
import { UserButton, useUser } from '@clerk/nextjs';
import { useTheme } from '@/contexts/ThemeContext';

type ThemeOption = 'light' | 'dark' | 'system';

const themeOptions: { value: ThemeOption; icon: React.ReactNode; label: string }[] = [
  { value: 'light', icon: <Sun size={14} />, label: 'Light' },
  { value: 'dark', icon: <Moon size={14} />, label: 'Dark' },
  { value: 'system', icon: <Monitor size={14} />, label: 'System' },
];

export function ProfileMenu() {
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();
  const { isSignedIn } = useUser();

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsThemeOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close menu on Escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsThemeOpen(false);
      }
    }

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  return (
    <div ref={menuRef} className="flex items-center gap-3">
      {/* Theme Toggle */}
      <div className="relative">
        <button
          onClick={() => setIsThemeOpen(!isThemeOpen)}
          className="p-2 rounded-lg 
            hover:bg-[var(--theme-background-neutral-hover)] 
            active:bg-[var(--theme-background-neutral-pressed)]
            text-[var(--theme-text-default)]
            transition-colors"
          aria-label="Change theme"
        >
          {theme === 'dark' ? (
            <Moon size={18} className="text-[var(--theme-icon-default)]" />
          ) : theme === 'light' ? (
            <Sun size={18} className="text-[var(--theme-icon-default)]" />
          ) : (
            <Monitor size={18} className="text-[var(--theme-icon-default)]" />
          )}
        </button>

        {/* Theme Dropdown */}
        {isThemeOpen && (
          <div 
            className="absolute left-0 mt-2 w-36 rounded-xl 
              bg-[var(--theme-elevation-medium)] 
              border border-[var(--theme-border-neutral-default)]
              shadow-lg z-50 overflow-hidden p-1"
            role="menu"
          >
            {themeOptions.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  setTheme(option.value);
                  setIsThemeOpen(false);
                }}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors
                  ${theme === option.value 
                    ? 'bg-[var(--theme-background-neutral-pressed)] text-[var(--theme-text-high)]' 
                    : 'text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]'
                  }`}
                role="menuitem"
              >
                <span className={theme === option.value ? 'text-[var(--theme-icon-brand)]' : 'text-[var(--theme-icon-default)]'}>
                  {option.icon}
                </span>
                <span>{option.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Clerk User Button */}
      {isSignedIn && (
        <UserButton 
          appearance={{
            elements: {
              avatarBox: "w-8 h-8",
              userButtonPopoverCard: "bg-[var(--theme-elevation-medium)] border border-[var(--theme-border-neutral-default)]",
              userButtonPopoverActionButton: "text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]",
              userButtonPopoverActionButtonText: "text-[var(--theme-text-default)]",
              userButtonPopoverFooter: "hidden",
            }
          }}
        />
      )}
    </div>
  );
}
