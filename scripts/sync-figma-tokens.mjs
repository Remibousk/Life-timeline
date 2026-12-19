#!/usr/bin/env node

/**
 * Figma Design Tokens Sync Script
 * Fetches color fills from Figma and writes reference CSS/JSON into design-tokens/
 * (never overwrites src/app/globals.css).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const FIGMA_FILE_KEY = process.env.FIGMA_FILE_KEY;
const FIGMA_ACCESS_TOKEN = process.env.FIGMA_ACCESS_TOKEN;

if (!FIGMA_FILE_KEY) {
  console.error('❌ Error: FIGMA_FILE_KEY not set in .env.local');
  process.exit(1);
}

if (!FIGMA_ACCESS_TOKEN || FIGMA_ACCESS_TOKEN === 'your_token_here') {
  console.error('❌ Error: FIGMA_ACCESS_TOKEN not set in .env.local');
  process.exit(1);
}

async function fetchFigmaFile() {
  const url = `https://api.figma.com/v1/files/${encodeURIComponent(FIGMA_FILE_KEY)}`;
  console.log('🔄 Fetching file data from Figma...');
  const response = await fetch(url, {
    headers: { 'X-Figma-Token': FIGMA_ACCESS_TOKEN },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Figma API error: ${response.status} - ${error}`);
  }

  return response.json();
}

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

function extractColorsFromNode(node, colors = {}) {
  if (node.fills && Array.isArray(node.fills)) {
    for (const fill of node.fills) {
      if (fill.type === 'SOLID' && fill.color) {
        const name = node.name.replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();
        colors[`--color-${name}`] = rgbaToHex(fill.color);
      }
    }
  }

  if (node.children) {
    for (const child of node.children) {
      extractColorsFromNode(child, colors);
    }
  }

  return colors;
}

async function main() {
  try {
    const fileData = await fetchFigmaFile();
    const cssVariables = fileData?.document ? extractColorsFromNode(fileData.document) : {};
    const count = Object.keys(cssVariables).length;

    console.log(`📊 Found ${count} color tokens`);
    if (count === 0) {
      console.warn('⚠️  No colors extracted. Check your Figma file structure.');
      return;
    }

    const outDir = path.join(__dirname, '../design-tokens');
    fs.mkdirSync(outDir, { recursive: true });

    const variableLines = Object.entries(cssVariables)
      .map(([name, value]) => `  ${name}: ${value};`)
      .join('\n');

    fs.writeFileSync(
      path.join(outDir, 'figma-tokens.css'),
      `/* Generated from Figma */\n@theme {\n${variableLines}\n}\n`,
      'utf-8'
    );
    fs.writeFileSync(
      path.join(outDir, 'figma-tokens.json'),
      JSON.stringify(cssVariables, null, 2),
      'utf-8'
    );

    console.log('💾 Saved tokens to design-tokens/figma-tokens.{css,json}');
  } catch (error) {
    console.error('❌ Error:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
