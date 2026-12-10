import { describe, it, expect } from 'vitest';
import { validateCanvasHtml } from '../src/tools/validate.js';

describe('validateCanvasHtml', () => {
  it('passes clean HTML', () => {
    const html = '<div style="color:#0033A0;"><h2>Hello</h2></div>';
    const result = validateCanvasHtml(html);
    expect(result.valid).toBe(true);
    expect(result.violations).toHaveLength(0);
  });

  it('flags <style> blocks', () => {
    const result = validateCanvasHtml('<style>body{color:red}</style>');
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('No <style> blocks');
  });

  it('flags <script> tags', () => {
    const result = validateCanvasHtml('<script>alert(1)</script>');
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('No <script>');
  });

  // Instructure's published allowlist (checked 2026-12-10) now permits these.
  it.each([
    ['box-shadow', 'box-shadow: 0 2px 4px #000;'],
    ['gap', 'display:flex;gap:16px;'],
    ['opacity', 'opacity:0.5;'],
    ['transform', 'transform: rotate(3deg);'],
    ['transition', 'transition: all 0.2s;'],
    ['animation', 'animation: spin 1s;'],
    ['text-transform', 'text-transform:uppercase;'],
    ['position: relative', 'position: relative;'],
    ['position: absolute', 'position:absolute;top:0;'],
    ['background-position', 'background-position: center;'],
    ['rgba color', 'color:rgba(0,0,0,0.5);'],
  ])('allows %s', (_name, css) => {
    const result = validateCanvasHtml(`<div style="${css}">`);
    expect(result.valid).toBe(true);
    expect(result.violations).toHaveLength(0);
  });

  it('still flags filter (not on the allowlist)', () => {
    const result = validateCanvasHtml('<div style="filter: blur(2px);">');
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('filter');
  });

  it.each(['fixed', 'sticky'])('flags position: %s', (value) => {
    const result = validateCanvasHtml(`<div style="color:red;position: ${value};top:0;">`);
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('position');
  });

  it('does not flag position-like properties with fixed/sticky values', () => {
    const result = validateCanvasHtml('<div style="background-position: sticky;">');
    expect(result.valid).toBe(true);
  });

  it('flags <h1> tags', () => {
    const result = validateCanvasHtml('<h1>Title</h1>');
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('No <h1>');
  });

  it('flags img without alt attribute', () => {
    const result = validateCanvasHtml('<img src="photo.jpg">');
    expect(result.valid).toBe(false);
    expect(result.violations[0].rule).toContain('alt=""');
  });

  it('passes img with alt attribute', () => {
    const result = validateCanvasHtml('<img src="photo.jpg" alt="A photo">');
    expect(result.valid).toBe(true);
  });

  it('returns multiple violations', () => {
    const result = validateCanvasHtml('<style>.a{}</style><h1>Title</h1>');
    expect(result.violations.length).toBeGreaterThanOrEqual(2);
  });
});
