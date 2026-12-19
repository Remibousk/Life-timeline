import darkTokens from '../../Theme/Life-Dark.tokens.json';
import lightTokens from '../../Theme/Summ-Light.tokens.json';

type TokenValue = {
  $type: string;
  $value: string | { hex: string };
  $extensions?: Record<string, unknown>;
};

type TokenTree = {
  [key: string]: TokenValue | TokenTree;
};

function isRecord(obj: unknown): obj is Record<string, unknown> {
  return typeof obj === 'object' && obj !== null && !Array.isArray(obj);
}

function isTokenValue(obj: unknown): obj is TokenValue {
  return isRecord(obj) && '$type' in obj && '$value' in obj;
}

function resolveTokenReference(
  value: string,
  tokens: TokenTree,
  depth = 0
): string {
  if (depth > 10 || typeof value !== 'string' || !value.startsWith('{') || !value.endsWith('}')) {
    return value;
  }

  const path = value.slice(1, -1).split('.');
  let current: unknown = tokens;

  for (const key of path) {
    if (isRecord(current) && key in current) {
      current = current[key];
    } else {
      return value;
    }
  }

  if (isTokenValue(current)) {
    const resolvedValue =
      typeof current.$value === 'string' ? current.$value : current.$value.hex;
    return resolveTokenReference(resolvedValue, tokens, depth + 1);
  }

  return value;
}

function getColorValue(value: string | { hex: string }): string {
  if (typeof value === 'string') {
    return value;
  }
  return value.hex || '';
}

function flattenTokens(tokens: TokenTree, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  for (const [key, value] of Object.entries(tokens)) {
    const newPrefix = prefix ? `${prefix}-${key}` : key;

    if (isTokenValue(value)) {
      if (value.$type === 'color') {
        result[newPrefix.toLowerCase()] = getColorValue(value.$value);
      }
    } else if (isRecord(value)) {
      Object.assign(result, flattenTokens(value as TokenTree, newPrefix));
    }
  }

  return result;
}

function resolveAllReferences(
  tokens: Record<string, string>,
  sourceTokens: TokenTree
): Record<string, string> {
  const resolved: Record<string, string> = {};
  for (const [key, value] of Object.entries(tokens)) {
    resolved[key] = resolveTokenReference(value, sourceTokens);
  }
  return resolved;
}

const flatDarkTokens = flattenTokens(darkTokens as unknown as TokenTree);
const flatLightTokens = flattenTokens(lightTokens as unknown as TokenTree);

export const darkThemeTokens = resolveAllReferences(
  flatDarkTokens,
  darkTokens as unknown as TokenTree
);
export const lightThemeTokens = resolveAllReferences(
  flatLightTokens,
  lightTokens as unknown as TokenTree
);

export type ThemeTokens = typeof darkThemeTokens;
