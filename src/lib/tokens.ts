import darkTokens from '../../Theme/Life-Dark.tokens.json';
import lightTokens from '../../Theme/Summ-Light.tokens.json';

type TokenValue = {
  $type: string;
  $value: string | { hex: string };
  $extensions?: any;
};

type TokenTree = {
  [key: string]: TokenValue | TokenTree;
};

// Helper to check if an object is a token value
function isTokenValue(obj: any): obj is TokenValue {
  return obj && typeof obj === 'object' && '$type' in obj && '$value' in obj;
}

// Helper to resolve token references like "{_Base.Neutral.100}"
function resolveTokenReference(value: string, tokens: TokenTree): string {
  if (typeof value !== 'string' || !value.startsWith('{') || !value.endsWith('}')) {
    return value;
  }

  const path = value.slice(1, -1).split('.');
  let current: any = tokens;

  for (const key of path) {
    if (current && typeof current === 'object' && key in current) {
      current = current[key];
    } else {
      return value; // Return original if path not found
    }
  }

  if (isTokenValue(current)) {
    const resolvedValue = typeof current.$value === 'string' 
      ? current.$value 
      : current.$value.hex;
    
    // Recursively resolve if the value is also a reference
    return resolveTokenReference(resolvedValue, tokens);
  }

  return value;
}

// Helper to extract hex color from token value
function getColorValue(value: string | { hex: string }): string {
  if (typeof value === 'string') {
    return value;
  }
  return value.hex || '';
}

// Flatten token tree and resolve all references
function flattenTokens(tokens: TokenTree, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  // First pass: collect all tokens
  for (const [key, value] of Object.entries(tokens)) {
    const newPrefix = prefix ? `${prefix}-${key}` : key;

    if (isTokenValue(value)) {
      if (value.$type === 'color') {
        const rawValue = getColorValue(value.$value);
        result[newPrefix.toLowerCase()] = rawValue;
      }
    } else if (typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenTokens(value as TokenTree, newPrefix));
    }
  }

  return result;
}

// Resolve all token references after flattening
function resolveAllReferences(tokens: Record<string, string>, sourceTokens: TokenTree): Record<string, string> {
  const resolved: Record<string, string> = {};
  
  for (const [key, value] of Object.entries(tokens)) {
    resolved[key] = resolveTokenReference(value, sourceTokens);
  }
  
  return resolved;
}

// Process and export tokens
const flatDarkTokens = flattenTokens(darkTokens as unknown as TokenTree);
const flatLightTokens = flattenTokens(lightTokens as unknown as TokenTree);

export const darkThemeTokens = resolveAllReferences(flatDarkTokens, darkTokens as unknown as TokenTree);
export const lightThemeTokens = resolveAllReferences(flatLightTokens, lightTokens as unknown as TokenTree);

// Generate CSS variables
export function generateCSSVariables(tokens: Record<string, string>, prefix = 'theme'): string {
  return Object.entries(tokens)
    .map(([key, value]) => `  --${prefix}-${key}: ${value};`)
    .join('\n');
}

// Export for use in components
export type ThemeTokens = typeof darkThemeTokens;
