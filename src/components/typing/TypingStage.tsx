import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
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
  const spaceError = slice.hasSpace && typedSlice.length > slice.word.length && typedSlice[slice.word.length] !== " ";
  const showWordUnderline = hasPastWord && (hasError || spaceError);

  return (
    <span
      data-word-start={slice.start}
      className={`inline-block whitespace-pre align-baseline mr-[0.45em] ${
        showWordUnderline ? "underline decoration-[#F87171]/80 decoration-2 underline-offset-4" : ""
      }`}
    >
      {slice.word.split("").map((char, idx) => {
        // Untyped letters stay dull even under the cursor; only typed letters brighten or turn red.
        let colorClass = "text-[#9196A1]/50";
        if (idx < typedSlice.length) {
          colorClass = typedSlice[idx] === char
            ? "text-[#F6EDD6]"
            : "text-[#F87171] bg-[#F87171]/20 rounded-xs";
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
      {slice.hasSpace && (
        <span
          data-char-index={slice.end}
          className={
            spaceError
              ? "inline-block w-[0.22em] bg-[#F87171]/35 rounded-xs"
              : "inline-block w-[0.12em]"
          }
        >
          {"\u200B"}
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
  isActive,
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
  const tabPressedRef = useRef(false);

  const slices = useMemo(() => splitIntoWordSlices(text), [text]);
  const cursorIndex = typed.length;

  // Keep the active line positioned cleanly inside the 3-line viewport and glide caret via CSSOM.
  const positionCaret = () => {
    const content = contentRef.current;
    const viewport = viewportRef.current;
    const caret = caretRef.current;
    if (!content || !viewport) return;

    const targetEl = content.querySelector<HTMLElement>(`[data-char-index="${cursorIndex}"]`);
    if (!targetEl) return;

    const top = targetEl.offsetTop;
    const left = targetEl.offsetLeft;
    const height = targetEl.offsetHeight || 28;
    const width = targetEl.offsetWidth || 12;

    const lineHeight = Math.max(height, 40);
    const desiredScroll = Math.max(0, top - lineHeight);
    if (Math.abs(viewport.scrollTop - desiredScroll) > 6) {
      viewport.scrollTop = desiredScroll;
    }

    if (caret) {
      if (caretStyle === "off") {
        caret.style.opacity = "0";
      } else {
        caret.style.opacity = isActive || document.activeElement === textareaRef.current ? "1" : "0.75";
        if (caretStyle === "underline") {
          caret.style.width = `${Math.max(10, width)}px`;
          caret.style.height = "3px";
          caret.style.transform = `translate3d(${left}px, ${top + height - 2}px, 0)`;
        } else if (caretStyle === "block") {
          caret.style.width = `${Math.max(10, width)}px`;
          caret.style.height = `${height}px`;
          caret.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        } else {
          caret.style.width = "2.5px";
          caret.style.height = `${Math.max(22, height - 4)}px`;
          caret.style.transform = `translate3d(${Math.max(0, left - 1)}px, ${top + 2}px, 0)`;
        }
      }
    }
  };

  useLayoutEffect(() => {
    positionCaret();
  });

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => positionCaret());
    observer.observe(viewport);
    return () => observer.disconnect();
  });

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    onCapsLockChange(e.getModifierState("CapsLock"));

    if (e.key === "Tab") {
      e.preventDefault();
      tabPressedRef.current = true;
      return;
    }

    if (e.key === "Enter" && tabPressedRef.current) {
      e.preventDefault();
      tabPressedRef.current = false;
      onRestart();
      return;
    }

    tabPressedRef.current = false;

    if (e.key === "Escape") {
      e.preventDefault();
      onOpenPalette();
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

    if (e.key.length === 1) {
      e.preventDefault();
      onCharacter(e.key);
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") tabPressedRef.current = false;
  };

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const value = target.value;
    if (!value) {
      return;
    }
    target.value = "";
    if (disabled) return;
    for (const ch of value) {
      if (ch === "\n" || ch === "\r") continue;
      onCharacter(ch);
    }
  };

  return (
    <div
      onClick={() => textareaRef.current?.focus()}
      className="relative rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] px-6 py-8 sm:px-10 sm:py-10 shadow-[0_26px_55px_-22px_rgba(0,0,0,0.65)] cursor-text focus-within:ring-2 focus-within:ring-[#FF6B2B] transition-all"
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
        onBlur={() => {
          tabPressedRef.current = false;
        }}
        className="absolute inset-0 w-full h-full opacity-0 resize-none border-0 outline-none bg-transparent cursor-text z-20"
      />

      <div
        ref={viewportRef}
        className="relative z-10 overflow-hidden h-[132px] sm:h-[144px] font-mono text-[22px] sm:text-[26px] leading-[44px] sm:leading-[48px] select-none pointer-events-none"
      >
        <div ref={contentRef} className="relative">
          <span
            ref={caretRef}
            aria-hidden="true"
            className={`absolute left-0 top-0 pointer-events-none rounded-xs ${
              caretStyle === "block" ? "bg-[#FF6B2B]/30 border border-[#FF6B2B]" : "bg-[#FF6B2B]"
            } ${smoothCaret ? "transition-transform duration-100 ease-out" : ""}`}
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
    </div>
  );
}
