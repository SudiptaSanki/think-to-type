export interface GuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface TypingGuide {
  slug: string;
  title: string;
  summary: string;
  readingTime: string;
  publishedDate: string;
  relatedPracticeHref: string;
  relatedPracticeLabel: string;
  relatedLessonSlug: string;
  relatedLessonLabel: string;
  sections: GuideSection[];
}

export const TYPING_GUIDES: readonly TypingGuide[] = [
  {
    slug: "how-wpm-accuracy-consistency-work",
    title: "How WPM, Raw Speed, Accuracy, and Consistency Work",
    summary:
      "Understand the exact formulas behind typing speed tests so you can read your results chart and train the right habit.",
    readingTime: "5 min read",
    publishedDate: "2026-12-21",
    relatedPracticeHref: "/practice",
    relatedPracticeLabel: "Take a Timed Test",
    relatedLessonSlug: "home-row-anchors",
    relatedLessonLabel: "Home Row Anchors",
    sections: [
      {
        heading: "Why five characters equals one word",
        paragraphs: [
          "Typing benchmarks cannot divide raw words by time because short words like 'to' and long words like 'architecture' distort speed comparisons. Every modern typing speed test normalizes length by treating five typed characters, including spaces and punctuation, as one standard word.",
          "If you type 300 characters in 60 seconds, your gross speed is 60 WPM regardless of word lengths in the passage. That standardization lets you compare a 30-second English run directly against a 60-second code snippet test.",
        ],
      },
      {
        heading: "Net WPM compared to Raw WPM",
        paragraphs: [
          "Raw WPM counts every character entered divided by five and divided by elapsed minutes. Net WPM counts only correct characters inside the same formula. When the two lines sit close together on your velocity curve, your typing is controlled and reliable.",
          "A large gap between Raw WPM and Net WPM means your fingers are rushing ahead of your eyes. Slow down by roughly 5 WPM for two or three sessions until accuracy sits at 96 percent or higher; your net speed usually climbs right back past your previous ceiling.",
        ],
      },
      {
        heading: "Active accuracy and keystroke accuracy",
        paragraphs: [
          "Many typists backspace quickly and finish with 100 percent final accuracy, yet wonder why their WPM stalled. Final text accuracy counts mistakes that remain at the end of the test. Keystroke accuracy counts every wrong key press you made before fixing it.",
          "Tracking both numbers shows the hidden cost of backspacing. Two seconds spent fixing four slips hurts speed more than typing slightly slower and hitting the right keys on the first try.",
        ],
      },
      {
        heading: "Reading your consistency score",
        paragraphs: [
          "Consistency measures how much your per-second Raw WPM moves around your average pace. Think to Type calculates this from the coefficient of variation across your per-second speed samples, clamped from 0 to 100 percent.",
          "Short hesitations on tricky transitions such as capitals, brackets, or punctuation drop consistency far more than steady moderate speed. Use your results breakdown to isolate the specific missed keys and run targeted drills right away.",
        ],
      },
    ],
  },
  {
    slug: "touch-typing-posture-finger-zones",
    title: "Touch Typing Posture and Home-Row Finger Zones",
    summary:
      "Set up your hands, wrists, and screen height cleanly so you stop glancing down at the keyboard and avoid fatigue.",
    readingTime: "6 min read",
    publishedDate: "2026-12-21",
    relatedPracticeHref: "/learn",
    relatedPracticeLabel: "Open Typing Academy",
    relatedLessonSlug: "home-row-posture",
    relatedLessonLabel: "Home Row Posture Lesson",
    sections: [
      {
        heading: "Start from the F and J tactile bars",
        paragraphs: [
          "Almost every physical keyboard places tiny raised bars on the F and J keys. Rest your left index finger on F and your right index finger on J, letting the remaining fingers settle naturally across A, S, D on the left and K, L, semicolon on the right.",
          "Both thumbs rest lightly above the spacebar. Whenever a finger stretches to the top row or bottom row, it returns to its home-row key afterward so your brain always keeps a reliable spatial map without looking down.",
        ],
      },
      {
        heading: "Keep wrists neutral and shoulders relaxed",
        paragraphs: [
          "Tension is the quietest brake on typing speed. Position your chair so your elbows bend close to 90 degrees and your forearms run roughly parallel to the desk. Avoid planting the heels of your hands hard into the table edge while reaching for corners.",
          "If your laptop sits flat on a desk, raising it on a small stand with an external keyboard keeps your neck level during longer practice blocks.",
        ],
      },
      {
        heading: "Assign each column to one finger",
        paragraphs: [
          "Consistent finger ownership removes hesitation during fast bursts. Each finger controls its vertical diagonal column across the number row, top row, home row, and bottom row.",
        ],
        bullets: [
          "Left pinky: Q, A, Z, Shift, Tab, and 1",
          "Left ring: W, S, X, and 2",
          "Left middle: E, D, C, and 3",
          "Left index: R, F, V, T, G, B, 4, and 5",
          "Right index: Y, H, N, U, J, M, 6, and 7",
          "Right middle: I, K, comma, and 8",
          "Right ring: O, L, period, and 9",
          "Right pinky: P, semicolon, slash, brackets, Enter, and Backspace",
        ],
      },
      {
        heading: "Practice for fifteen focused minutes daily",
        paragraphs: [
          "Motor memory consolidates between sessions rather than during marathon sprints. Fifteen calm minutes a day using guided drills and one or two 60-second benchmark tests builds faster, cleaner habits than two tired hours on a weekend.",
        ],
      },
    ],
  },
  {
    slug: "typing-practice-for-programmers",
    title: "Deliberate Typing Practice for Programmers",
    summary:
      "Why normal English WPM tests miss the hardest keys in software development and how to train brackets, symbols, and code rhythm.",
    readingTime: "5 min read",
    publishedDate: "2026-12-21",
    relatedPracticeHref: "/practice",
    relatedPracticeLabel: "Try Code Mode",
    relatedLessonSlug: "developer-syntax",
    relatedLessonLabel: "Developer Syntax Drill",
    sections: [
      {
        heading: "Why English tests feel easier than real code",
        paragraphs: [
          "Prose typing relies on predictable letter pairs such as 'th', 'he', and 'ing'. Source code breaks those habits with heavy right-pinky punctuation, alternating camelCase capitals, arrow operators, quotes, parentheses, and indented blocks.",
          "A developer who averages 90 WPM on common English words often drops below 50 WPM when typing real JavaScript, Python, or HTML because symbol keys require conscious glancing at the top row or right edge.",
        ],
      },
      {
        heading: "Use opposite-hand Shift cleanly",
        paragraphs: [
          "If you type a capital letter or symbol with your right hand, press Left Shift with your left pinky. For left-hand capitals and symbols, press Right Shift with your right pinky. Using one Shift key for every symbol twists your wrist and slows down transitions into braces and parentheses.",
        ],
      },
      {
        heading: "Train the symbols your language uses most",
        paragraphs: [
          "Switch the Practice dashboard into JavaScript, Python, or HTML mode to drill real tokens instead of random prose. Focus on completing each expression calmly without hitting Backspace twice.",
        ],
        bullets: [
          "JavaScript: const, let, =>, ===, {}, [], JSON.stringify()",
          "Python: def, elif, try:, except:, range(), dict(), underscores",
          "HTML: angle brackets, closing tags, class=\"\", href=\"\", self-closing tags",
        ],
      },
      {
        heading: "Combine accuracy drills with short timed checks",
        paragraphs: [
          "Spend the first five minutes of a session inside the Developer Syntax curriculum lesson with visual keycap feedback turned on, then switch to a 30-second or 60-second code test to measure real carryover.",
        ],
      },
    ],
  },
  {
    slug: "how-to-break-typing-speed-plateaus",
    title: "Breaking Through Typing Speed Plateaus Without Hurting Accuracy",
    summary:
      "Practical routines to move past 40, 60, or 80 WPM using targeted missed-key drills, look-ahead reading, and pacing.",
    readingTime: "5 min read",
    publishedDate: "2026-12-21",
    relatedPracticeHref: "/practice",
    relatedPracticeLabel: "Run a Drill Test",
    relatedLessonSlug: "home-row-anchors",
    relatedLessonLabel: "Guided Curriculum",
    sections: [
      {
        heading: "Fix the top two missed keys first",
        paragraphs: [
          "Most speed plateaus are caused by a handful of weak keys that interrupt flow every few seconds. After finishing a run on Think to Type, check the Most Missed Keys card on your Results page and click Drill Missed Keys to practice words loaded with those exact characters.",
          "Eliminating hesitation on two awkward letters often frees up 6 to 10 WPM faster than trying to move all ten fingers harder.",
        ],
      },
      {
        heading: "Read one word ahead of the caret",
        paragraphs: [
          "Beginners look directly at the letter under the cursor. Experienced typists keep their eyes roughly one word ahead, preparing finger chords while the current word finishes. Practicing calm 25-word tests makes it easier to train that visual buffer without panicking over a ticking clock.",
        ],
      },
      {
        heading: "Alternate accuracy runs and burst runs",
        paragraphs: [
          "Run two rounds prioritizing 98 percent accuracy, followed by one shorter 15-second round where you push slightly faster than comfortable. Then return to a relaxed 60-second test to lock the new cadence in cleanly.",
        ],
      },
      {
        heading: "Track trends, not single lucky scores",
        paragraphs: [
          "One peak test with easy words is noisy. Watch your personal bests alongside your average over your last 10 runs in local browser history or your signed-in profile. Steady growth of 3 to 5 WPM per month adds up quickly without straining your hands.",
        ],
      },
    ],
  },
];

export function getGuideBySlug(slug: string): TypingGuide | undefined {
  return TYPING_GUIDES.find((guide) => guide.slug === slug);
}
