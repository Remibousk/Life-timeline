'use client';

import React, { useState, useRef, useEffect } from 'react';
import { User, Sun, Moon, Monitor, ChevronDown, LogOut } from 'lucide-react';
import { useTheme } from '@/contexts/ThemeContext';

type ThemeOption = 'light' | 'dark' | 'system';

const themeOptions: { value: ThemeOption; icon: React.ReactNode; label: string }[] = [
  { value: 'light', icon: <Sun size={14} />, label: 'Light' },
  { value: 'dark', icon: <Moon size={14} />, label: 'Dark' },
  { value: 'system', icon: <Monitor size={14} />, label: 'System' },
];

export function ProfileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { theme, setTheme } = useTheme();

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close menu on Escape key
  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  const handleSignOut = () => {
    // TODO: Implement actual sign out logic
    window.location.href = '/login';
  };

  return (
    <div ref={menuRef} className="relative">
      {/* Profile Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-xl 
          bg-[var(--theme-background-neutral-default)] 
          hover:bg-[var(--theme-background-neutral-hover)] 
          active:bg-[var(--theme-background-neutral-pressed)]
          border border-[var(--theme-border-neutral-default)]
          text-[var(--theme-text-default)]
          transition-colors"
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <div className="w-7 h-7 rounded-full bg-[var(--theme-background-brand-default)] flex items-center justify-center">
          <User size={16} className="text-[var(--theme-icon-brand)]" />
        </div>
        <ChevronDown 
          size={16} 
          className={`text-[var(--theme-icon-low)] transition-transform ${isOpen ? 'rotate-180' : ''}`} 
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className="absolute right-0 mt-2 w-52 rounded-xl 
            bg-[var(--theme-elevation-medium)] 
            border border-[var(--theme-border-neutral-default)]
            shadow-lg z-50 overflow-hidden"
          role="menu"
        >
          {/* Theme Section */}
          <div className="p-3">
            <div className="text-xs font-medium text-[var(--theme-text-low)] uppercase tracking-wide mb-2">
              Theme
            </div>
            {/* 3-Option Button Group */}
            <div className="flex rounded-lg bg-[var(--theme-background-neutral-default)] p-1 gap-1">
              {themeOptions.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setTheme(option.value)}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-colors
                    ${theme === option.value 
                      ? 'bg-[var(--theme-elevation-medium)] text-[var(--theme-text-high)] shadow-sm' 
                      : 'text-[var(--theme-text-low)] hover:text-[var(--theme-text-default)]'
                    }`}
                  role="menuitem"
                  title={option.label}
                >
                  <span className={theme === option.value ? 'text-[var(--theme-icon-brand)]' : ''}>
                    {option.icon}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Divider */}
          <div className="h-px bg-[var(--theme-border-neutral-default)]" />

          {/* Sign Out */}
          <div className="p-2">
            <button
              onClick={handleSignOut}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm
                text-[var(--theme-text-danger)] hover:bg-[var(--theme-background-danger-default)]
                transition-colors"
              role="menuitem"
            >
              <LogOut size={16} />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
