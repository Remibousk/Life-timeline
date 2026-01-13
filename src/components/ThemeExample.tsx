'use client';

import { useTheme } from '@/hooks/useTheme';
import { Sun, Moon, Monitor } from 'lucide-react';
import { Button } from '@/components/Button';

export function ThemeExample() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  return (
    <div style={{ padding: '2rem' }}>
      <h2 style={{ 
        color: `var(--${resolvedTheme}-text-high)`,
        marginBottom: '1rem',
        fontSize: '1.5rem',
        fontWeight: 'bold'
      }}>
        Design Tokens Demo
      </h2>

      {/* Theme Toggle */}
      <div style={{ marginBottom: '2rem', display: 'flex', gap: '0.5rem' }}>
        <Button
          onClick={() => setTheme('light')}
          variant="primary"
          size="small"
          icon={<Sun size={16} />}
        >
          Light
        </Button>

        <Button
          onClick={() => setTheme('dark')}
          variant="primary"
          size="small"
          icon={<Moon size={16} />}
        >
          Dark
        </Button>

        <Button
          onClick={() => setTheme('system')}
          variant="primary"
          size="small"
          icon={<Monitor size={16} />}
        >
          System
        </Button>
      </div>

      {/* Button Variants */}
      <div style={{ marginBottom: '2rem' }}>
        <h3 style={{ 
          color: `var(--${resolvedTheme}-text-default)`,
          marginBottom: '0.75rem',
          fontSize: '1.125rem',
          fontWeight: '600'
        }}>
          Button Variants
        </h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <Button variant="primary" size="small">
            Brand
          </Button>

          <Button variant="danger" size="small">
            Danger
          </Button>

          <Button variant="text" size="small">
            Warning
          </Button>

          <Button variant="text-subtle" size="small">
            Subtle
          </Button>
        </div>
      </div>

      {/* Color Cards */}
      <div>
        <h3 style={{ 
          color: `var(--${resolvedTheme}-text-default)`,
          marginBottom: '0.75rem',
          fontSize: '1.125rem',
          fontWeight: '600'
        }}>
          Background Accents
        </h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '1rem' }}>
          {['purple', 'red', 'green', 'yellow', 'orange', 'blue'].map(color => (
            <div
              key={color}
              style={{
                padding: '1rem',
                borderRadius: '0.5rem',
                backgroundColor: `var(--${resolvedTheme}-background-accent-${color}-low)`,
                border: `1px solid var(--${resolvedTheme}-border-neutral-low)`,
                textAlign: 'center'
              }}
            >
              <div style={{ 
                color: `var(--${resolvedTheme}-text-default)`,
                textTransform: 'capitalize',
                fontWeight: '500'
              }}>
                {color}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: '2rem', padding: '1rem', borderRadius: '0.5rem', backgroundColor: `var(--${resolvedTheme}-background-neutral-default)` }}>
        <p style={{ color: `var(--${resolvedTheme}-text-low)`, fontSize: '0.875rem' }}>
          Current theme mode: <strong style={{ color: `var(--${resolvedTheme}-text-high)` }}>{theme}</strong> (resolved: {resolvedTheme})
        </p>
      </div>
    </div>
  );
}
