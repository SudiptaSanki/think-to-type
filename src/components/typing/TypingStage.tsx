import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CaretStyle } from "@/lib/typing/client-metrics";

interface WordSlice {
  word: string;
  start: number;
  end: number; // exclusive end of word (before trailing space)
  hasSpace: boolean;
}

function splitIntoWordSlices(text: string): WordSlice[] {
  const slices: WordSlice[] = [];
  let i = 0;
  while (i < text.length) {
    const nextSpace = text.indexOf(" ", i);
    if (nextSpace === -1) {
      slices.push({ word: text.slice(i), start: i, end: text.length, hasSpace: false });
      break;
    }
    slices.push({ word: text.slice(i, nextSpace), start: i, end: nextSpace, hasSpace: true });
    i = nextSpace + 1;
  }
  return slices;
}

interface WordTokenProps {
  slice: WordSlice;
  typedSlice: string;
  hasPastWord: boolean;
}

const WordToken = memo(function WordToken({
  slice,
  typedSlice,
  hasPastWord,
}: WordTokenProps) {
  let hasError = false;
  for (let i = 0; i < Math.min(typedSlice.length, slice.word.length); i += 1) {
    if (typedSlice[i] !== slice.word[i]) {
      hasError = true;
      break;
    }
  }
  const spaceError =
    slice.hasSpace && typedSlice.length > slice.word.length && typedSlice[slice.word.length] !== " ";
  const showWordUnderline = hasPastWord && (hasError || spaceError);

  return (
    <span
      data-word-start={slice.start}
      className="inline-block whitespace-pre align-baseline mr-0"
    >
      <span
        className={
          showWordUnderline
            ? "underline decoration-[var(--typing-error)]/80 decoration-2 underline-offset-4"
            : undefined
        }
      >
        {slice.word.split("").map((char, idx) => {
          // Untyped letters stay dull even under the cursor; only typed letters change color.
          let colorClass = "text-[var(--typing-untyped)]";
          if (idx < typedSlice.length) {
            colorClass =
              typedSlice[idx] === char
                ? "text-[var(--typing-correct)]"
                : "text-[var(--typing-error)] bg-[var(--typing-error-bg)] rounded-xs";
          }
          return (
            <span
              key={idx}
              data-char-index={slice.start + idx}
              className={colorClass}
            >
              {char}
            </span>
          );
        })}
      </span>
      {slice.hasSpace && (
        <span
          data-char-index={slice.end}
          className={
            spaceError
              ? "inline-block w-[0.55em] leading-[44px] sm:leading-[48px] align-baseline bg-[var(--typing-error-bg)] rounded-xs"
              : "inline-block w-[0.55em] leading-[44px] sm:leading-[48px] align-baseline"
          }
        >
          {"\u00A0"}
        </span>
      )}
    </span>
  );
});

export interface TypingStageProps {
  text: string;
  typed: string;
  caretStyle: CaretStyle;
  smoothCaret: boolean;
  isActive: boolean;
  isFocused?: boolean;
  onFocusChange?: (focused: boolean) => void;
  blurDisabled?: boolean;
  disabled?: boolean;
  onCharacter: (char: string) => void;
  onBackspace: () => void;
  onRestart: () => void;
  onOpenPalette: () => void;
  onCapsLockChange: (on: boolean) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

export function TypingStage({
  text,
  typed,
  caretStyle,
  smoothCaret,
  isActive: _isActive,
  isFocused = true,
  onFocusChange,
  blurDisabled = false,
  disabled = false,
  onCharacter,
  onBackspace,
  onRestart,
  onOpenPalette,
  onCapsLockChange,
  textareaRef,
}: TypingStageProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);
  const charElsRef = useRef<Map<number, HTMLElement>>(new Map());
  const metricsRef = useRef({ lineHeightPx: 44, caretBarHeight: 27, charWidth: 13 });
  const prevTextEmptyRef = useRef(true);
  const tabPressedRef = useRef(false);
  const tabTimestampRef = useRef(0);
  const lastCapsLockRef = useRef<boolean | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const isIdleRef = useRef(true);
  const [isIdle, setIsIdle] = useState(true);

  const slices = useMemo(() => splitIntoWordSlices(text), [text]);
  const cursorIndex = typed.length;
  const showBlurOverlay = !isFocused && !blurDisabled;

  const latestTextLengthRef = useRef(text.length);
  latestTextLengthRef.current = text.length;

  const measureMetrics = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const computedLineHeight = parseFloat(getComputedStyle(viewport).lineHeight);
    const fallbackLineHeight =
      typeof window !== "undefined" && window.innerWidth >= 640 ? 48 : 44;
    const lineHeightPx =
      Number.isFinite(computedLineHeight) && computedLineHeight > 0
        ? computedLineHeight
        : fallbackLineHeight;
    const caretBarHeight = Math.round(lineHeightPx * 0.62);

