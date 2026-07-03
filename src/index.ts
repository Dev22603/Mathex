/**
 * Mathex - A Desmos-like math equation editor component library for React
 *
 * @packageDocumentation
 */

// Component exports
export { MathInput } from './components/MathInput/MathInput';
export { roundTripCheck } from './utils/roundTrip';
export type { RoundTripResult } from './utils/roundTrip';
export { MathKeyboard } from './components/MathKeyboard/MathKeyboard';
export { MathProvider } from './components/MathProvider/MathProvider';
export { useMathContext } from './components/MathProvider/MathContext';

// Type exports
export type { MathInputProps } from './components/MathInput/MathInput';
export type { MathKeyboardProps } from './components/MathKeyboard/MathKeyboard';
export type { MathProviderProps } from './components/MathProvider/MathProvider';
export type {
  MathContextValue,
  InputUpdateCallback,
} from './components/MathProvider/MathContext';
export type {
  KeyboardMode,
  ButtonConfig,
  FunctionCategory,
  FunctionConfig,
  ThemeConfig,
} from './types';
