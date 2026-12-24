import { useEffect, useRef } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import type {
  CaretStyle,
  SoundProfile,
  TestMode,
  TypingDifficulty,
  TypingSettings,
} from "@/lib/typing/client-metrics";
import { TYPING_CONTENT_MODES, type TypingContentMode } from "@/content/word-sets";

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  testMode: TestMode;
  onSelectTestMode: (mode: TestMode) => void;
  contentMode: TypingContentMode;
  onSelectContentMode: (mode: TypingContentMode) => void;
  settings: TypingSettings;
  onUpdateSettings: (patch: Partial<TypingSettings>) => void;
  onRestart: () => void;
}

export function CommandPalette({
  open,
  onClose,
  testMode,
  onSelectTestMode,
  contentMode,
  onSelectContentMode,
  settings,
  onUpdateSettings,
  onRestart,
}: CommandPaletteProps) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const chip = (active: boolean) =>
    `px-3 py-1.5 rounded-lg font-mono text-xs transition-colors cursor-pointer ${
      active
        ? "bg-[#FF6B2B] text-[#171510] font-semibold"
        : "bg-[var(--page-bg-muted)]/75 text-[var(--page-ink)] hover:bg-[var(--page-bg-muted)]"
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Practice options"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[var(--card-surface)] border border-[var(--page-border)] text-[var(--page-ink)] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--page-border)]">
          <div className="flex items-center gap-2 font-mono text-sm font-semibold text-[var(--page-ink)]">
            <Search className="w-4 h-4 text-[#E04F16] dark:text-[#FF6B2B]" />
            Practice options
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="p-2 rounded-lg text-[var(--page-ink-muted)] hover:text-[var(--page-ink)] hover:bg-[var(--page-bg-muted)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5 py-5 text-sm">
          <div>
            <p className="font-mono text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Test mode
            </p>
            <div className="flex flex-wrap gap-2">
              {(["time", "words", "quote", "zen"] as TestMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    onSelectTestMode(mode);
                    onClose();
                  }}
                  className={chip(testMode === mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-mono text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Language
            </p>
            <div className="flex flex-wrap gap-2">
              {TYPING_CONTENT_MODES.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    onSelectContentMode(mode);
                    onClose();
                  }}
                  className={chip(contentMode === mode)}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="font-mono text-xs font-medium text-[var(--page-ink-muted)] mb-2">
              Difficulty rules
            </p>
            <div className="flex flex-wrap gap-2">
              {([
                ["standard", "Standard"],
                ["strict-word", "Strict Word (no skip back)"],
                ["no-mistakes", "No Backspace"],
              ] as Array<[TypingDifficulty, string]>).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdateSettings({ difficulty: val })}
                  className={chip(settings.difficulty === val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="font-mono text-xs font-medium text-[var(--page-ink-muted)] mb-2">
                Caret style
              </p>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["bar", "Line (|)"],
                  ["underline", "Underline (_)"],
                  ["block", "Block"],
                  ["off", "Off"],
                ] as Array<[CaretStyle, string]>).map(([style, label]) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => onUpdateSettings({ caretStyle: style })}
                    className={chip(settings.caretStyle === style)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="font-mono text-xs font-medium text-[var(--page-ink-muted)] mb-2">
                Keystroke audio
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(["off", "tactile", "soft", "typewriter"] as SoundProfile[]).map((profile) => (
                  <button
                    key={profile}
                    type="button"
                    onClick={() => onUpdateSettings({ soundProfile: profile })}
                    className={chip(settings.soundProfile === profile)}
                  >
                    {profile}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[var(--page-border)]">
            <button
              type="button"
              onClick={() => onUpdateSettings({ focusDim: !settings.focusDim })}
              className={chip(settings.focusDim)}
            >
              Focus dimming: {settings.focusDim ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ smoothCaret: !settings.smoothCaret })}
              className={chip(settings.smoothCaret)}
            >
              Smooth caret: {settings.smoothCaret ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => {
                onRestart();
                onClose();
              }}
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--page-ink)] text-[var(--page-bg)] font-mono text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart run
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
