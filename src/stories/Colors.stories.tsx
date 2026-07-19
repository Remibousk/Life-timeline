import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const meta: Meta = {
  title: 'Design System/Colors',
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

// ─── Types ───────────────────────────────────────────────────────────────────

interface SwatchItem {
  label: string;
  variable: string;
}

interface PaletteRow {
  name: string;
  swatches: SwatchItem[];
}

interface SemanticGroup {
  title: string;
  swatches: SwatchItem[];
}

// ─── Base palette data (hex values — @theme vars aren't resolved by Vite) ────

const basePalettes: PaletteRow[] = [
  {
    name: 'Brand',
    swatches: [
      { label: '50',   variable: '#FAF5FF' },
      { label: '100',  variable: '#F2E7FF' },
      { label: '200',  variable: '#E5D3FF' },
      { label: '300',  variable: '#D1B0FF' },
      { label: '400',  variable: '#B57EFF' },
      { label: '500',  variable: '#A55FFF' },
      { label: '600',  variable: '#842BF2' },
      { label: '700',  variable: '#711AD5' },
      { label: '800',  variable: '#611AAF' },
      { label: '900',  variable: '#51178B' },
      { label: '1000', variable: '#340268' },
    ],
  },
  {
    name: 'Neutral',
    swatches: [
      { label: '000',  variable: '#FFFEF8' },
      { label: '100',  variable: '#FCFBF3' },
      { label: '200',  variable: '#F9F8EE' },
      { label: '300',  variable: '#F1F0E2' },
      { label: '400',  variable: '#E1DFCF' },
      { label: '500',  variable: '#B2AEA2' },
      { label: '600',  variable: '#8A8275' },
      { label: '700',  variable: '#645C4F' },
      { label: '800',  variable: '#453E33' },
      { label: '900',  variable: '#2F2B24' },
      { label: '1000', variable: '#28241E' },
      { label: '1100', variable: '#201D19' },
      { label: '1200', variable: '#191613' },
      { label: '1300', variable: '#12110F' },
      { label: '1400', variable: '#080706' },
    ],
  },
  {
    name: 'Red',
    swatches: [
      { label: '50',   variable: '#FFF5F3' },
      { label: '100',  variable: '#FFE6E1' },
      { label: '200',  variable: '#FFD2C9' },
      { label: '300',  variable: '#FEB2A3' },
      { label: '400',  variable: '#FB866F' },
      { label: '500',  variable: '#F35B3C' },
      { label: '600',  variable: '#E14221' },
      { label: '700',  variable: '#BD3418' },
      { label: '800',  variable: '#9C2F18' },
      { label: '900',  variable: '#812C1C' },
      { label: '1000', variable: '#461209' },
    ],
  },
  {
    name: 'Green',
    swatches: [
      { label: '50',   variable: '#F5FAF3' },
      { label: '100',  variable: '#E9F5E4' },
      { label: '200',  variable: '#D3E9C9' },
      { label: '300',  variable: '#AED79E' },
      { label: '400',  variable: '#82BD6C' },
      { label: '500',  variable: '#599643' },
      { label: '600',  variable: '#4A8336' },
      { label: '700',  variable: '#3D672E' },
      { label: '800',  variable: '#335328' },
      { label: '900',  variable: '#2A4622' },
      { label: '1000', variable: '#13250D' },
    ],
  },
  {
    name: 'Yellow',
    swatches: [
      { label: '50',   variable: '#FFFFE7' },
      { label: '100',  variable: '#FEFFC1' },
      { label: '200',  variable: '#FFFD86' },
      { label: '300',  variable: '#FFF341' },
      { label: '400',  variable: '#FFE40D' },
      { label: '500',  variable: '#FFD500' },
      { label: '600',  variable: '#D19C00' },
      { label: '700',  variable: '#A67002' },
      { label: '800',  variable: '#89570A' },
      { label: '900',  variable: '#74470F' },
      { label: '1000', variable: '#442504' },
    ],
  },
  {
    name: 'Orange',
    swatches: [
      { label: '50',   variable: '#FEF7EE' },
      { label: '100',  variable: '#FEEDD8' },
      { label: '200',  variable: '#FBD8AE' },
      { label: '300',  variable: '#F5B46E' },
      { label: '400',  variable: '#F19546' },
      { label: '500',  variable: '#ED7822' },
      { label: '600',  variable: '#E05E17' },
      { label: '700',  variable: '#BA4614' },
      { label: '800',  variable: '#933919' },
      { label: '900',  variable: '#783117' },
      { label: '1000', variable: '#401509' },
    ],
  },
  {
    name: 'Blue',
    swatches: [
      { label: '50',   variable: '#ECF1FF' },
      { label: '100',  variable: '#DEE5FF' },
      { label: '200',  variable: '#C2D0FF' },
      { label: '300',  variable: '#9CB0FF' },
      { label: '400',  variable: '#7584FF' },
      { label: '500',  variable: '#5258FF' },
      { label: '600',  variable: '#3E36F6' },
      { label: '700',  variable: '#352BD8' },
      { label: '800',  variable: '#2B25AE' },
      { label: '900',  variable: '#282689' },
      { label: '1000', variable: '#181650' },
    ],
  },
  {
    name: 'Sky',
    swatches: [
      { label: '50',   variable: '#F3F9F8' },
      { label: '100',  variable: '#DDF1F0' },
      { label: '200',  variable: '#BBDFDF' },
      { label: '300',  variable: '#94CDCC' },
      { label: '400',  variable: '#62ADAF' },
      { label: '500',  variable: '#469195' },
      { label: '600',  variable: '#3C787E' },
      { label: '700',  variable: '#376268' },
      { label: '800',  variable: '#335357' },
      { label: '900',  variable: '#2D474B' },
      { label: '1000', variable: '#192E33' },
    ],
  },
  {
    name: 'Grey',
    swatches: [
      { label: '100',  variable: '#F9FAFB' },
      { label: '200',  variable: '#F3F4F6' },
      { label: '300',  variable: '#E5E7EB' },
      { label: '400',  variable: '#D1D5DB' },
      { label: '500',  variable: '#B3B9C4' },
      { label: '600',  variable: '#8993A5' },
      { label: '700',  variable: '#758195' },
      { label: '800',  variable: '#626F86' },
      { label: '900',  variable: '#44546F' },
      { label: '1000', variable: '#2C3E5D' },
      { label: '1100', variable: '#172B4D' },
      { label: '1200', variable: '#091E42' },
      { label: '1300', variable: '#06152E' },
      { label: '1400', variable: '#030C1B' },
    ],
  },
  {
    name: 'Bone',
    swatches: [
      { label: '50',  variable: '#fcfbf9' },
      { label: '100', variable: '#f7f5f0' },
      { label: '200', variable: '#efeadd' },
      { label: '300', variable: '#e5dcc6' },
      { label: '400', variable: '#d7c6a5' },
      { label: '500', variable: '#c8ae86' },
      { label: '600', variable: '#ba956a' },
      { label: '700', variable: '#9b7a54' },
      { label: '800', variable: '#7f6446' },
      { label: '900', variable: '#67513b' },
      { label: '950', variable: '#372b1f' },
    ],
  },
];

// ─── Semantic token data (theme-aware) ───────────────────────────────────────

const semanticGroups: SemanticGroup[] = [
  {
    title: 'Elevation',
    swatches: ['default', 'low', 'medium', 'high', 'highest'].map((n) => ({
      label: n,
      variable: `--theme-elevation-${n}`,
    })),
  },
  {
    title: 'Text',
    swatches: ['high', 'default', 'low', 'disabled', 'inverse', 'brand', 'danger', 'warning', 'success', 'white'].map((n) => ({
      label: n,
      variable: `--theme-text-${n}`,
    })),
  },
  {
    title: 'Background — Neutral',
    swatches: [
      { label: 'lowest-default', variable: '--theme-background-neutral-lowest-default' },
      { label: 'lowest-hover', variable: '--theme-background-neutral-lowest-hover' },
      { label: 'lowest-pressed', variable: '--theme-background-neutral-lowest-pressed' },
      { label: 'default', variable: '--theme-background-neutral-default' },
      { label: 'hover', variable: '--theme-background-neutral-hover' },
      { label: 'pressed', variable: '--theme-background-neutral-pressed' },
      { label: 'disabled', variable: '--theme-background-disabled' },
    ],
  },
  {
    title: 'Background — Functional',
    swatches: [
      { label: 'brand-default', variable: '--theme-background-brand-default' },
      { label: 'brand-hover', variable: '--theme-background-brand-hover' },
      { label: 'brand-pressed', variable: '--theme-background-brand-pressed' },
      { label: 'danger-default', variable: '--theme-background-danger-default' },
      { label: 'warning-default', variable: '--theme-background-warning-default' },
      { label: 'success-default', variable: '--theme-background-success-default' },
      { label: 'input-default', variable: '--theme-background-input-default' },
      { label: 'input-hover', variable: '--theme-background-input-hover' },
    ],
  },
  {
    title: 'Border',
    swatches: [
      { label: 'neutral-default', variable: '--theme-border-neutral-default' },
      { label: 'neutral-low', variable: '--theme-border-neutral-low' },
      { label: 'neutral-medium', variable: '--theme-border-neutral-medium' },
      { label: 'neutral-high', variable: '--theme-border-neutral-high' },
      { label: 'neutral-highest', variable: '--theme-border-neutral-highest' },
      { label: 'brand', variable: '--theme-border-brand' },
      { label: 'danger', variable: '--theme-border-danger' },
      { label: 'warning', variable: '--theme-border-warning' },
      { label: 'success', variable: '--theme-border-success' },
      { label: 'disabled', variable: '--theme-border-disabled' },
    ],
  },
  {
    title: 'Icon',
    swatches: ['high', 'default', 'low', 'disabled', 'inverse', 'brand', 'danger', 'warning', 'success', 'white'].map((n) => ({
      label: n,
      variable: `--theme-icon-${n}`,
    })),
  },
  {
    title: 'Button',
    swatches: [
      { label: 'brand-default', variable: '--theme-button-brand-default' },
      { label: 'brand-hover', variable: '--theme-button-brand-hover' },
      { label: 'brand-pressed', variable: '--theme-button-brand-pressed' },
      { label: 'brand-text', variable: '--theme-button-brand-text' },
      { label: 'neutral-default', variable: '--theme-button-neutral-default' },
      { label: 'neutral-hover', variable: '--theme-button-neutral-hover' },
      { label: 'neutral-pressed', variable: '--theme-button-neutral-pressed' },
      { label: 'danger-default', variable: '--theme-button-danger-default' },
      { label: 'danger-hover', variable: '--theme-button-danger-hover' },
      { label: 'danger-pressed', variable: '--theme-button-danger-pressed' },
      { label: 'disabled', variable: '--theme-button-disabled' },
    ],
  },
  {
    title: 'Event Colors',
    swatches: ['purple', 'blue', 'green', 'yellow', 'orange', 'red', 'sky'].map((n) => ({
      label: n,
      variable: `--theme-event-color-${n}`,
    })),
  },
  {
    title: 'Event Colors — 20% Opacity',
    swatches: ['purple', 'blue', 'green', 'yellow', 'orange', 'red', 'sky'].map((n) => ({
      label: n,
      variable: `--theme-event-color-${n}-20`,
    })),
  },
  {
    title: 'Event Colors — 60% Opacity',
    swatches: ['purple', 'blue', 'green', 'yellow', 'orange', 'red', 'sky'].map((n) => ({
      label: n,
      variable: `--theme-event-color-${n}-60`,
    })),
  },
];

// ─── Components ──────────────────────────────────────────────────────────────

function Swatch({ label, variable }: SwatchItem) {
  return (
    <div
      title={variable.startsWith('#') ? variable : variable}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 5,
        minWidth: 52,
        flex: '0 0 auto',
      }}
    >
      <div
        style={{
          width: 52,
          height: 44,
          borderRadius: 8,
          background: variable.startsWith('#') ? variable : `var(${variable})`,
          border: '1px solid rgba(128, 128, 128, 0.2)',
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.04)',
        }}
      />
      <span
        style={{
          fontSize: 10,
          color: 'var(--theme-text-low)',
          textAlign: 'center',
          lineHeight: 1.3,
          maxWidth: 52,
          wordBreak: 'break-word',
        }}
      >
        {label}
      </span>
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2
      style={{
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        color: 'var(--theme-text-low)',
        margin: '0 0 16px',
      }}
    >
      {children}
    </h2>
  );
}

