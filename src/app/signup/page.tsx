import { SignUp } from '@clerk/nextjs';

export default function SignupPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--theme-elevation-default)] px-4">
      <SignUp 
        appearance={{
          elements: {
            rootBox: "mx-auto",
            card: "bg-[var(--theme-elevation-low)] border border-[var(--theme-border-neutral-low)] shadow-sm",
            headerTitle: "text-[var(--theme-text-high)]",
            headerSubtitle: "text-[var(--theme-text-low)]",
            socialButtonsBlockButton: "border-[var(--theme-border-neutral-default)] text-[var(--theme-text-default)] hover:bg-[var(--theme-background-neutral-hover)]",
            formFieldLabel: "text-[var(--theme-text-default)]",
            formFieldInput: "bg-[var(--theme-background-input-default)] border-[var(--theme-border-neutral-default)] text-[var(--theme-text-default)]",
            footerActionLink: "text-[var(--theme-text-brand)] hover:text-[var(--theme-text-brand)]",
          }
        }}
      />
    </main>
  );
}
