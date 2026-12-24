import fs from "node:fs";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/context/AuthContext";
import { TypingStage, type TypingStageProps } from "@/components/typing/TypingStage";
import { PracticePage } from "@/pages/PracticePage";
import { ResultsPage } from "@/pages/ResultsPage";

function extractCssBlock(css: string, selectorRegex: RegExp): string {
  const match = selectorRegex.exec(css);
  if (!match || match.index === undefined) return "";
  const startBrace = css.indexOf("{", match.index);
  if (startBrace === -1) return "";
  let depth = 0;
  for (let i = startBrace; i < css.length; i += 1) {
    if (css[i] === "{") depth += 1;
    else if (css[i] === "}") {
      depth -= 1;
      if (depth === 0) return css.slice(startBrace, i + 1);
    }
  }
  return "";
}

function extractUseEffectCalls(source: string): string[] {
  const calls: string[] = [];
  const marker = "useEffect(";
  let idx = 0;
  while ((idx = source.indexOf(marker, idx)) !== -1) {
    const startParen = idx + marker.length - 1;
    let depth = 0;
    let inQuote: string | null = null;
    let escaped = false;
    for (let i = startParen; i < source.length; i += 1) {
      const ch = source[i];
      if (inQuote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === inQuote) inQuote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        inQuote = ch;
        continue;
      }
      if (ch === "(") depth += 1;
      else if (ch === ")") {
        depth -= 1;
        if (depth === 0) {
          calls.push(source.slice(idx, i + 1));
          idx = i + 1;
          break;
        }
      }
    }
    if (depth !== 0) break;
  }
  return calls;
}

function hasNestedInteractiveJsx(source: string): boolean {
  const stack: string[] = [];
  const tagStartRe = /<\/?(button|a|Link)(?=[\s/>])/g;
  let match: RegExpExecArray | null;
  while ((match = tagStartRe.exec(source)) !== null) {
    const start = match.index;
    const isClosing = source[start + 1] === "/";
    const tag = match[1];
    let braceDepth = 0;
    let inQuote: string | null = null;
    let escaped = false;
    let end = -1;
    for (let i = start + 1; i < source.length; i += 1) {
      const ch = source[i];
      if (inQuote) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === inQuote) inQuote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        inQuote = ch;
        continue;
      }
      if (ch === "{") braceDepth += 1;
      else if (ch === "}") braceDepth = Math.max(0, braceDepth - 1);
      else if (ch === ">" && braceDepth === 0) {
        end = i;
        break;
      }
    }
    if (end === -1) continue;
    const selfClosing = source[end - 1] === "/";
    tagStartRe.lastIndex = end + 1;

    if (isClosing) {
      const idx = stack.lastIndexOf(tag);
      if (idx !== -1) stack.splice(idx, 1);
    } else if (selfClosing) {
      if (stack.length > 0) return true;
    } else {
      if (stack.length > 0) return true;
      stack.push(tag);
    }
  }
  return false;
}

function hasNestedInteractiveHtml(html: string): boolean {
  const tagRe = /<\/?(button|a)\b[^>]*>/gi;
  const stack: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(html)) !== null) {
    const raw = match[0];
    const tag = match[1].toLowerCase();
    if (raw.startsWith("</")) {
      const idx = stack.lastIndexOf(tag);
      if (idx !== -1) stack.splice(idx, 1);
      continue;
    }
    if (stack.length > 0) return true;
    stack.push(tag);
  }
  return false;
}

