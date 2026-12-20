import type { ReactNode } from 'react';

export function ClerkProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function useAuth() {
  return {
    isLoaded: true,
    isSignedIn: false,
    userId: null,
  };
}

export function useUser() {
  return {
    isLoaded: true,
    isSignedIn: true,
    user: {
      id: 'storybook-user',
      fullName: 'Alex Rivera',
      firstName: 'Alex',
      primaryEmailAddress: { emailAddress: 'alex@lifetimeline.app' },
    },
  };
}

export function UserButton() {
  return (
    <button
      type="button"
      aria-label="Account menu"
      title="Alex Rivera (Storybook preview)"
      className="flex size-8 items-center justify-center rounded-full bg-accent-solid text-xs font-semibold text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      AR
    </button>
  );
}
