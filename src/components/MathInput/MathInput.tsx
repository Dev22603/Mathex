import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useMathContext } from '../MathProvider/MathContext';
import { insertIntoMathField } from './insertion';
import type { MathField, MathQuillInterface } from '../../types/mathquill';
import './MathInput.css';

/** MathQuill is loaded globally via a script tag (see README "Prerequisites"). */
const getMathQuill = (): MathQuillInterface | null =>
  typeof window !== 'undefined' && window.MathQuill
    ? window.MathQuill.getInterface(2)
    : null;

/** How often to re-check for `window.MathQuill` while it's still missing. */
const MATHQUILL_POLL_INTERVAL_MS = 50;
/** How long to keep polling before giving up and calling onError. */
const MATHQUILL_POLL_TIMEOUT_MS = 5000;

/**
 * Props for the MathInput component
 */
export interface MathInputProps {
  /** Controlled LaTeX value */
  value?: string;
  /** Default LaTeX value (uncontrolled) */
  defaultValue?: string;
  /** Callback fired when the LaTeX changes */
  onChange?: (latex: string) => void;
  /** Unique identifier for this input */
  id?: string;
  /** Placeholder text when input is empty */
  placeholder?: string;
  /** Whether the input is disabled */
  disabled?: boolean;
  /** Additional CSS class name */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
  /** Whether to focus on mount */
  autoFocus?: boolean;
  /** Whether the input is read-only */
  readOnly?: boolean;
  /** Callback fired on errors */
  onError?: (error: Error) => void;
}

/**
 * MathInput - A WYSIWYG math equation editor using MathQuill
 *
 * Provides a Desmos-like editing experience where you edit rendered
 * mathematical notation directly, not raw LaTeX.
 *
 * @component
 * @example
 * ```tsx
 * <MathInput
 *   value={latex}
 *   onChange={(newLatex) => setLatex(newLatex)}
 *   placeholder="Enter equation..."
 * />
 * ```
 */
