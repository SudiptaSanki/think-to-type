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
        ? "bg-[#FF6B2B] text-[#171510] font-bold"
        : "bg-white/5 text-[#EAE0C4]/80 hover:bg-white/10 hover:text-[#FFFDF7]"
    }`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Practice Command Palette"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-3xl bg-[var(--elevated-obsidian)] border border-[var(--elevated-obsidian-border)] text-[#F6EDD6] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#FF6B2B] font-bold">
            <Search className="w-4 h-4" />
            Command Palette
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-2 rounded-lg text-[#EAE0C4]/75 hover:text-[#FFFDF7] hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-5 py-5 text-sm">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAE0C4]/65 mb-2">
              Test Mode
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
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAE0C4]/65 mb-2">
              Text Language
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
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAE0C4]/65 mb-2">
              Difficulty Rules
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
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAE0C4]/65 mb-2">
                Caret Style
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
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#EAE0C4]/65 mb-2">
                Keystroke Audio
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

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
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
              className="ml-auto inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#F6EDD6] text-[#171510] font-mono text-xs font-bold hover:bg-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restart Run
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