describe("Practice & Results redesign + typing smoothness (M1-M4)", () => {
  describe("src/index.css typing tokens & caret blink animations", () => {
    const css = fs.readFileSync("src/index.css", "utf8");
    const rootBlock = extractCssBlock(css, /:root\s*\{/);
    const darkBlock = extractCssBlock(css, /html\.dark\s*\{/);
    const reducedMotionBlock = extractCssBlock(
      css,
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{/,
    );

    const requiredTokens = [
      "--typing-untyped",
      "--typing-correct",
      "--typing-error",
      "--typing-error-bg",
      "--typing-caret",
    ] as const;

    it.each(requiredTokens)("defines %s in both :root and html.dark", (token) => {
      expect(rootBlock).toContain(token);
      expect(darkBlock).toContain(token);
    });

    it("defines @keyframes ttt-caret-blink, .ttt-caret-idle, and prefers-reduced-motion override", () => {
      expect(css).toContain("@keyframes ttt-caret-blink");
      expect(css).toContain(".ttt-caret-idle");
      expect(reducedMotionBlock).toContain(".ttt-caret-idle");
      expect(reducedMotionBlock).toMatch(/animation\s*:\s*none/);
    });
  });

  describe("TypingStage smoothness, focus cue, and CSP compliance", () => {
    const stageSrc = fs.readFileSync("src/components/typing/TypingStage.tsx", "utf8");

    function renderStage(overrides: Partial<TypingStageProps> = {}) {
      const props: TypingStageProps = {
        text: "hello world test",
        typed: "hel",
        caretStyle: "bar",
        smoothCaret: true,
        isActive: true,
        onCharacter: vi.fn(),
        onBackspace: vi.fn(),
        onRestart: vi.fn(),
        onOpenPalette: vi.fn(),
        onCapsLockChange: vi.fn(),
        textareaRef: createRef<HTMLTextAreaElement | null>(),
        ...overrides,
      };
      return renderToStaticMarkup(createElement(TypingStage, props));
    }

    it("uses non-breaking space instead of zero-width space and avoids inline styles or obsidian box", () => {
      expect(stageSrc).toContain("\\u00A0");
      expect(stageSrc).not.toContain("\\u200B");
      expect(stageSrc).not.toContain("\u200B");
      expect(stageSrc).not.toMatch(/\bstyle\s*=\s*\{/);
      expect(stageSrc).not.toContain("elevated-obsidian");
    });

    it("prevents Enter and Arrow defaults, runs ResizeObserver with [] deps, and sets opacity via CSSOM only for off", () => {
      expect(stageSrc).toMatch(/["']Enter["']/);
      expect(stageSrc).toMatch(/ArrowUp|Arrow/);
      expect(stageSrc).toContain("preventDefault()");

      const effects = extractUseEffectCalls(stageSrc);
      const resizeEffect = effects.find((call) => call.includes("ResizeObserver"));
      expect(resizeEffect).toBeDefined();
      expect(resizeEffect!).toMatch(/,\s*\[\s*\]\s*\)$/);

      expect(stageSrc).toMatch(
        /caret\.style\.opacity\s*=\s*caretStyle\s*===\s*["']off["']\s*\?\s*["']0["']\s*:\s*["']["']/,
      );
      expect(stageSrc).not.toContain('"0.75"');
    });

    it("stops Escape propagation when opening CommandPalette from TypingStage and PracticePage", () => {
      const practiceSrc = fs.readFileSync("src/pages/PracticePage.tsx", "utf8");
      const stageEscapeIdx = stageSrc.indexOf('e.key === "Escape"');
      expect(stageEscapeIdx).toBeGreaterThan(-1);
      expect(stageSrc.slice(stageEscapeIdx, stageEscapeIdx + 160)).toContain("stopPropagation()");

      const practiceEscapeIdx = practiceSrc.indexOf('e.key === "Escape"');
      expect(practiceEscapeIdx).toBeGreaterThan(-1);
      expect(practiceSrc.slice(practiceEscapeIdx, practiceEscapeIdx + 180)).toContain("stopPropagation()");
    });

    it("renders open canvas typing cells with theme tokens and no focus overlay when focused", () => {
      const html = renderStage({ isFocused: true });
      expect(html).toContain('data-testid="typing-stage"');
      expect(html).toContain('data-testid="typing-viewport"');
      expect(html).toContain('data-testid="typing-content"');
      expect(html).toContain('data-testid="typing-caret"');
      expect(html).toContain("\u00A0");
      expect(html).not.toContain("\u200B");
      expect(html).toContain("var(--typing-correct)");
      expect(html).toContain("var(--typing-untyped)");
      expect(html).not.toContain('data-testid="practice-focus-overlay"');
      expect(html).not.toMatch(/\sstyle="/);
    });

    it("renders blurred viewport and exact focus cue when unfocused unless blurDisabled is true", () => {
      const unfocusedHtml = renderStage({ isFocused: false, blurDisabled: false });
      expect(unfocusedHtml).toContain('data-testid="practice-focus-overlay"');
      expect(unfocusedHtml).toContain("Click here or press any key to focus");
      expect(unfocusedHtml).toMatch(/data-testid="typing-viewport"[^>]*class="[^"]*blur-/);

      const modalOpenHtml = renderStage({ isFocused: false, blurDisabled: true });
      expect(modalOpenHtml).not.toContain('data-testid="practice-focus-overlay"');
    });
  });

  describe("PracticePage open-canvas redesign & preserved behaviors", () => {
    const practiceSrc = fs.readFileSync("src/pages/PracticePage.tsx", "utf8");

    it("renders open-canvas layout, toolbar, telemetry, and language selector without anti-slop artifacts", () => {
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          { initialEntries: ["/practice"] },
          createElement(AuthProvider, null, createElement(PracticePage)),
        ),
      );

      expect(html).toContain('data-testid="practice-toolbar"');
      expect(html).toContain('data-testid="practice-telemetry"');
      expect(html).toContain('data-testid="practice-primary-metric"');
      expect(html).toContain('data-testid="practice-live-wpm"');
      expect(html).toContain('data-testid="practice-live-acc"');
      expect(html).toContain('data-testid="practice-language-selector"');
      expect(html).toContain("| line");
      expect(html).toContain("_ underline");
      expect(html).toContain("Restart");
      expect(html).toContain("Tab + Enter");

      expect(html).not.toContain("TYPING DASHBOARD");
      expect(html).not.toMatch(/<h1[^>]*>[\s\S]*?Typing Practice[\s\S]*?<\/h1>/i);
      expect(html).not.toContain("—");
      expect(html).not.toMatch(/\sstyle="/);
      expect(hasNestedInteractiveHtml(html)).toBe(false);
    });

    it("preserves ttt_caret_style cookie support, 250ms ticker, Backspace accuracy recalc, and guest zero-401 gating", () => {
      expect(practiceSrc).not.toContain("TYPING DASHBOARD");
      expect(practiceSrc).not.toContain("StarburstMark");
      expect(practiceSrc).not.toContain("Sparkles");
      expect(practiceSrc).not.toContain("—");
      expect(practiceSrc).not.toMatch(/\bstyle\s*=\s*\{/);

      expect(practiceSrc).toContain("saveTypingSettings");
      expect(practiceSrc).toContain("caretStyle");
      expect(practiceSrc).toMatch(/setInterval\([\s\S]*?,\s*250\)/);
      expect(practiceSrc).toContain("handleBackspace");
      expect(practiceSrc).toContain("computeKeystrokeAccuracy");
      expect(practiceSrc).toMatch(/canUseVerifiedChallenge\s*=[\s\S]*?user\?\.username/);
    });
  });

  describe("ResultsPage single-page cleanup, non-star XP icon, and zero nested buttons", () => {
    const resultsSrc = fs.readFileSync("src/pages/ResultsPage.tsx", "utf8");

    it("defers rendering during SSR until client hydration reads localStorage", () => {
      // ResultsPage initializes loaded=false and populates from localStorage inside useEffect;
      // live ResultsPage DOM assertions are covered end-to-end in browser verification.
      const html = renderToStaticMarkup(
        createElement(
          MemoryRouter,
          { initialEntries: ["/results"] },
          createElement(AuthProvider, null, createElement(ResultsPage)),
        ),
      );
      expect(html).toBe("");
    });

    it("uses TrendingUp (non-star) on session-xp-card, removes Sparkles/StarburstMark/ContourPattern/eyebrow/em-dashes, and has zero nested interactive elements", () => {
      expect(resultsSrc).not.toContain("Sparkles");
      expect(resultsSrc).not.toContain("StarburstMark");
      expect(resultsSrc).not.toContain("ContourPattern");
      expect(resultsSrc).not.toContain("SPEED TEST COMPLETED");
      expect(resultsSrc).not.toContain("—");
      expect(resultsSrc).not.toMatch(/rotate-\[-?1\.5deg\]/);
      expect(resultsSrc).not.toMatch(/\bstyle\s*=\s*\{/);

      const lucideImport = /import\s*\{([\s\S]*?)\}\s*from\s*["']lucide-react["']/.exec(resultsSrc);
      expect(lucideImport).not.toBeNull();
      expect(lucideImport![1]).toContain("TrendingUp");
      expect(lucideImport![1]).not.toMatch(/\b(Sparkles|Star)\b/);

      expect(resultsSrc).toContain('data-testid="results-metrics"');
      expect(resultsSrc).toContain('data-testid="session-xp-card"');
      expect(resultsSrc).toContain("TrendingUp");

      const xpCardStart = resultsSrc.indexOf('data-testid="session-xp-card"');
      expect(xpCardStart).toBeGreaterThan(-1);
      const xpCardSnippet = resultsSrc.slice(xpCardStart, xpCardStart + 700);
      expect(xpCardSnippet).toContain("TrendingUp");
      expect(xpCardSnippet).not.toMatch(/\b(Sparkles|Star)\b/);

      expect(hasNestedInteractiveJsx(resultsSrc)).toBe(false);
      expect(resultsSrc).toContain('setScoreStatus("guest")');
    });
  });
});
