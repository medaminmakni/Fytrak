import { useCallback, useEffect, useRef } from "react";
import { Keyboard, Platform, ScrollView, TextInput } from "react-native";

/**
 * Scrolls the focused text field above the keyboard.
 *
 * WHY THIS EXISTS WHEN `softwareKeyboardLayoutMode: "resize"` IS ALREADY SET
 *
 * Resizing and scrolling are different problems and only the first was solved.
 * On Android the window does shrink when the keyboard opens, so the scroll
 * view genuinely gets smaller — but nothing then moves the focused input into
 * what remains. Fields near the top were fine and fields further down stayed
 * underneath, which is the pattern of "the first exercise works, the second
 * one doesn't".
 *
 * WHY `measureInWindow` AND NOT `measureLayout`
 *
 * `measureLayout` needs a second ref to measure against, and on the New
 * Architecture (this app sets `newArchEnabled=true`) it rejected everything
 * offered to it — a `findNodeHandle` number and the ScrollView's own
 * `getInnerViewRef()` both produced "measureLayout must be called with a ref
 * to a native component". Under Fabric that target must be a host instance,
 * and a ScrollView's inner view does not reliably present as one.
 *
 * `measureInWindow` takes no target at all. It answers in SCREEN coordinates,
 * which is the same space the keyboard reports its own position in, so the two
 * can be compared directly and no relative ref is needed. That also makes this
 * indifferent to how the scroll view is nested.
 *
 * iOS has no equivalent gap: `KeyboardAvoidingView` with `behavior="padding"`
 * insets the container and the field travels with it. Android-only by design.
 *
 * USAGE
 *
 *   const { scrollRef, onScroll } = useScrollToFocusedInput();
 *   <ScrollView ref={scrollRef} onScroll={onScroll} scrollEventThrottle={16}>
 *
 * Nothing changes at the TextInput. The focused field is read from React
 * Native itself, so this works through however many shared components the
 * input happens to live inside.
 */
export function useScrollToFocusedInput(bottomGap = 24) {
  const scrollRef = useRef<ScrollView>(null);
  const scrollOffset = useRef(0);

  const onScroll = useCallback((event: any) => {
    scrollOffset.current = event?.nativeEvent?.contentOffset?.y ?? 0;
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const reveal = (keyboardTop: number) => {
      const scrollView = scrollRef.current;
      const focused = TextInput.State.currentlyFocusedInput?.() as any;
      if (!scrollView || !focused?.measureInWindow) return;

      focused.measureInWindow((_x: number, y: number, _w: number, height: number) => {
        // A collapsed or detached field measures as zero; scrolling on that
        // would fling the list to an arbitrary place.
        if (!height) return;

        const overlap = y + height + bottomGap - keyboardTop;

        // Already clear of the keyboard. Scrolling anyway would yank the page
        // while someone is mid-entry, which reads as a bug of its own.
        if (overlap <= 0) return;

        scrollView.scrollTo({
          y: Math.max(0, scrollOffset.current + overlap),
          animated: true,
        });
      });
    };

    /*
     * `keyboardDidShow` fires before the window resize has settled, so
     * measuring immediately reads the field at its pre-resize position. A
     * short delay lets the new layout land first.
     */
    const showSub = Keyboard.addListener("keyboardDidShow", (event) => {
      const keyboardTop = event?.endCoordinates?.screenY;
      if (typeof keyboardTop !== "number") return;
      setTimeout(() => reveal(keyboardTop), 60);
    });

    return () => showSub.remove();
  }, [bottomGap]);

  return { scrollRef, onScroll };
}
