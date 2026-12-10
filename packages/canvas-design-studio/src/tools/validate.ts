export interface ValidationViolation {
  rule: string;
  context: string;
}

export interface ValidationResult {
  valid: boolean;
  violations: ValidationViolation[];
}

const RULES: Array<{ name: string; pattern: RegExp; message: string }> = [
  {
    name: 'no-style-block',
    pattern: /<style[\s>]/i,
    message: 'No <style> blocks — all CSS must be inline style="" attributes',
  },
  {
    name: 'no-script-tag',
    pattern: /<script[\s>]/i,
    message: 'No <script> tags — JavaScript is not allowed in Canvas RCE',
  },
  {
    name: 'no-filter',
    pattern: /(?<![a-z-])filter\s*:/i,
    message: 'No filter property — stripped by Canvas sanitizer',
  },
  {
    name: 'no-position-fixed-sticky',
    pattern: /(?<![a-z-])position\s*:\s*(?:fixed|sticky)\b/i,
    message: 'No position: fixed or sticky — removed by Canvas for security (static, relative, absolute are allowed)',
  },
  {
    name: 'no-h1',
    pattern: /<h1[\s>]/i,
    message: 'No <h1> tags — Canvas reserves H1 for the page title',
  },
];

export function validateCanvasHtml(html: string): ValidationResult {
  const violations: ValidationViolation[] = [];
  const stripped = html.replace(/<!--[\s\S]*?-->/g, '');

  for (const rule of RULES) {
    const match = stripped.match(rule.pattern);
    if (match) {
      violations.push({
        rule: rule.message,
        context: match[0].trim(),
      });
    }
  }

  const imgTags = stripped.match(/<img[^>]*>/gi) ?? [];
  for (const img of imgTags) {
    if (!/alt\s*=/i.test(img)) {
      violations.push({
        rule: 'All <img> tags must have an alt="" attribute',
        context: img.substring(0, 60) + '...',
      });
    }
  }

  return { valid: violations.length === 0, violations };
}
