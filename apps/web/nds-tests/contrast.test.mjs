import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Run from apps/web with node --test nds-tests/contrast.test.mjs.
const css = readFileSync(new URL("../components/nds/tokens.css", import.meta.url), "utf8");
const tokens = new Map(
  Array.from(css.matchAll(/--([\w-]+):\s*([^;]+);/g), ([, name, value]) => [name, value.trim()]),
);

function luminance(name) {
  const value = tokens.get(name);
  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  if (alias) return luminance(alias[1]);
  assert.match(value, /^#[\da-f]{6}$/i, `Expected a solid sRGB color for --${name}`);
  const [r, g, b] = value.slice(1).match(/../g).map(hex => {
    const channel = parseInt(hex, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function check(foreground, background, minimum = 4.5) {
  const a = luminance(foreground);
  const b = luminance(background);
  const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  assert.ok(ratio >= minimum, `--${foreground} on --${background} is ${ratio}:1, needs ${minimum}:1`);
}

const surfaces = [
  "ui-background", "ui-surface", "ui-surface-subtle", "ui-surface-info",
  "ui-action-selected-background", "ui-action-secondary-pressed",
];

for (const surface of surfaces) {
  test(`Text, controls and offset focus outlines on --${surface}`, () => {
    for (const text of ["ui-text-primary", "ui-text-secondary", "ui-text-muted", "ui-link", "semantic-danger-foreground"]) {
      check(text, surface);
    }
    for (const indicator of ["ui-border-control", "ui-focus", "ui-action-selected-indicator"]) {
      check(indicator, surface, 3);
    }
  });
}

test("Button and selection states", () => {
  for (const fill of ["ui-primary", "ui-action-primary-hover", "ui-action-primary-pressed"]) {
    check("ui-text-inverse", fill);
    check("ui-focus-inverse", fill, 3);
  }
  for (const state of ["background", "hover", "pressed"]) {
    check("ui-action-secondary-foreground", `ui-action-secondary-${state}`);
    check("ui-border-control", `ui-action-secondary-${state}`, 3);
  }
  check("ui-action-selected-foreground", "ui-action-selected-background");
  check("ui-action-destructive-foreground", "ui-action-destructive-background");
  check("ui-action-destructive-foreground", "ui-action-destructive-hover");
  check("ui-disabled-foreground", "ui-disabled-background");
  check("ui-text-inverse", "ui-inverse-backdrop");
  check("ui-focus-inverse", "ui-inverse-backdrop", 3);
});

test("Status labels on their paired surfaces", () => {
  for (const tone of ["success", "warning", "danger", "information", "neutral"]) {
    check(`semantic-${tone}-foreground`, `semantic-${tone}-background`);
  }
});
