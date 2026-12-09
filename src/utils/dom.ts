/**
 * @fileoverview DOM helpers that work across windows.
 */

/** Whether `target` is a DOM node, from this window or another, like an iframe's or a popup's. */
export const isNode = (target: EventTarget | null): target is Node =>
  // Not `instanceof Node`, which is false for a node from another window.
  !!target && 'nodeType' in target
