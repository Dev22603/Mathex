/**
 * Translates keyboard insertions into the right MathQuill API calls.
 *
 * MathQuill's `write()` parses a LaTeX string and drops the cursor *after*
 * everything it inserted, while `cmd()` behaves like typing: templates such
 * as `\sqrt` get their empty block created with the cursor inside it, and
 * brackets get a matching "ghost" closing delimiter. Most of the logic here
 * exists to pick the call that leaves the cursor where the user can keep
 * typing.
 */

import type { MathField } from '../../types/mathquill';

/** Command tokens that map to plain MathQuill keystrokes. */
const KEYSTROKE_COMMANDS: Record<string, string> = {
  BACKSPACE: 'Backspace',
  ARROW_LEFT: 'Left',
  ARROW_RIGHT: 'Right',
};

/**
 * LaTeX templates with empty blocks. `write()` would leave the cursor after
 * the inserted template; building them with `cmd()` places the cursor inside
 * the first block so the user can type straight into it.
 */
const CMD_TEMPLATES: Record<string, string> = {
  '^{}': '^',
  '_{}': '_',
  '||': '|',
  '\\sqrt{}': '\\sqrt',
  '\\sqrt[]{}': '\\nthroot',
  '\\frac{}{}': '\\frac',
  '\\int_{}^{}': '\\int',
  '\\sum_{}^{}': '\\sum',
  '\\prod_{}^{}': '\\prod',
  '\\binom{}{}': '\\binom',
};

/**
 * Characters MathQuill treats as smart bracket pairs when typed: `cmd()`
 * inserts the matching ghost delimiter and keeps the cursor inside, whereas
 * `write()` would insert a plain, unpaired symbol.
 */
const BRACKET_CHARS = new Set(['(', ')', '[', ']', '{', '}', '|']);

/**
 * Delimiter pairs MathQuill only knows as individual symbols. Both symbols
 * are written, then the cursor is stepped back between them.
 */
const SYMBOL_PAIRS = new Set(['\\lceil\\rceil', '\\lfloor\\rfloor']);

/**
 * Apply a keyboard insertion (LaTeX string or command token) to a MathQuill
 * field. Used by MathInput for everything the on-screen keyboard sends.
 */
export function insertIntoMathField(
  mathField: MathField,
  command: string
): void {
  const keystroke = KEYSTROKE_COMMANDS[command];
  if (keystroke) {
    mathField.keystroke(keystroke);
    return;
  }

  switch (command) {
    case 'ENTER':
      mathField.blur();
      return;
    case 'SUBSCRIPT_BLOCK':
      mathField.cmd('_');
      break;
    case 'SUPERSCRIPT_BLOCK':
      mathField.cmd('^');
      break;
    default:
      writeLatex(mathField, command);
  }

  // Keep the input focused so subsequent keyboard presses keep working.
  mathField.focus();
}

function writeLatex(mathField: MathField, latex: string): void {
  const trimmed = latex.trim();

  const template = CMD_TEMPLATES[trimmed];
  if (template) {
    mathField.cmd(template);
    return;
  }

  if (BRACKET_CHARS.has(trimmed)) {
    mathField.cmd(trimmed);
    return;
  }

  if (SYMBOL_PAIRS.has(trimmed)) {
    mathField.write(trimmed);
    mathField.keystroke('Left');
    return;
  }

  // Function-style insertions like "\sin(" or "\text{mean}(": write the
  // name, then open the parenthesis via cmd() so it gets a matching ghost
  // ")" with the cursor inside.
  if (trimmed.length > 1 && trimmed.endsWith('(')) {
    mathField.write(trimmed.slice(0, -1));
    mathField.cmd('(');
    return;
  }

  // Insertions like "e^{}": write the base, then create the superscript via
  // cmd() so the cursor lands inside the exponent.
  if (trimmed.length > 3 && trimmed.endsWith('^{}')) {
    mathField.write(trimmed.slice(0, -3));
    mathField.cmd('^');
    return;
  }

  mathField.write(latex);
}
