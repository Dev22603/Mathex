import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  MathContext,
  type InputUpdateCallback,
  type MathContextValue,
} from './MathContext';
import type { ThemeConfig } from '../../types';

/**
 * Props for the MathProvider component
 */
export interface MathProviderProps {
  /** Child components */
  children: ReactNode;
  /** Theme configuration (light, dark, or custom) */
  theme?: 'light' | 'dark' | ThemeConfig;
  /** Global configuration options (reserved for future use) */
  config?: {
    /** Default keyboard mode */
    defaultKeyboardMode?: 'basic' | 'calculus' | 'abc';
    /** KaTeX rendering options */
    katexOptions?: Record<string, unknown>;
  };
}

/**
 * Maps a custom ThemeConfig to the CSS variables used by the components.
 * Only variables that are actually configured are emitted, so everything
 * else falls back to the light-theme defaults.
 */
function buildThemeStyle(theme: ThemeConfig): React.CSSProperties {
  const { colors = {}, sizing = {}, spacing = {} } = theme;
  const vars: Record<string, string | undefined> = {
    '--math-primary-color': colors.primary,
    '--mathex-kb-accent-color': colors.primary,
    '--math-background': colors.background,
    '--mathex-kb-custom-background-color': colors.background,
    '--math-text-color': colors.text,
    '--mathex-kb-custom-text-color': colors.text,
    '--math-border-color': colors.border,
    '--math-bg-hover': colors.buttonHover,
    '--math-error-bg': colors.error,
    '--math-font-size': sizing.fontSize,
    '--math-button-width': sizing.buttonWidth,
    '--math-button-height': sizing.buttonHeight,
    '--math-button-gap': spacing.buttonGap,
    '--math-section-gap': spacing.sectionGap,
  };

  const style: Record<string, string> = {};
  for (const [name, value] of Object.entries(vars)) {
    if (value) style[name] = value;
  }
  return style as React.CSSProperties;
}

/**
 * MathProvider - Context provider for Mathex components
 *
 * Manages global state and communication between MathInput and MathKeyboard.
 *
 * @component
 * @example
 * ```tsx
 * <MathProvider theme="light">
 *   <MathInput />
 *   <MathKeyboard />
 * </MathProvider>
 * ```
 */
export const MathProvider: React.FC<MathProviderProps> = ({
  children,
  theme = 'light',
}) => {
  const [activeInputId, setActiveInputId] = useState<string | null>(null);

  // Mirror of activeInputId for use inside stable callbacks, so that
  // insertAtCursor never goes stale and the context value rarely changes.
  const activeInputIdRef = useRef<string | null>(null);

  // Insertion callbacks of every mounted input, keyed by input id.
  const inputCallbacksRef = useRef<Map<string, InputUpdateCallback>>(new Map());

  const registerInput = useCallback(
    (id: string, updateCallback: InputUpdateCallback) => {
      inputCallbacksRef.current.set(id, updateCallback);
    },
    []
  );

  const unregisterInput = useCallback((id: string) => {
    inputCallbacksRef.current.delete(id);
    if (activeInputIdRef.current === id) {
      activeInputIdRef.current = null;
    }
    setActiveInputId((current) => (current === id ? null : current));
  }, []);

  const setActiveInput = useCallback((id: string) => {
    activeInputIdRef.current = id;
    setActiveInputId(id);
  }, []);

  const insertAtCursor = useCallback((latex: string) => {
    const activeId = activeInputIdRef.current;
    if (!activeId) return;
    inputCallbacksRef.current.get(activeId)?.(latex);
  }, []);

  const contextValue = useMemo<MathContextValue>(
    () => ({
      activeInputId,
      setActiveInput,
      insertAtCursor,
      registerInput,
      unregisterInput,
      theme,
    }),
    [
      activeInputId,
      setActiveInput,
      insertAtCursor,
      registerInput,
      unregisterInput,
      theme,
    ]
  );

  const isNamedTheme = typeof theme === 'string';
  const themeStyle = useMemo(
    () => (isNamedTheme ? undefined : buildThemeStyle(theme as ThemeConfig)),
    [isNamedTheme, theme]
  );

  return (
    <MathContext.Provider value={contextValue}>
      <div
        data-theme={isNamedTheme ? (theme as string) : 'custom'}
        className="mathex-provider"
        style={themeStyle}
      >
        {children}
      </div>
    </MathContext.Provider>
  );
};

MathProvider.displayName = 'MathProvider';
