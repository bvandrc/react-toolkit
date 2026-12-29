# @bvandrc/react-toolkit

Generic React hooks and helpers for UI behavior, such as press-and-hold, scrolling into view, the on-screen keyboard, and focus handoff.

```bash
npm install @bvandrc/react-toolkit
```

Requires React 18 or 19, and a browser from 2021 on: Safari 15, Chrome 90, or Firefox 86. ESM only, with types included. Each export's JSDoc, shipped in the `dist/*.d.mts` types, covers its options and edge cases; the tables below are an index.

## Hooks and Helpers

### Viewport and Device

| Export | What it does |
| --- | --- |
| `useIsMobile` | Whether the viewport is narrower than a breakpoint (Tailwind's `md` by default). |
| `isTouchDevice` | Whether the primary input is touch (`pointer: coarse`). |
| `detectDevice` | Whether the page is running on iOS, Android, or desktop. |
| `useVisualViewportPin` | Keeps a fixed, full-screen element, like a sheet, matched to the visual viewport, so it stays on screen while the on-screen keyboard is open or the page is zoomed, and keeps iOS from scrolling the page to a field tapped in it. |
| `useVisualViewportListener` | Calls a handler on each visual viewport `resize` or `scroll` while mounted. |
| `useKeyboardStatus` | Whether the on-screen keyboard is `'open'`, `'closing'`, or `'closed'`. |
<!-- Not really that important / useful compared to how much it takes to explain -->
<!-- | `getBelowBreakpointQuery` | The media query `useIsMobile` matches for a breakpoint, stopping 1px short so it never overlaps a `min-width` style at the same width. | -->

### Layout

| Export | What it does |
| --- | --- |
| `useShrinkToFit` | How many steps down a set of text sizes a line needs to stop wrapping, re-measured as its width changes or fonts load. The text itself must not wrap (`white-space: nowrap`). |
| `useCollapseToFit` | Whether a row should swap to a collapsed form of its content, like a menu in place of buttons, because the full form would overflow it. Re-measured as its width changes or fonts load. The row's width must not depend on its content. |
| `useIsTruncated` | Whether a line of text is cut short, for showing all of it in a tooltip, say, only where that's needed. Re-measured as its width changes or fonts load. The element must hide its overflow on one line, as Tailwind's `truncate` does. |
| `useScaleToFit` | The style that shrinks content taller than its container until it fits, like a page that should never scroll, re-measured as either resizes. The container's height must not depend on its content. |
| `getContentHeight` | An element's height inside its padding and border. |
| `isOverflowing` | Whether an element's content runs wider than its box. |
| `isInView` | Whether all of an element is on screen, clear of its scroll container's scroll padding. |
| `getRoomAround` | How much of the screen is free above and below an element, not counting the on-screen keyboard. |

### Page Lifecycle

| Export | What it does |
| --- | --- |
| `useAppVisibility` | Calls `onVisible` or `onHidden` as the document's visibility changes. |
| `useIsOnline` | Whether the browser reports a network connection, re-rendering as it changes. |
| `onAppLeave` | Calls back when the page is hidden or unloading, including when a phone kills a backgrounded app without `pagehide`. Works outside React. |

### Scrolling

| Export | What it does |
| --- | --- |
| `useScrollIntoView` | `scrollIntoView` within an element's own scroll container: cancelable, held against scroll anchoring, and clear of its scroll padding. |
| `useScrollOnFocus` | Scrolls a focused element into view and keeps it there as it resizes. On touch, restores the scroll the on-screen keyboard leaves behind. |
| `useMakeRoomForPopover` | When a popover mounts too tall to fit above or below its trigger, scrolls the trigger's scroll area so it does. |
| `getTargetScrollTop` | The `scrollTop` that brings an element into view within its scroll container. |
| `findScrollableAncestor` | The nearest ancestor that scrolls, or the document's scrolling element. |
| `shouldScrollInstantly` | Whether a smooth scroll should jump instead: the user prefers reduced motion, or the DOM can't tell, as in jsdom. |
| `getVisibleBounds` | The visible top and bottom of a scroll container, in viewport coordinates, minus its scroll padding and the on-screen keyboard. |
| `onFocusScrollEnd` | Calls back once the scroll that focusing an element brings has finished. Works outside React. |
| `useUrlHashTarget` | Scrolls to the element the URL's `#` names once the app has rendered it, and again when the `#` changes to one with parameters, like `#pricing?plan=pro`. Returns the `#`'s target once the page has landed, past the jump's scroll, so a tooltip opened on it stays open. |
| `parseUrlHash` | The element id a URL's `#` names, and the parameters after its `?`. |

The scrolling hooks jump by default; pass `scrollBehavior: 'smooth'` to animate, except for users who prefer reduced motion.

### Focus

| Export | What it does |
| --- | --- |
| `useFocusHandoff` | Hands focus to a target when the focused element inside a container unmounts, so it doesn't fall to `<body>`. |
| `useFocusReturn` | Returns focus to what had it when a dialog opened. Fits a Radix dialog's `onCloseAutoFocus`. |
| `useTouchKeepsFocus` | Keeps focus in a text field while a menu or popover opened by touch is used, so the on-screen keyboard stays up. Fits Radix's `onOpenAutoFocus`. |
| `useInsideKeepsOpen` | Keeps a popover or menu open when a press or focus lands in an element outside it that belongs with it, like the field it drops from, even when the press removes what it landed on. Fits Radix's `onInteractOutside`. |
| `useKeptPopoverSide` | Places a Radix popover below its anchor, or above where the room below is short and there's more above, and keeps it there while its own size changes, as a list narrowing while it's typed into does. Chooses again as the room changes, like a phone's keyboard opening. |
| `useFocusVisibleOpen` | Open state for something keyboard focus opens, like a tooltip, waiting until the scroll that focus brings has finished. |
| `useTooltipFocusOpen` | `useFocusVisibleOpen` fitted to a Radix tooltip, replacing Radix's own focus open, which a scrolled-to trigger loses. Takes the tooltip's other open state, like `usePressToggle`'s. |
| `blurFocusedTextInput` | Blurs the focused text field, closing the on-screen keyboard. |
| `useDismissKeyboardOnDrag` | Closes the on-screen keyboard once a drag scrolls an element, as native forms do. |
| `focusDialogItself` | Focuses a dialog's own box as it opens, rather than its first control. Fits Radix's `onOpenAutoFocus`. |
| `focusAndScrollTo` | Opens a dialog focused on the element with an id, scrolled to the top of the box, right away or gliding there after a delay. Fits Radix's `onOpenAutoFocus`; the element needs a `tabIndex`, and the content must be the box that scrolls. |
| `leaveTextField` | Moves focus from a focused text field onto the dialog holding it, for an Escape meant to leave the field rather than close the dialog. |
| `navigateGrid` | Moves focus up or down a grid of items with the arrow keys, to the nearest item in the row above or below by where items sit on screen, so it works when column counts change with width or headings split the rows. Fits a Radix radio group or toggle group item's `onKeyDown`. |

### Press and Toggle

| Export | What it does |
| --- | --- |
| `useAfterPress` | Runs a change once any press in progress has finished, so a layout shift doesn't move a control out from under its click, and tells what that press went down on. |
| `usePressHold` | Detects a press held in place, for a long-press action. |
| `exceedsMoveThreshold` | Whether a pointer has moved far enough from where it went down to stop being a press, by distance or per axis. `TAP_MAX_MOVE_PX` is the allowance the package's own gestures use. |
| `useIsFingerDown` | A function telling whether any finger is down on the page right now, for a handler that acts differently mid-drag. |
| `trackFingerDown` | Watches touches on an element or the document, telling whether any finger is down. |
| `trackPress` | Watches presses on an element or the document until each is over -- past its click, or until the finger lifts from a touch that turned into a scroll -- telling what the one under way went down on. Works outside React. |
| `trackScrollingDrag` | Watches touches on an element or the document, telling whether a finger is dragging the page right now -- not momentum after it lifts, or the browser following a long press. |
| `trackTap` | Watches touches on an element or the document, telling whether the one in progress is still a tap, when it turns into a drag, and how long it rested first. |
| `usePressToggle` | Active state a tap, click, Enter, or Space toggles, for something hover or focus can also open, like a tooltip. For a trigger inside a link or control, pass `pointerTypes` (like `['touch']`) so only those presses toggle. |
| `useTooltipPressToggle` | `usePressToggle` and `useTooltipFocusOpen` put together for a Radix tooltip, so tapping, clicking, or pressing Enter or Space on its trigger toggles it, on phones too. Don't cancel the trigger's click: Radix's own handler has to see it. |

### Input

| Export | What it does |
| --- | --- |
| `clickOnActivationKey` | A keydown handler that clicks its element on Enter or Space, so a non-button activates like a button. |
| `isActivationKey` | Whether a key is Enter or Space. |
| `nativeActivationKeys` | The keys the browser already clicks an element on, such as Enter for a link and Space for a checkbox. |
| `isTextEntry` | Whether an element takes typed text. |
| `isLeavingTextEntry` | Whether a `focusout` moves focus off typing, sending an on-screen keyboard away before the viewport reports it gone. |
| `opensKeyboard` | Whether focusing an element brings up an on-screen keyboard: it takes typed text, and isn't a date or time picker. |
| `isKeyboardOpen` | Whether the visible part of the screen is short enough to mean an on-screen keyboard is up. |
| `trackKeyboard` | Watches where focus goes, telling whether the on-screen keyboard is `'open'`, `'closing'`, or `'closed'`. Works outside React. |
| `isNode` | Whether an event's target is a DOM node, including one from another window or iframe, where `instanceof Node` is false. |
| `isComposing` | Whether a keydown belongs to an IME composition, including Safari's misreported case. |
| `isPrimaryPress` | Whether a pointer event is the first finger down or a left click. |
| `clientPointOf` | A mouse or touch event's pointer position in the viewport. |

### State and Timing

| Export | What it does |
| --- | --- |
| `useMaybeControlled` | A value that's controlled when the caller passes one, and internal when they don't. |
| `useStateRef` | `useState`, plus a ref that always holds the latest value. |
| `useTimer` | A timeout started from a handler, replaced by the next `start` and cleared on unmount. |
| `useHasPassed` | Whether a date has passed, re-rendering the moment it does. |
| `useDebouncedPersist` | Persists a value to `localStorage`, debounced, and flushed when the app is hidden or closed. |
| `createLazyLoad` | Makes a hook for something loaded on demand and shared across components, with a `prefetch` to start it early. |

### Tabs

From `@bvandrc/react-toolkit/active-tab`, with [`tab-election`](https://www.npmjs.com/package/tab-election) installed alongside (an optional peer dependency).

| Export | What it does |
| --- | --- |
| `useActiveTab` | Runs an app in one tab at a time, with a `takeOver` to move it to this tab. |

### Gestures

From `@bvandrc/react-toolkit/gestures`, with [`@use-gesture/react`](https://www.npmjs.com/package/@use-gesture/react) installed alongside (an optional peer dependency).

| Export | What it does |
| --- | --- |
| `useZoomPanGestures` | Zooms and pans an element's content along one axis, with the wheel, a pinch, or a drag. Give the element `touch-action: none`. |

### Other Helpers

| Export | What it does |
| --- | --- |
| `shareFiles` | Opens the native share sheet with files, resolving to whether they were shared, cancelled, or need a fallback. |
| `buildMailtoHref` | A `mailto:` link with its subject and body filled in. |
| `createListeners` | Adds typed event listeners to one target that all come off with one `abort()`, for an effect's cleanup or an unsubscribe. |
| `createRequiredContext` | A context and a hook that reads it, throwing outside its provider so there's no `null` check. |
| `createDeviceId` | A per-install id in `localStorage`, which tabs opening at once agree on, with a setter to carry it across a `localStorage.clear()`. |
| `TAILWIND_BREAKPOINTS` | Tailwind's default breakpoints in px. |

## Test Support

`@bvandrc/react-toolkit/test-support` fills in the browser APIs and layout that happy-dom and jsdom lack:

- `mockVisualViewport`, `mockOnScreenKeyboard`, `mockResizeObserver`, `mockMatchMedia`, `mockMobile`, and `mockTouchDevice`: Vitest mocks, which need `vitest` and `@testing-library/react` (optional peer dependencies).
- `mockScrollLayout`: a Vitest mock that lays an element out in its scroll container, for testing code that scrolls to it. Smooth `scrollTo` calls are recorded but never run.
- `mockDocumentFonts`: a Vitest stand-in for `document.fonts`, which `useShrinkToFit`, `useCollapseToFit`, and `useIsTruncated` wait on, with a function that reports a font loaded.
- `buildTouchAt`, `touchAndMove`, `turnWheel`, `pinchTrackpad`, and `dragPointer`: touch, wheel, and pointer gestures to fire at an element. `turnWheel` keeps the `clientX`, `deltaX`, and `ctrlKey` a test DOM's `WheelEvent` drops.
- `installTabApis`: Node's own Web Locks and `BroadcastChannel`, for testing code that coordinates tabs, like `useActiveTab`. Needs Node 24 or later.

## License

MIT
