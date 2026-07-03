import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMathContext } from '../MathProvider/MathContext';
import {
  defaultLeftSection,
  defaultMiddleSection,
  defaultRightSection,
  abcKeyboardRows,
  functionCategories,
  getUppercaseAbcKeyboard,
} from './keyboardData';
import type { ButtonConfig, FunctionCategory } from '../../types';
import './MathKeyboard.css';

/**
 * Props for the MathKeyboard component
 */
export interface MathKeyboardProps {
  /** Whether the keyboard is initially visible */
  defaultVisible?: boolean;
  /** Callback fired when keyboard visibility changes */
  onVisibilityChange?: (visible: boolean) => void;
  /** Additional CSS class name */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
}

/**
 * Keyboard modes
 */
type KeyboardMode = 'default' | 'abc';

/**
 * MathKeyboard - A Desmos-style on-screen keyboard for math input
 *
 * @component
 * @example
 * ```tsx
 * <MathKeyboard defaultVisible={true} />
 * ```
 */
export const MathKeyboard: React.FC<MathKeyboardProps> = ({
  defaultVisible = false,
  onVisibilityChange,
  className = '',
  style,
}) => {
  const [isVisible, setIsVisible] = useState(defaultVisible);
  const [keyboardMode, setKeyboardMode] = useState<KeyboardMode>('default');
  const [isShiftActive, setIsShiftActive] = useState(false);
  const [isFunctionsOpen, setIsFunctionsOpen] = useState(false);

  const keyboardRef = useRef<HTMLDivElement>(null);

  const mathContext = useMathContext();

  /** Send LaTeX (or a command token) to the active input. */
  const insert = useCallback(
    (latex: string) => {
      mathContext?.insertAtCursor(latex);
    },
    [mathContext]
  );

  /**
   * Toggle keyboard visibility
   */
  const toggleKeyboard = useCallback(() => {
    setIsVisible((prev) => {
      const newValue = !prev;
      onVisibilityChange?.(newValue);
      if (!newValue) {
        setIsFunctionsOpen(false);
      }
      return newValue;
    });
  }, [onVisibilityChange]);

  /**
   * Handle button click
   */
  const handleButtonClick = useCallback(
    (button: ButtonConfig) => {
      // Dual-character buttons insert their primary or secondary character
      // depending on shift state.
      if (button.dualChar) {
        const { primaryLatex, secondaryLatex } = button.dualChar;
        insert(isShiftActive ? secondaryLatex : primaryLatex);
        return;
      }

      // Special action buttons
      switch (button.latex) {
        case 'ABC_MODE':
          setKeyboardMode('abc');
          setIsFunctionsOpen(false);
          return;
        case '123_MODE':
          setKeyboardMode('default');
          setIsShiftActive(false);
          return;
        case 'SHIFT':
          setIsShiftActive((prev) => !prev);
          return;
        case 'SUBSCRIPT':
          insert('SUBSCRIPT_BLOCK');
          return;
        case 'SUPERSCRIPT':
          insert('SUPERSCRIPT_BLOCK');
          return;
        case 'FUNCTIONS':
          setIsFunctionsOpen((prev) => !prev);
          return;
        case 'SPEAK':
          // Decorative only, mirroring the Desmos layout
          return;
        case 'ARROW_LEFT':
        case 'ARROW_RIGHT':
        case 'BACKSPACE':
        case 'ENTER':
          insert(button.latex);
          return;
        default:
          break;
      }

      insert(button.latex);

      // Like a physical keyboard, shift turns off after typing one letter.
      if (button.type === 'letter' && isShiftActive) {
        setIsShiftActive(false);
      }
    },
    [insert, isShiftActive]
  );

  /**
   * Handle function button click.
   * Inserting a function closes only the functions panel, not the keyboard.
   */
  const handleFunctionClick = useCallback(
    (latex: string) => {
      insert(latex);
      setIsFunctionsOpen(false);
    },
    [insert]
  );

  /**
   * Close the keyboard when clicking/tapping outside it (but not on an input).
   */
  useEffect(() => {
    if (!isVisible) return;

    const handlePointerDownOutside = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (keyboardRef.current?.contains(target)) return;
      if (target.closest('.mathex-input')) return;

      setIsVisible(false);
      setIsFunctionsOpen(false);
      onVisibilityChange?.(false);
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [isVisible, onVisibilityChange]);

  /**
   * Prevent keyboard buttons from stealing focus from the active MathInput.
   * Cancelling pointerdown stops the focus change (and the compatibility
   * mousedown) on both mouse and touch, while click still fires.
   */
  const preventFocusLoss = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
  }, []);

  /**
   * Render a single button
   */
  const renderButton = (button: ButtonConfig, index: number) => {
    const buttonClasses = [
      'mathex-kb-keypad-btn-container',
      button.size === 'wide' && 'mathex-kb-wide',
      button.size === 'extra-wide' && 'mathex-kb-extra-wide',
    ]
      .filter(Boolean)
      .join(' ');

    const innerClasses = [
      'mathex-kb-keypad-btn',
      button.style === 'blue' && 'mathex-kb-btn-blue',
      button.style === 'gray-light' && 'mathex-kb-btn-light-gray',
      button.style === 'white' && 'mathex-kb-btn-white',
      button.latex === 'SHIFT' && isShiftActive && 'mathex-kb-active',
    ]
      .filter(Boolean)
      .join(' ');

    const sharedProps = {
      className: innerClasses,
      onClick: () => handleButtonClick(button),
      onPointerDown: preventFocusLoss,
      type: 'button' as const,
      title: button.description,
      'aria-pressed': button.latex === 'SHIFT' ? isShiftActive : undefined,
      'aria-expanded':
        button.latex === 'FUNCTIONS' ? isFunctionsOpen : undefined,
    };

    // Dual-character buttons show both characters; the inactive one is dimmed.
    if (button.dualChar) {
      const { primary, secondary } = button.dualChar;
      return (
        <div key={index} className={buttonClasses}>
          <button {...sharedProps}>
            <span className="mathex-kb-keypad-btn-content mathex-kb-dual-char">
              <span
                className={`mathex-kb-dual-primary ${isShiftActive ? 'mathex-kb-blurred' : 'mathex-kb-clear'}`}
              >
                {primary}
              </span>
              <span
                className={`mathex-kb-dual-secondary ${isShiftActive ? 'mathex-kb-clear' : 'mathex-kb-blurred'}`}
              >
                {secondary}
              </span>
            </span>
          </button>
        </div>
      );
    }

    return (
      <div key={index} className={buttonClasses}>
        <button {...sharedProps}>
          <span className="mathex-kb-keypad-btn-content">{button.display}</span>
        </button>
      </div>
    );
  };

  /**
   * Render default keyboard (numbers + variables)
   */
  const renderDefaultKeyboard = () => (
    <div className="mathex-kb-basic-keypad mathex-kb-default-mode">
      <div className="mathex-kb-audio-keypad-container">
        <div className="mathex-kb-audio-keypad-column mathex-kb-left-section">
          {defaultLeftSection.map((row, rowIndex) => (
            <div key={rowIndex} className="mathex-kb-keypad-row">
              {row.map((button, btnIndex) => renderButton(button, btnIndex))}
            </div>
          ))}
        </div>

        <div className="mathex-kb-audio-keypad-column mathex-kb-middle-section">
          {defaultMiddleSection.map((row, rowIndex) => (
            <div key={rowIndex} className="mathex-kb-keypad-row">
              {row.map((button, btnIndex) => renderButton(button, btnIndex))}
            </div>
          ))}
        </div>

        <div className="mathex-kb-audio-keypad-column mathex-kb-right-section">
          {defaultRightSection.map((row, rowIndex) => (
            <div key={rowIndex} className="mathex-kb-keypad-row">
              {row.map((button, btnIndex) => renderButton(button, btnIndex))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  /**
   * Render ABC keyboard
   */
  const renderAbcKeyboard = () => {
    const rows = isShiftActive ? getUppercaseAbcKeyboard() : abcKeyboardRows;

    return (
      <div className="mathex-kb-basic-keypad mathex-kb-abc-mode">
        {rows.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className={`mathex-kb-keypad-row mathex-kb-abc-row-${rowIndex}`}
          >
            {row.map((button, btnIndex) => renderButton(button, btnIndex))}
          </div>
        ))}
      </div>
    );
  };

  /**
   * Render functions panel
   */
  const renderFunctionsPanel = () => (
    <div
      className={`mathex-kb-functions-popover ${isFunctionsOpen ? 'mathex-kb-visible' : ''}`}
    >
      <div className="mathex-kb-popover-interior">
        {functionCategories.map((category: FunctionCategory) => (
          <div key={category.id} className="mathex-kb-keypad-keys-section">
            <div className="mathex-kb-section-heading">{category.name}</div>
            <div className="mathex-kb-keypad-keys-buttons">
              {category.functions.map((func, index) => (
                <div
                  key={index}
                  className="mathex-kb-keypad-btn-container mathex-kb-function-btn"
                >
                  <button
                    className="mathex-kb-keypad-btn mathex-kb-btn-white"
                    onClick={() => handleFunctionClick(func.latex)}
                    onPointerDown={preventFocusLoss}
                    title={func.description}
                    type="button"
                  >
                    <span className="mathex-kb-keypad-btn-content">
                      {func.display}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  /**
   * Render toggle button (when keyboard is hidden)
   */
  const renderToggleButton = () => (
    <div className="mathex-kb-show-keypad-container">
      <button
        className="mathex-kb-show-keypad mathex-kb-btn-light-gray"
        onClick={toggleKeyboard}
        type="button"
        aria-label="Show keyboard"
      >
        <span className="mathex-kb-icon-keyboard">⌨</span>
        <span className="mathex-kb-icon-caret mathex-kb-icon-caret-up">▲</span>
      </button>
    </div>
  );

  /**
   * Render minimize button (when keyboard is visible)
   */
  const renderMinimizeButton = () => (
    <div className="mathex-kb-minimize-keypad-container">
      <button
        className="mathex-kb-minimize-keypad mathex-kb-btn-light-gray"
        onClick={toggleKeyboard}
        onPointerDown={preventFocusLoss}
        type="button"
        aria-label="Hide keyboard"
      >
        <span className="mathex-kb-icon-keyboard">⌨</span>
        <span className="mathex-kb-icon-caret mathex-kb-icon-caret-down">▼</span>
      </button>
    </div>
  );

  return (
    <div
      ref={keyboardRef}
      className={`mathex-kb-keypad ${isVisible ? 'mathex-kb-visible' : 'mathex-kb-hidden'} ${className}`}
      style={style}
    >
      {!isVisible && renderToggleButton()}

      {isVisible && (
        <div className="mathex-kb-keys-container">
          {renderMinimizeButton()}

          <div className="mathex-kb-keys-background">
            <div className="mathex-kb-keys">
              {keyboardMode === 'default'
                ? renderDefaultKeyboard()
                : renderAbcKeyboard()}
            </div>
          </div>

          {renderFunctionsPanel()}
        </div>
      )}
    </div>
  );
};

MathKeyboard.displayName = 'MathKeyboard';
