import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { roundTripCheck } from './roundTrip';

const require = createRequire(import.meta.url);

/**
 * roundTripCheck() reads `window.MathQuill` at call time (see roundTrip.ts),
 * so it needs a real `window`/`document` backed by the *exact* jQuery
 * 1.11.0 + MathQuill 0.10.1 UMD builds the README tells host pages to load
 * via <script> tags (see README "Prerequisites"), loaded as globals -- the
 * same setup a real browser page ends up with, not a mock of MathQuill.
 *
 * This mirrors a working jsdom+jQuery+MathQuill harness that was built and
 * run standalone before this suite existed (see the due-diligence review
 * that led to this file), ported here as real, in-repo test coverage.
 */
beforeAll(() => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'http://localhost/',
    pretendToBeVisual: true,
  });
  // `defineProperty` (not a plain assignment/Object.assign) because Node
  // ships its own read-only `globalThis.navigator` getter that a direct
  // assignment can't overwrite.
  for (const [key, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
  })) {
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  }

  // MathQuill 0.10.x requires jQuery to be a global before it loads.
  dom.window.eval(
    readFileSync(require.resolve('jquery/dist/jquery.js'), 'utf8')
  );
  dom.window.eval(
    readFileSync(require.resolve('mathquill/build/mathquill.js'), 'utf8')
  );
});

interface Sample {
  label: string;
  latex: string;
  /** Whether MathQuill 0.10.1 reproduces `latex` byte-for-byte (whitespace-insensitive). */
  expectedSafe: boolean;
}

/**
 * The same ~20 real-world-shaped LaTeX samples exercised by the standalone
 * harness (algebra, fractions, exponents, chemistry subscripts/mhchem,
 * matrices/cases, integrals/sums, trig/log, text and spacing macros).
 * `expectedSafe` records what that harness actually measured against real
 * MathQuill 0.10.1 -- not an assumption.
 */
const samples: Sample[] = [
  // simple algebra
  { label: 'simple algebra 1', latex: 'x^2 + 3x + 1', expectedSafe: true },
  { label: 'simple algebra 2', latex: '2x - 5 = 7', expectedSafe: true },
  {
    label: 'quadratic formula',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    expectedSafe: true,
  },
  // fractions
  { label: 'simple fraction', latex: '\\frac{1}{2}', expectedSafe: true },
  {
    label: 'nested fraction',
    latex: '\\frac{1}{1 + \\frac{1}{x}}',
    expectedSafe: true,
  },
  // exponents -- MathQuill strips redundant single-char braces
  { label: 'exponent simple', latex: 'e^{x}', expectedSafe: false },
  { label: 'exponent nested', latex: '2^{2^{2}}', expectedSafe: false },
  // chemistry-style subscripts (plain LaTeX subscript, not mhchem \ce)
  { label: 'chem subscript H2O', latex: 'H_{2}O', expectedSafe: false },
  { label: 'chem subscript CO2', latex: 'CO_{2}', expectedSafe: false },
  // mhchem -- MathQuill 0.10.1 has no \ce support, destroys the field
  {
    label: 'mhchem macro',
    latex: '\\ce{H2O + CO2}',
    expectedSafe: false,
  },
  // matrices / systems -- unsupported environments, destroy the field
  {
    label: 'matrix (amsmath)',
    latex: '\\begin{matrix} 1 & 2 \\\\ 3 & 4 \\end{matrix}',
    expectedSafe: false,
  },
  {
    label: 'system of eqns (cases)',
    latex: '\\begin{cases} x + y = 1 \\\\ x - y = 2 \\end{cases}',
    expectedSafe: false,
  },
  // integrals / calculus -- the `\,` spacing macro destroys the field
  {
    label: 'definite integral',
    latex: '\\int_{0}^{1} x^2 \\, dx',
    expectedSafe: false,
  },
  {
    label: 'indefinite integral',
    latex: '\\int \\sin(x) \\, dx',
    expectedSafe: false,
  },
  { label: 'summation', latex: '\\sum_{i=1}^{n} i^2', expectedSafe: false },
  {
    label: 'derivative',
    latex: '\\frac{d}{dx}\\left(x^2\\right)',
    expectedSafe: true,
  },
  // trig / functions
  {
    label: 'trig function',
    latex: '\\sin(\\theta) + \\cos(\\theta)',
    expectedSafe: true,
  },
  { label: 'log function', latex: '\\log_{2}(8) = 3', expectedSafe: false },
  // misc / spacing / text macros
  {
    label: 'text macro',
    latex: '\\text{mean} = \\frac{\\sum x_i}{n}',
    expectedSafe: false,
  },
  {
    label: 'greek + inequality',
    latex: '\\alpha \\leq \\beta \\leq \\gamma',
    expectedSafe: false,
  },
];

describe('roundTripCheck (real MathQuill 0.10.1 + jQuery 1.11.0 via jsdom)', () => {
  it('loads MathQuill onto the jsdom window', () => {
    expect(window.MathQuill).toBeTruthy();
  });

  it.each(samples)(
    '$label -> expected safe=$expectedSafe',
    ({ latex, expectedSafe }) => {
      const result = roundTripCheck(latex);
      expect(result.safe).toBe(expectedSafe);
    }
  );

  it('matches the harness baseline split: 7 safe / 13 lossy of 20 samples', () => {
    const safeCount = samples.filter(
      (s) => roundTripCheck(s.latex).safe
    ).length;
    expect(safeCount).toBe(7);
    expect(samples.length - safeCount).toBe(13);
  });

  it('never throws, even for destructive/unsupported LaTeX', () => {
    for (const { latex } of samples) {
      expect(() => roundTripCheck(latex)).not.toThrow();
    }
  });

  it('returns safe:false without throwing when window.MathQuill is unavailable', () => {
    const win = window as unknown as { MathQuill?: unknown };
    const original = win.MathQuill;
    delete win.MathQuill;
    try {
      expect(roundTripCheck('x^2')).toEqual({ safe: false, back: '' });
    } finally {
      win.MathQuill = original;
    }
  });
});
