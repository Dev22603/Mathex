import { createContext, useContext } from 'react';
import type { ThemeConfig } from '../../types';

/**
 * Callback a MathInput registers to receive insertions from the keyboard.
 * Receives either a LaTeX string or one of the special command tokens
 * (BACKSPACE, ARROW_LEFT, ARROW_RIGHT, ENTER, SUBSCRIPT_BLOCK,
 * SUPERSCRIPT_BLOCK).
 */
export type InputUpdateCallback = (latex: string) => void;

/**
 * Shared state between MathInput and MathKeyboard components.
 */
export interface MathContextValue {
  /** Id of the input that currently receives keyboard insertions */
  activeInputId: string | null;
  /** Mark an input as the active insertion target (called on focus) */
  setActiveInput: (id: string) => void;
  /** Send LaTeX (or a command token) to the active input */
  insertAtCursor: (latex: string) => void;
  /** Register an input so the keyboard can route insertions to it */
  registerInput: (id: string, updateCallback: InputUpdateCallback) => void;
  /** Remove an input from the registry (called on unmount) */
  unregisterInput: (id: string) => void;
  /** Current theme */
  theme: 'light' | 'dark' | ThemeConfig;
}

export const MathContext = createContext<MathContextValue | undefined>(
  undefined
);

/**
 * Hook to access the math context.
 * Returns `undefined` when used outside of a MathProvider, so components
 * can degrade gracefully without a provider.
 */
export const useMathContext = (): MathContextValue | undefined =>
  useContext(MathContext);
