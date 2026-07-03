/**
 * MathQuill 0.10.x silently mangles LaTeX it does not support (matrices,
 * \rm, \ce, spacing macros, ...): loading such a string and reading it back
 * yields "" or altered LaTeX. Hosts must therefore check an equation BEFORE
 * opening it for visual editing, and fall back to a read-only/rewrite flow.
 *
 * This runs entirely off-screen and never touches the caller's fields.
 */
import type { MathQuillInterface } from '../types/mathquill';

export interface RoundTripResult {
  /** true when MathQuill reproduces the input LaTeX (whitespace-insensitive) */
  safe: boolean;
  /** what MathQuill would turn the input into ('' = destroyed) */
  back: string;
}

const normalize = (s: string) => s.replace(/\s+/g, '');

const getMQ = (): MathQuillInterface | null =>
  typeof window !== 'undefined' && window.MathQuill
    ? window.MathQuill.getInterface(2)
    : null;

/**
 * Load `latex` into an off-screen MathQuill field and read it back.
 * Returns `safe: false` when MathQuill is not loaded, throws never.
 */
export function roundTripCheck(latex: string): RoundTripResult {
  const MQ = getMQ();
  if (!MQ) return { safe: false, back: '' };
  const host = document.createElement('span');
  host.style.position = 'absolute';
  host.style.left = '-9999px';
  document.body.appendChild(host);
  try {
    const field = MQ.MathField(host, {});
    field.latex(latex);
    const back = field.latex();
    return { safe: normalize(back) === normalize(latex), back };
  } catch {
    return { safe: false, back: '' };
  } finally {
    host.remove();
  }
}
