/**
 * Minimal type definitions for the MathQuill v0.10.x API.
 *
 * MathQuill has no official types and is loaded globally via a script tag
 * (see the "Prerequisites" section of the README), so we type the global
 * `window.MathQuill` object here.
 */

export interface MathFieldConfig {
  spaceBehavesLikeTab?: boolean;
  leftRightIntoCmdGoes?: 'up' | 'down';
  restrictMismatchedBrackets?: boolean;
  sumStartsWithNEquals?: boolean;
  supSubsRequireOperand?: boolean;
  charsThatBreakOutOfSupSub?: string;
  autoSubscriptNumerals?: boolean;
  autoCommands?: string;
  autoOperatorNames?: string;
  substituteTextarea?: () => HTMLTextAreaElement;
  handlers?: {
    edit?: (mathField: MathField) => void;
    upOutOf?: (mathField: MathField) => void;
    downOutOf?: (mathField: MathField) => void;
    enter?: (mathField: MathField) => void;
    moveOutOf?: (direction: number, mathField: MathField) => void;
  };
}

export interface MathField {
  latex(): string;
  latex(latex: string): MathField;
  write(latex: string): MathField;
  cmd(latexCommand: string): MathField;
  select(): MathField;
  clearSelection(): MathField;
  moveToLeftEnd(): MathField;
  moveToRightEnd(): MathField;
  keystroke(keys: string): MathField;
  typedText(text: string): MathField;
  focus(): MathField;
  blur(): MathField;
  revert(): HTMLElement;
  reflow(): MathField;
  el(): HTMLElement;
}

export interface StaticMath {
  latex(): string;
  latex(latex: string): StaticMath;
  revert(): HTMLElement;
  reflow(): StaticMath;
  el(): HTMLElement;
}

export interface MathQuillInterface {
  MathField(element: HTMLElement, config?: MathFieldConfig): MathField;
  StaticMath(element: HTMLElement): StaticMath;
}

export interface MathQuillGlobal {
  getInterface(version: number): MathQuillInterface;
}

declare global {
  interface Window {
    MathQuill?: MathQuillGlobal;
  }
}
