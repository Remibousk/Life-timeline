#!/usr/bin/env node

/**
 * Import manually exported Figma tokens into design-tokens/imported-tokens.css
 * (never overwrites src/app/globals.css).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOKENS_FILE = path.join(__dirname, '../design-tokens/figma-export.json');
const OUTPUT_FILE = path.join(__dirname, '../design-tokens/imported-tokens.css');

function rgbaToHex(rgba) {
  const r = Math.round(rgba.r * 255);
  const g = Math.round(rgba.g * 255);
  const b = Math.round(rgba.b * 255);

  const toHex = (n) => n.toString(16).padStart(2, '0');

  if (rgba.a !== undefined && rgba.a < 1) {
    const a = Math.round(rgba.a * 255);
    return `#${toHex(r)}${toHex(g)}${toHex(b)}${toHex(a)}`;
  }

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function extractColors(nodes, colors = {}) {
  for (const node of nodes) {
    if (node.fills && Array.isArray(node.fills)) {
      for (const fill of node.fills) {
        if (fill.type === 'SOLID' && fill.color) {
          const name = node.name
            .replace(/[^a-zA-Z0-9-/]/g, '-')
            .replace(/\//g, '-')
            .toLowerCase();
          colors[`--color-${name}`] = rgbaToHex(fill.color);
        }
      }
    }

    if (node.children) {
      extractColors(node.children, colors);
    }
  }

  return colors;
}

function generateCSS(tokens) {
  const lines = Object.entries(tokens)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');

  return `/* Generated from design-tokens/figma-export.json */\n@theme {\n${lines}\n}\n`;
}

function main() {
  try {
    if (!fs.existsSync(TOKENS_FILE)) {
      console.error('❌ Token file not found:', TOKENS_FILE);
      process.exit(1);
    }

    const json = JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf-8'));
    const colors = extractColors(Array.isArray(json) ? json : [json]);

    console.log(`📊 Found ${Object.keys(colors).length} color tokens`);

    if (Object.keys(colors).length === 0) {
      console.warn('⚠️  No colors found in export');
      process.exit(1);
    }

    fs.mkdirSync(path.dirname(OUTPUT_FILE), { recursive: true });
    fs.writeFileSync(OUTPUT_FILE, generateCSS(colors), 'utf-8');
    console.log(`✅ Wrote tokens to ${OUTPUT_FILE}`);
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
