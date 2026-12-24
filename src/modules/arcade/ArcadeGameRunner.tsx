"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics/client";
import TypingNinjaGame from "./games/TypingNinjaGame";
import WordRaceGame from "./games/WordRaceGame";
import AsteroidDefenseGame from "./games/AsteroidDefenseGame";
import WordPuzzleGame from "./games/WordPuzzleGame";
import NumberMatrixGame from "./games/NumberMatrixGame";

export function ArcadeGameRunner({ slug }: { slug: string }) {
  useEffect(() => {
    trackEvent("game_start", slug);
  }, [slug]);

  switch (slug) {
    case "typing-ninja":
      return <TypingNinjaGame />;
    case "word-race":
      return <WordRaceGame />;
    case "asteroid-defense":
      return <AsteroidDefenseGame />;
    case "word-puzzle":
      return <WordPuzzleGame />;
    case "number-game":
      return <NumberMatrixGame />;
    default:
      return null;
  }
}
