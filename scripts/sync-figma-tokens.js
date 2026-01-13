#!/usr/bin/env node

/**
 * Figma Design Tokens Sync Script
 * Fetches variables from Figma and generates Tailwind CSS variables
 */

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

const FIGMA_FILE_KEY = '6aULHHDiww1UKkBv1ovH0W';
const FIGMA_ACCESS_TOKEN = process.env.FIGMA_ACCESS_TOKEN;

if (!FIGMA_ACCESS_TOKEN || FIGMA_ACCESS_TOKEN === 'your_token_here') {
  console.error('❌ Error: FIGMA_ACCESS_TOKEN not set in .env.local');
  console.error('Get your token from: https://www.figma.com/settings');
  process.exit(1);
}

/**
 * Fetch file data and styles from Figma file
 */
async function fetchFigmaFile() {
  const url = `https://api.figma.com/v1/files/${FIGMA_FILE_KEY}`;
  
  console.log('🔄 Fetching file data from Figma...');
  
  const response = await fetch(url, {
    headers: {
      'X-Figma-Token': FIGMA_ACCESS_TOKEN,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Figma API error: ${response.status} - ${error}`);
  }

  return response.json();
}

/**
 * Fetch styles from Figma file
 */
async function fetchFigmaStyles() {
  const url = `https://api.figma.com/v1/files/${FIGMA_FILE_KEY}/styles`;
  
  console.log('🔄 Fetching styles from Figma...');
  
  const response = await fetch(url, {
    headers: {
      'X-Figma-Token': FIGMA_ACCESS_TOKEN,
    },
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Figma API error: ${response.status} - ${error}`);
  }

  return response.json();
}

/**
 * Convert Figma RGBA to hex color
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
 * Convert Figma variable to CSS value
 */
function convertVariableValue(variable, variableById) {
  const valueByMode = variable.valuesByMode;
  const firstMode = Object.keys(valueByMode)[0];
  const value = valueByMode[firstMode];

  // Handle alias (reference to another variable)
  if (value && typeof value === 'object' && value.type === 'VARIABLE_ALIAS') {
    const aliasedVar = variableById[value.id];
    if (aliasedVar) {
      // Return CSS variable reference
      return `var(--${aliasedVar.name.replace(/\//g, '-').toLowerCase()})`;
    }
  }

  // Handle different variable types
  switch (variable.resolvedType) {
    case 'COLOR':
      return rgbaToHex(value);
    
    case 'FLOAT':
      return `${value}px`;
    
    case 'STRING':
      return `"${value}"`;
    
    default:
      return value;
  }
}

/**
 * Extract colors from Figma document nodes
 */
function extractColorsFromNode(node, colors = {}) {
  // Check for fills with color
  if (node.fills && Array.isArray(node.fills)) {
    node.fills.forEach(fill => {
      if (fill.type === 'SOLID' && fill.color) {
        const name = node.name.replace(/[^a-zA-Z0-9-]/g, '-').toLowerCase();
        colors[name] = rgbaToHex(fill.color);
      }
    });
  }
  
  // Recursively process children
  if (node.children) {
    node.children.forEach(child => extractColorsFromNode(child, colors));
  }
  
  return colors;
}

/**
 * Transform Figma styles to Tailwind CSS @theme format
 */
function transformStylesToTailwindTheme(fileData, stylesData) {
  const cssVariables = {};
  
  // Extract colors from styles
  if (stylesData && stylesData.meta && stylesData.meta.styles) {
    stylesData.meta.styles.forEach(style => {
      if (style.style_type === 'FILL') {
        const name = style.name.replace(/\//g, '-').toLowerCase();
        // We'll need to look up the actual color from file data
        cssVariables[`--color-${name}`] = '#000000'; // placeholder
      }
    });
  }
  
  // Extract colors from document nodes
  if (fileData && fileData.document) {
    const colors = extractColorsFromNode(fileData.document);
    Object.entries(colors).forEach(([name, value]) => {
      cssVariables[`--color-${name}`] = value;
    });
  }
  
  return cssVariables;
}

/**
 * Generate globals.css with Figma tokens
 */
function generateGlobalCSS(cssVariables) {
  const variableLines = Object.entries(cssVariables)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');

  return `@import "tailwindcss";

@theme {
${variableLines}
}

body {
  background: var(--color-background);
  color: var(--color-foreground);
  font-family: var(--font-sans), Arial, Helvetica, sans-serif;
}
`;
}

/**
 * Main function
 */
async function main() {
  try {
    // Fetch file data and styles from Figma
    const [fileData, stylesData] = await Promise.all([
      fetchFigmaFile(),
      fetchFigmaStyles()
    ]);
    
    console.log('✅ File data fetched successfully');
    
    // Transform to Tailwind format
    const cssVariables = transformStylesToTailwindTheme(fileData, stylesData);
    
    console.log(`📊 Found ${Object.keys(cssVariables).length} color tokens`);
    
    if (Object.keys(cssVariables).length === 0) {
      console.warn('⚠️  No colors extracted. Check your Figma file structure.');
      console.log('\nTip: Make sure your colors are defined as frames or components with solid fills.');
      return;
    }
    
    // Generate CSS
    const cssContent = generateGlobalCSS(cssVariables);
    
    // Write to globals.css
    const globalsPath = path.join(__dirname, '../src/app/globals.css');
    fs.writeFileSync(globalsPath, cssContent, 'utf-8');
    
    console.log('✅ Updated src/app/globals.css');
    console.log('\n🎨 Figma tokens synced successfully!');
    
    // Also save raw tokens as JSON for reference
    const tokensPath = path.join(__dirname, '../design-tokens/figma-tokens.json');
    fs.mkdirSync(path.dirname(tokensPath), { recursive: true });
    fs.writeFileSync(tokensPath, JSON.stringify(cssVariables, null, 2), 'utf-8');
    
    console.log('💾 Saved tokens to design-tokens/figma-tokens.json');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
