#!/usr/bin/env node

/**
 * Import manually exported Figma tokens
 * 
 * Usage:
 * 1. In Figma, select your color swatches/frames
 * 2. Right-click → Copy as → Copy as JSON
 * 3. Paste the JSON into design-tokens/figma-export.json
 * 4. Run: npm run import-tokens
 */

const fs = require('fs');
const path = require('path');

const TOKENS_FILE = path.join(__dirname, '../design-tokens/figma-export.json');
const OUTPUT_FILE = path.join(__dirname, '../src/app/globals.css');

/**
 * Convert Figma RGBA to hex
 */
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

/**
 * Extract colors from Figma JSON export
 */
function extractColors(nodes, colors = {}) {
  nodes.forEach(node => {
    // Get color from fills
    if (node.fills && Array.isArray(node.fills)) {
      node.fills.forEach(fill => {
        if (fill.type === 'SOLID' && fill.color) {
          const name = node.name
            .replace(/[^a-zA-Z0-9-\/]/g, '-')
            .replace(/\//g, '-')
            .toLowerCase();
          colors[`--color-${name}`] = rgbaToHex(fill.color);
        }
      });
    }
    
    // Recursively process children
    if (node.children) {
      extractColors(node.children, colors);
    }
  });
  
  return colors;
}

/**
 * Generate globals.css
 */
function generateCSS(tokens) {
  const lines = Object.entries(tokens)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');

  return `@import "tailwindcss";

@theme {
${lines}
}

body {
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--font-sans), Arial, Helvetica, sans-serif;
}
`;
}

/**
 * Main
 */
function main() {
  try {
    // Check if tokens file exists
    if (!fs.existsSync(TOKENS_FILE)) {
      console.error('❌ Token file not found:', TOKENS_FILE);
      console.log('\nTo export from Figma:');
      console.log('1. Select your color frames/swatches in Figma');
      console.log('2. Right-click → Copy as → Copy as JSON');
      console.log('3. Create design-tokens/figma-export.json and paste the JSON');
      console.log('4. Run this script again');
      process.exit(1);
    }

    // Read and parse tokens
    const json = JSON.parse(fs.readFileSync(TOKENS_FILE, 'utf-8'));
    
    // Extract colors
    const colors = extractColors(Array.isArray(json) ? json : [json]);
    
    console.log(`📊 Found ${Object.keys(colors).length} color tokens`);
    
    if (Object.keys(colors).length === 0) {
      console.warn('⚠️  No colors found in export');
      process.exit(1);
    }
    
    // Generate CSS
    const css = generateCSS(colors);
    
    // Write to file
    fs.writeFileSync(OUTPUT_FILE, css, 'utf-8');
    
    console.log('✅ Updated src/app/globals.css');
    console.log('\n🎨 Tokens imported successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
