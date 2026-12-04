/**
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import swc from '@swc/core';
import fs from 'node:fs';
import path from 'node:path';

const HEX_COLOR_REGEX = /#[0-9A-Fa-f]{3,8}\b/;
const RGBA_COLOR_REGEX = /^rgba?\(\s*\d/;
// Style property names in a StyleSheet object. Only values under these keys are
// colour values; a hex string anywhere else (a testID, a brand constant, a
// default prop) is not a hardcoded colour.
const STYLE_COLOR_KEYS = new Set([
  'color',
  'backgroundColor',
  'borderColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'borderStartColor',
  'borderEndColor',
  'shadowColor',
  'textShadowColor',
  'textDecorationColor',
  'tintColor',
  'overlayColor',
  'underlineColorAndroid',
  'separatorColor',
  'placeholderTextColor',
  'selectionColor',
  'rippleColor',
]);

// True when a string/template node is used as a colour value: the value of a
// style property (`{ color: "#fff" }`), a template literal building a colour
// factory, or the argument of `rgb()` / `rgba()`.
const isColorValueContext = (parent, key) => {
  if (parent?.type === 'KeyValueProperty' && parent.key?.type === 'Identifier' && STYLE_COLOR_KEYS.has(parent.key.value)) {
    return key === 'value';
  }
  if (parent?.type === 'TemplateLiteral') return true;
  if (parent?.type === 'CallExpression') return key === 'expression';
  return false;
};

// Standard HTML and SVG host elements have no React Native implementation.
// Unknown names can belong to a custom native view manager and are left alone.
const WEB_ELEMENTS = new Set(`
  a abbr address area article aside audio b base bdi bdo blockquote body br button
  canvas caption cite code col colgroup data datalist dd del details dfn dialog div
  dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head
  header hgroup hr html i iframe img input ins kbd label legend li link main map
  mark menu meta meter nav noscript object ol optgroup option output p picture pre
  progress q rp rt ruby s samp script search section select slot small source span
  strong style sub summary sup table tbody td template textarea tfoot th thead time
  title tr track u ul var video wbr svg animate animateMotion animateTransform circle
  clipPath defs desc ellipse feBlend feColorMatrix feComponentTransfer feComposite
  feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight feDropShadow
  feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage feMerge feMergeNode
  feMorphology feOffset fePointLight feSpecularLighting feSpotLight feTile feTurbulence
  filter foreignObject g image line linearGradient marker mask metadata mpath path
  pattern polygon polyline radialGradient rect set stop switch symbol text textPath
  tspan use view
`.trim().split(/\s+/));


async function validateComponent(filePath) {
  if (!filePath) {
    console.error("Usage: node validate.js <path-to-component>");
    process.exit(1);
  }
  try {
    const code = fs.readFileSync(filePath, 'utf-8');
    const filename = path.basename(filePath);
    const ast = await swc.parse(code, { syntax: "typescript", tsx: true });
    let hasInterface = false;
    let hasExportedInterface = false;
    let colorIssues = [];
    let htmlElements = [];

    console.log("Scanning AST...");

    const walk = (node, parent, key) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const item of node) walk(item, parent, key);
        return;
      }

      if ((node.type === 'TsInterfaceDeclaration' || node.type === 'TsTypeAliasDeclaration') && node.id?.value?.endsWith('Props')) {
        hasInterface = true;
        if (parent?.type === 'ExportDeclaration') {
          hasExportedInterface = true;
        }
      }

      // Check for hardcoded colors in string and template literals. Template
      // literals keep their text in TemplateElement nodes, not StringLiteral.
      // Only flag strings that are used as colour values; a hex-looking string
      // in a testID, a brand constant, or a default prop is not a hardcode.
      const text = node.type === 'StringLiteral' ? node.value
        : node.type === 'TemplateElement' ? (node.cooked ?? node.raw) : null;
      if (typeof text === 'string' && isColorValueContext(parent, key)) {
        if (HEX_COLOR_REGEX.test(text)) colorIssues.push(text);
        if (RGBA_COLOR_REGEX.test(text)) colorIssues.push(text);
      }

      // Check for HTML elements used as JSX tags
      if (node.type === 'JSXOpeningElement' && node.name?.type === 'Identifier') {
        const tagName = node.name.value;
        if (WEB_ELEMENTS.has(tagName)) {
          htmlElements.push(tagName);
        }
      }

      // Descend into every object, not only into nodes with a `type`: SWC keeps
      // call arguments and array elements in `{ spread, expression }` wrappers
      // and class method bodies in a `function` object, all without a `type`.
      for (const key in node) {
        if (key === 'span') continue;
        if (node[key] && typeof node[key] === 'object') walk(node[key], node, key);
      }
    };
    walk(ast, null);

    console.log(`--- Validation for: ${filename} ---`);

    let valid = true;

    if (hasExportedInterface) {
      console.log("PASS: Exported Props interface found.");
    } else if (hasInterface) {
      console.error("WARN: Props interface found but not exported. Add 'export' keyword.");
      valid = false;
    } else {
      console.error("FAIL: Missing Props interface (must end in 'Props' and be exported).");
      valid = false;
    }

    if (colorIssues.length === 0) {
      console.log("PASS: No hardcoded color values found.");
    } else {
      console.error(`FAIL: Found ${colorIssues.length} hardcoded colors. Use theme.ts instead.`);
      colorIssues.forEach(c => console.error(`   - ${c}`));
      valid = false;
    }

    if (htmlElements.length === 0) {
      console.log("PASS: No HTML elements found. Using React Native primitives.");
    } else {
      const unique = [...new Set(htmlElements)];
      console.error(`FAIL: Found HTML elements: ${unique.join(', ')}. Replace with React Native components.`);
      valid = false;
    }

    if (valid) {
      console.log("\nCOMPONENT VALID.");
      process.exit(0);
    } else {
      console.error("\nVALIDATION FAILED.");
      process.exit(1);
    }
  } catch (err) {
    console.error("ERROR:", err.message);
    process.exit(1);
  }
}

validateComponent(process.argv[2]);
