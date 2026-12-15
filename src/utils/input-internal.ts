/**
 * @fileoverview Input helpers for the package's own code, which more than one
 * module needs; not exported from the package. Callers outside it use
 * `useIsKeyboardOpen` rather than reading focus events themselves.
 */

import { isTextEntry } from './input'

/**
 * Whether a `focusout` sends the on-screen keyboard away: focus leaves a text
 * field for something that takes no typing, or for nothing.
 *
 * Known as focus leaves, well before the visual viewport reports the keyboard
 * gone at the end of its slide.
 */
export const isKeyboardClosing = ({
  target,
  relatedTarget,
}: Pick<FocusEvent, 'target' | 'relatedTarget'>) =>
  target instanceof Element &&
  isTextEntry(target) &&
  !(relatedTarget instanceof Element && isTextEntry(relatedTarget))