function Divider() {
  return (
    <hr
      style={{
        border: 'none',
        borderTop: '1px solid var(--theme-border-neutral-default)',
        margin: '32px 0',
      }}
    />
  );
}

function BasePalettes() {
  return (
    <section>
      <SectionHeading>Base Palettes</SectionHeading>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {basePalettes.map((row) => (
          <div
            key={row.name}
            style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}
          >
            <span
              style={{
                width: 72,
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--theme-text-default)',
                paddingTop: 12,
                flexShrink: 0,
              }}
            >
              {row.name}
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {row.swatches.map((swatch) => (
                <Swatch key={swatch.variable} {...swatch} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SemanticTokens() {
  return (
    <section>
      <SectionHeading>Semantic Tokens — theme-aware</SectionHeading>
      <p
        style={{
          fontSize: 12,
          color: 'var(--theme-text-low)',
          marginBottom: 24,
          marginTop: -8,
        }}
      >
        These tokens update when you switch between light and dark using the toolbar above.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {semanticGroups.map((group) => (
          <div key={group.title}>
            <h3
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--theme-text-default)',
                marginBottom: 10,
              }}
            >
              {group.title}
            </h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {group.swatches.map((swatch) => (
                <Swatch key={swatch.variable} {...swatch} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ColorLibrary() {
  return (
    <div
      style={{
        fontFamily: 'var(--font-sans), system-ui, sans-serif',
        maxWidth: 1200,
        padding: '8px 0',
      }}
    >
      <h1
        style={{
          fontSize: 22,
          fontWeight: 700,
          color: 'var(--theme-text-high)',
          marginBottom: 4,
        }}
      >
        Color Library
      </h1>
      <p
        style={{
          fontSize: 13,
          color: 'var(--theme-text-low)',
          marginBottom: 32,
        }}
      >
        All design tokens from the Figma token library. Hover any swatch to see its CSS variable name.
      </p>

      <BasePalettes />
      <Divider />
      <SemanticTokens />
    </div>
  );
}

// ─── Story ───────────────────────────────────────────────────────────────────

export const AllColors: Story = {
  name: 'All Colors',
  render: () => <ColorLibrary />,
};