export const MathInput: React.FC<MathInputProps> = ({
  value: controlledValue,
  defaultValue = '',
  onChange,
  id,
  placeholder = 'Enter equation...',
  disabled = false,
  className = '',
  style,
  autoFocus = false,
  readOnly = false,
  onError,
}) => {
  const isControlled = controlledValue !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const latex = isControlled ? controlledValue : uncontrolledValue;

  const [isFocused, setIsFocused] = useState(false);

  const mathFieldRef = useRef<MathField | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // True while this component itself writes to MathQuill, so the edit
  // handler can tell user edits apart from programmatic value syncs.
  const isSyncingRef = useRef(false);

  const generatedId = useId();
  const inputId = id ?? `mathex-input-${generatedId}`;

  const mathContext = useMathContext();

  // Latest props/context for use inside the mount-only MathQuill setup,
  // so its handlers never read stale values.
  const latestRef = useRef({
    onChange,
    onError,
    mathContext,
    inputId,
    isControlled,
    latex,
  });
  useEffect(() => {
    latestRef.current = {
      onChange,
      onError,
      mathContext,
      inputId,
      isControlled,
      latex,
    };
  });

  /**
   * Handle insertions sent from the MathKeyboard via the provider.
   * Stable identity, registered once with the provider on mount.
   */
  const handleKeyboardInsertion = useCallback((command: string) => {
    if (!mathFieldRef.current) return;
    insertIntoMathField(mathFieldRef.current, command);
  }, []);

  /**
   * Initialize MathQuill on mount.
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mathFieldRef.current) return;

    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let cleanupField: (() => void) | undefined;

    const initMathField = (MQ: MathQuillInterface) => {
      try {
        const mathField = MQ.MathField(container, {
          spaceBehavesLikeTab: true,
          leftRightIntoCmdGoes: 'up',
          restrictMismatchedBrackets: true,
          autoCommands: 'pi theta sqrt sum prod int',
          autoOperatorNames: 'sin cos tan sec csc cot sinh cosh tanh log ln',
          handlers: {
            edit: (field) => {
              if (isSyncingRef.current) return;
              const newLatex = field.latex();
              if (!latestRef.current.isControlled) {
                setUncontrolledValue(newLatex);
              }
              latestRef.current.onChange?.(newLatex);
            },
            enter: () => {
              mathFieldRef.current?.blur();
            },
          },
        });
        mathFieldRef.current = mathField;

        // Set the initial value without firing onChange.
        isSyncingRef.current = true;
        mathField.latex(latestRef.current.latex);
        isSyncingRef.current = false;

        // Track focus so the provider knows which input the keyboard targets.
        const handleFocusIn = () => {
          setIsFocused(true);
          latestRef.current.mathContext?.setActiveInput(
            latestRef.current.inputId
          );
        };
        const handleFocusOut = () => setIsFocused(false);

        container.addEventListener('focusin', handleFocusIn);
        container.addEventListener('focusout', handleFocusOut);

        if (autoFocus) {
          mathField.focus();
        }

        cleanupField = () => {
          container.removeEventListener('focusin', handleFocusIn);
          container.removeEventListener('focusout', handleFocusOut);
          mathField.revert();
          mathFieldRef.current = null;
        };
      } catch (error) {
        if (error instanceof Error) {
          latestRef.current.onError?.(error);
        }
        console.error('Mathex: failed to initialize MathQuill:', error);
      }
    };

    // MathQuill/jQuery are loaded as global script tags (see README
    // "Prerequisites"). Under async/deferred script loading (e.g. Next.js
    // `next/script`), they may not be defined yet on mount, so poll briefly
    // instead of permanently failing on a single check.
    const tryInit = () => {
      const MQ = getMathQuill();
      if (!MQ) return false;
      initMathField(MQ);
      return true;
    };

    if (!tryInit()) {
      const startedAt = Date.now();
      pollTimer = setInterval(() => {
        if (tryInit()) {
          clearInterval(pollTimer);
          return;
        }
        if (Date.now() - startedAt >= MATHQUILL_POLL_TIMEOUT_MS) {
          clearInterval(pollTimer);
          const error = new Error(
            'Mathex: MathQuill is not loaded. Include the MathQuill (and jQuery) script tags in your HTML.'
          );
          latestRef.current.onError?.(error);
          console.error(error.message);
        }
      }, MATHQUILL_POLL_INTERVAL_MS);
    }

    return () => {
      if (pollTimer) clearInterval(pollTimer);
      cleanupField?.();
    };
    // Intentionally mount-only: MathQuill must be created exactly once, and
    // all changing values are read through latestRef.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Sync MathQuill when the controlled value changes externally.
   */
  useEffect(() => {
    const mathField = mathFieldRef.current;
    if (!mathField || !isControlled) return;
    if (mathField.latex() !== controlledValue) {
      isSyncingRef.current = true;
      mathField.latex(controlledValue);
      isSyncingRef.current = false;
    }
  }, [controlledValue, isControlled]);

  /**
   * Register with the provider so the keyboard can route insertions here.
   */
  useEffect(() => {
    const context = latestRef.current.mathContext;
    if (!context) return;
    const registeredId = latestRef.current.inputId;
    context.registerInput(registeredId, handleKeyboardInsertion);
    return () => context.unregisterInput(registeredId);
    // Mount-only by design; provider methods and the id are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Enforce disabled/read-only state. MathQuill 0.10 has no built-in
   * read-only mode for editable fields, so block interaction directly.
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!disabled && !readOnly) return;

    mathFieldRef.current?.blur();
    container.style.pointerEvents = 'none';

    // Block hardware-keyboard edits in case the field gains focus anyway
    // (e.g. via Tab onto MathQuill's hidden textarea).
    const blockEvent = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    container.addEventListener('keydown', blockEvent, true);
    container.addEventListener('paste', blockEvent, true);
    container.addEventListener('cut', blockEvent, true);

    return () => {
      container.style.pointerEvents = '';
      container.removeEventListener('keydown', blockEvent, true);
      container.removeEventListener('paste', blockEvent, true);
      container.removeEventListener('cut', blockEvent, true);
    };
  }, [disabled, readOnly]);

  /**
   * Focus the math field when the surrounding padding is clicked.
   */
  const handleClick = useCallback(() => {
    if (!disabled && !readOnly) {
      mathFieldRef.current?.focus();
    }
  }, [disabled, readOnly]);

  const containerClasses = [
    'mathex-input',
    'mathex-input--mathquill',
    isFocused && 'mathex-input--focused',
    disabled && 'mathex-input--disabled',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={containerClasses}
      style={style}
      onClick={handleClick}
      aria-disabled={disabled || undefined}
      data-id={id}
    >
      <div
        ref={containerRef}
        className="mathex-mathquill-container"
        data-placeholder={!latex ? placeholder : undefined}
      />
    </div>
  );
};

MathInput.displayName = 'MathInput';