    const firstCharEl = charElsRef.current.get(0);
    const measuredWidth = firstCharEl
      ? firstCharEl.getBoundingClientRect().width || firstCharEl.offsetWidth
      : 0;
    const charWidth = measuredWidth > 0 ? measuredWidth : metricsRef.current.charWidth;

    metricsRef.current = { lineHeightPx, caretBarHeight, charWidth };
  }, []);

  const positionCaret = useCallback(() => {
    const content = contentRef.current;
    const viewport = viewportRef.current;
    const caret = caretRef.current;
    if (!content || !viewport) return;

    if (viewport.scrollTop !== 0) {
      viewport.scrollTop = 0;
    }

    const textLength = latestTextLengthRef.current;
    if (textLength === 0) {
      content.style.transform = "translate3d(0, 0, 0)";
      if (caret) {
        caret.style.opacity = "0";
      }
      return;
    }

    const targetEl = cursorIndex < textLength ? charElsRef.current.get(cursorIndex) : undefined;
    const lastEl = cursorIndex >= textLength ? charElsRef.current.get(textLength - 1) : undefined;
    const anchorEl = targetEl ?? lastEl;
    if (!anchorEl) return;

    const wordEl = anchorEl.closest<HTMLElement>("[data-word-start]");
    const wordOffsetTop = wordEl ? wordEl.offsetTop : anchorEl.offsetTop;
    const { lineHeightPx, caretBarHeight, charWidth } = metricsRef.current;
    const currentLine = Math.max(0, Math.floor((wordOffsetTop + 2) / lineHeightPx));
    const lineTop = currentLine * lineHeightPx;
    const scrollLine = Math.max(0, currentLine - 1);

    content.style.transform = `translate3d(0, -${scrollLine * lineHeightPx}px, 0)`;

    if (!caret) return;

    caret.style.opacity = caretStyle === "off" ? "0" : "";
    if (caretStyle === "off") return;

    const left = targetEl ? targetEl.offsetLeft : anchorEl.offsetLeft + anchorEl.offsetWidth;
    const targetWidth = targetEl ? targetEl.offsetWidth || charWidth : charWidth;

    if (caretStyle === "underline") {
      caret.style.width = `${Math.max(10, targetWidth)}px`;
      caret.style.height = "3px";
      caret.style.transform = `translate3d(${left}px, ${
        lineTop + Math.round((lineHeightPx + caretBarHeight) / 2) - 2
      }px, 0)`;
    } else if (caretStyle === "block") {
      caret.style.width = `${Math.max(10, targetWidth)}px`;
      caret.style.height = `${caretBarHeight}px`;
      caret.style.transform = `translate3d(${left}px, ${
        lineTop + Math.round((lineHeightPx - caretBarHeight) / 2)
      }px, 0)`;
    } else {
      caret.style.width = "2.5px";
      caret.style.height = `${caretBarHeight}px`;
      caret.style.transform = `translate3d(${Math.max(0, left - 1)}px, ${
        lineTop + Math.round((lineHeightPx - caretBarHeight) / 2)
      }px, 0)`;
    }
  }, [cursorIndex, caretStyle]);

  const actionsRef = useRef({ measureMetrics, positionCaret });
  actionsRef.current = { measureMetrics, positionCaret };

  // Rebuild O(1) character lookup map on text init/restart/40-word append.
  useLayoutEffect(() => {
    const content = contentRef.current;
    const nextMap = new Map<number, HTMLElement>();
    if (content) {
      const nodes = content.querySelectorAll<HTMLElement>("[data-char-index]");
      for (const node of nodes) {
        const rawIndex = node.getAttribute("data-char-index");
        if (rawIndex !== null) {
          const parsed = Number(rawIndex);
          if (Number.isInteger(parsed)) {
            nextMap.set(parsed, node);
          }
        }
      }
    }
    charElsRef.current = nextMap;

    const wasEmpty = prevTextEmptyRef.current;
    const isNonEmpty = text.length > 0;
    prevTextEmptyRef.current = !isNonEmpty;
    if (wasEmpty && isNonEmpty) {
      measureMetrics();
    }
  }, [text, measureMetrics]);

  // Synchronize caret position and stationary 2-line scroll window on cursor/style/text changes.
  useLayoutEffect(() => {
    positionCaret();
  }, [cursorIndex, caretStyle, text, positionCaret]);

  // Observe viewport resizes and font readiness once on mount (zero per-keystroke churn).
  useEffect(() => {
    const viewport = viewportRef.current;
    let cancelled = false;
    let observer: ResizeObserver | null = null;

    if (viewport && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        actionsRef.current.measureMetrics();
        actionsRef.current.positionCaret();
      });
      observer.observe(viewport);
    }

    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (cancelled) return;
        actionsRef.current.measureMetrics();
        actionsRef.current.positionCaret();
      });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, []);

  // Track idle state for caret blinking when focused and idle (>500ms or empty input).
  useEffect(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }

    if (!isFocused || typed.length === 0) {
      if (!isIdleRef.current) {
        isIdleRef.current = true;
        setIsIdle(true);
      }
      return;
    }

    if (isIdleRef.current) {
      isIdleRef.current = false;
      setIsIdle(false);
    }
    idleTimerRef.current = window.setTimeout(() => {
      isIdleRef.current = true;
      setIsIdle(true);
      idleTimerRef.current = null;
    }, 500);

    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [typed, isFocused]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const nextCaps = e.getModifierState("CapsLock");
    if (nextCaps !== lastCapsLockRef.current) {
      lastCapsLockRef.current = nextCaps;
      onCapsLockChange(nextCaps);
    }

    if (e.key === "Tab") {
      e.preventDefault();
      tabPressedRef.current = true;
      tabTimestampRef.current = Date.now();
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const isSequentialTab =
        tabTimestampRef.current > 0 && Date.now() - tabTimestampRef.current <= 600;
      if (tabPressedRef.current || isSequentialTab) {
        tabPressedRef.current = false;
        tabTimestampRef.current = 0;
        onRestart();
      }
      return;
    }

    tabPressedRef.current = false;
    tabTimestampRef.current = 0;

    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onOpenPalette();
      return;
    }

    if (
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight"
    ) {
      e.preventDefault();
      return;
    }

    if (e.ctrlKey || e.altKey || e.metaKey || disabled) return;

    if (e.key === "Backspace") {
      e.preventDefault();
      onBackspace();
      return;
    }

    // Let mobile virtual keyboards / IME compositions emit input events normally.
    if (e.key === "Unidentified" || e.key === "Process") {
      return;
    }

    if (e.key === " ") {
      e.preventDefault();
      onCharacter(" ");
      return;
    }

    if (e.key.length === 1) {
      e.preventDefault();
      onCharacter(e.key);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      tabPressedRef.current = false;
    }
  };

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    target.scrollTop = 0;
    const value = target.value;
    if (!value) {
      return;
    }
    target.value = "";
    target.scrollTop = 0;
    if (disabled) return;
    const sanitized = value.replace(/[\r\n]/g, "");
    for (const ch of sanitized) {
      onCharacter(ch);
    }
  };

  return (
    <div
      data-testid="typing-stage"
      onClick={() => textareaRef.current?.focus()}
      className="relative w-full py-2 cursor-text"
    >
      <textarea
        ref={textareaRef}
        aria-label="Typing practice input"
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        inputMode="text"
        enterKeyHint="done"
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onInput={handleInput}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => {
          tabPressedRef.current = false;
          onFocusChange?.(false);
        }}
        className="absolute inset-0 w-full h-full opacity-0 overflow-hidden resize-none border-0 outline-none bg-transparent cursor-text z-20"
      />

      <div
        ref={viewportRef}
        data-testid="typing-viewport"
        className={`relative z-10 overflow-hidden h-[132px] sm:h-[144px] font-mono text-[22px] sm:text-[26px] leading-[44px] sm:leading-[48px] select-none pointer-events-none transition-[filter,opacity] duration-150 ${
          showBlurOverlay ? "blur-[4px] opacity-55" : "opacity-100"
        }`}
      >
        <div
          ref={contentRef}
          data-testid="typing-content"
          className="relative transition-transform duration-150 ease-out motion-reduce:transition-none"
        >
          <span
            ref={caretRef}
            data-testid="typing-caret"
            aria-hidden="true"
            className={`absolute left-0 top-0 pointer-events-none rounded-xs ${
              caretStyle === "block"
                ? "bg-[var(--typing-caret)]/25 border border-[var(--typing-caret)]"
                : "bg-[var(--typing-caret)]"
            } ${isFocused && isIdle && caretStyle !== "off" ? "ttt-caret-idle" : ""} ${
              smoothCaret ? "transition-[transform] duration-75 ease-out motion-reduce:transition-none" : ""
            }`}
          />
          {slices.map((slice) => {
            const sliceEndWithSpace = slice.end + (slice.hasSpace ? 1 : 0);
            const typedStart = slice.start;
            const typedSlice =
              cursorIndex <= typedStart
                ? ""
                : typed.slice(typedStart, Math.min(cursorIndex, sliceEndWithSpace));
            const hasPastWord = cursorIndex >= sliceEndWithSpace;
            return (
              <WordToken
                key={slice.start}
                slice={slice}
                typedSlice={typedSlice}
                hasPastWord={hasPastWord}
              />
            );
          })}
        </div>
      </div>

      {showBlurOverlay && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            textareaRef.current?.focus();
          }}
          className="absolute inset-0 z-30 flex items-center justify-center pointer-events-auto"
        >
          <button
            type="button"
            data-testid="practice-focus-overlay"
            onClick={(e) => {
              e.stopPropagation();
              textareaRef.current?.focus();
            }}
            className="text-sm font-mono font-medium text-[var(--page-ink)] bg-[var(--page-bg)]/85 px-4 py-2 rounded-lg border border-[var(--page-border)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6B2B]"
          >
            Click here or press any key to focus
          </button>
        </div>
      )}
    </div>
  );
}
