import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { NotFoundPage } from "./NotFoundPage";
import { 
  ArrowLeft, Volume2, VolumeX, RotateCcw,
  Award, Star, ArrowRight, Keyboard as KeyboardIcon
} from "lucide-react";
import { ORDERED_CURRICULUM_LESSONS } from "@/lib/curriculum";
import { trackEvent } from "@/lib/analytics/client";
import { sound } from "@/lib/sound";

const KEYBOARD_ROWS = [
  ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="],
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'"],
  ["Z", "X", "C", "V", "B", "N", "M", ",", ".", "/"],
];

type CurriculumLesson = (typeof ORDERED_CURRICULUM_LESSONS)[number];

export function LessonRunnerPage() {
  const { slug } = useParams<{ slug: string }>();
  const lesson = ORDERED_CURRICULUM_LESSONS.find((l) => l.slug === slug);
  if (!lesson) {
    return <NotFoundPage />;
  }
  return <LessonRunnerContent key={lesson.slug} lesson={lesson} />;
}

function LessonRunnerContent({ lesson }: { lesson: CurriculumLesson }) {

  // Lesson state
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [userInput, setUserInput] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [startTime, setStartTime] = useState<number | null>(null);
  
  const [keystrokes, setKeystrokes] = useState(0);
  const [errors, setErrors] = useState(0);
  const [completedChars, setCompletedChars] = useState(0);
  
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [streak, setStreak] = useState(0);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [errorIndex, setErrorIndex] = useState<number | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);

  const errorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const currentExerciseText = useMemo(() => {
    if (lesson.isStory) {
      return lesson.storyContent || "";
    }
    return (lesson.exercises && lesson.exercises[exerciseIndex]) || "";
  }, [lesson, exerciseIndex]);

  const totalExercises = lesson.isStory ? 1 : (lesson.exercises?.length || 1);
  const lessonTotalChars = useMemo(() => {
    if (lesson.isStory) return lesson.storyContent?.length || 1;
    return lesson.exercises?.reduce((acc, ex) => acc + ex.length, 0) || 1;
  }, [lesson]);

  // Focus input automatically
  useEffect(() => {
    inputRef.current?.focus();
  }, [exerciseIndex]);

  // Global keypress listener to focus typing box and highlight virtual keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Tab" ||
        (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }
      setActiveKey(e.key.toUpperCase());
      if (document.activeElement === document.body) {
        inputRef.current?.focus();
      }
    };
    const handleKeyUp = () => setActiveKey(null);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const toggleSound = () => {
    sound.enabled = !soundEnabled;
    setSoundEnabled(!soundEnabled);
  };

  // Typing handler
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isCompleted || userInput.length >= currentExerciseText.length) return;

    const val = e.target.value;
    
    // Backspace handling
    if (val.length < userInput.length) {
      setUserInput(val);
      sound.playKeypress();
      return;
    }

    const newCharIndex = val.length - 1;
    const addedChar = val[newCharIndex];
    const expectedChar = currentExerciseText[newCharIndex];

    if (!startTime) {
      setStartTime(Date.now());
    }

    const newKeystrokes = keystrokes + 1;
    setKeystrokes(newKeystrokes);

    if (addedChar === expectedChar) {
      // Correct character
      setUserInput(val);
      sound.playKeypress();
      setStreak(s => s + 1);
      setErrorIndex(null);

      // WPM & Accuracy calculation
      const totalCorrect = completedChars + val.length;
      if (startTime) {
        const elapsedMin = (Date.now() - startTime) / 60000;
        if (elapsedMin > 0.01) {
          setWpm(Math.round((totalCorrect / 5) / elapsedMin));
        }
      }
      setAccuracy(Math.max(0, Math.round(((newKeystrokes - errors) / newKeystrokes) * 100)));

      // Exercise completed
      if (val === currentExerciseText) {
        sound.playSuccess(650);

        if (exerciseIndex + 1 < totalExercises) {
          // Next exercise
          setTimeout(() => {
            setCompletedChars(c => c + currentExerciseText.length);
            setExerciseIndex(idx => idx + 1);
            setUserInput("");
          }, 400);
        } else {
          // Lesson finished!
          sound.playLevelUp();
          setIsCompleted(true);
          trackEvent("lesson_complete", lesson.isStory ? "story" : "lesson");

          // Save progress to localStorage
          try {
            const saved: unknown = JSON.parse(localStorage.getItem("completedCurriculumLessons") || "[]");
            const completed = Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string") : [];
            if (!completed.includes(lesson.slug)) {
              completed.push(lesson.slug);
              localStorage.setItem("completedCurriculumLessons", JSON.stringify(completed));
            }
          } catch {}
        }
      }
    } else {
      // Incorrect character
      sound.playError();
      const newErrors = errors + 1;
      setErrors(newErrors);
      setStreak(0);
      setErrorIndex(newCharIndex);
      
      setAccuracy(Math.max(0, Math.round(((newKeystrokes - newErrors) / newKeystrokes) * 100)));

      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
      errorTimeoutRef.current = setTimeout(() => setErrorIndex(null), 300);
    }
  };

  // Find next lesson slug
  const currentIndex = ORDERED_CURRICULUM_LESSONS.findIndex(l => l.slug === lesson.slug);
  const nextLesson = ORDERED_CURRICULUM_LESSONS[currentIndex + 1];

  // Current target key to highlight on virtual keyboard
  const nextChar = currentExerciseText[userInput.length]?.toUpperCase() || "";

  // Star calculation
  const starsEarned = useMemo(() => {
    let stars = 1;
    if (accuracy >= lesson.minAccuracy) stars++;
    if (wpm >= lesson.targetWpm) stars++;
    return stars;
  }, [accuracy, wpm, lesson]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Top Navigation */}
      <div className="flex items-center justify-between mb-6">
        <Link
          to="/learn"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-muted hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Curriculum
        </Link>
        <div className="flex items-center gap-4">
          <button
            onClick={toggleSound}
            className="p-2 border border-border bg-background-2 hover:border-primary text-muted hover:text-foreground transition-colors"
            title={soundEnabled ? "Mute Sound" : "Enable Sound"}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-primary" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              setUserInput("");
              setExerciseIndex(0);
              setStartTime(null);
              setKeystrokes(0);
              setErrors(0);
              setCompletedChars(0);
              setWpm(0);
              setAccuracy(100);
              setStreak(0);
              setErrorIndex(null);
              setIsCompleted(false);
              inputRef.current?.focus();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 border border-border bg-background-2 hover:border-primary font-mono text-xs uppercase tracking-widest text-foreground transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Restart Lesson
          </button>
        </div>
      </div>

      {/* Lesson Header Banner */}
      <div className="rounded-2xl p-6 border border-border bg-background-2 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1.5">
            <span className="font-mono text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-md border border-[#D8FF3E]/40 bg-[#D8FF3E]/15 text-[#D8FF3E] font-bold">
              {lesson.track}
            </span>
            <span className="font-mono text-xs text-muted">
              Course lesson {currentIndex + 1} of {ORDERED_CURRICULUM_LESSONS.length} · Drill {exerciseIndex + 1} of {totalExercises}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight uppercase text-foreground">
            {lesson.title}
          </h1>
          {lesson.fingerGuide && (
            <p className="font-mono text-xs text-muted/90 mt-1">
              💡 {lesson.fingerGuide}
            </p>
          )}
        </div>

        {/* Requirements Pill */}
        <div className="flex items-center gap-4 border border-border/80 bg-background px-4 py-3 font-mono text-xs text-muted">
          <div>
            <span className="block text-[10px] uppercase">Goal Speed</span>
            <span className="text-foreground font-bold">{lesson.targetWpm} WPM</span>
          </div>
          <div className="w-[1px] h-6 bg-border" />
          <div>
            <span className="block text-[10px] uppercase">Min Accuracy</span>
            <span className="text-foreground font-bold">{lesson.minAccuracy}%</span>
          </div>
        </div>
      </div>

      {lesson.learningStep && (
        <section aria-label="Lesson instruction" className="rounded-2xl p-5 border border-[#D8FF3E]/30 bg-[#D8FF3E]/10 mb-6">
          <h2 className="font-mono text-[10px] uppercase tracking-widest text-[#D8FF3E] font-bold mb-2">Before you type</h2>
          <p className="text-sm leading-relaxed text-foreground">{lesson.learningStep}</p>
        </section>
      )}

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-2xl p-3.5 border border-border bg-[#171510] flex flex-col">
          <span className="font-mono text-[10px] uppercase text-muted tracking-widest">Velocity</span>
          <span className="font-mono text-2xl font-bold text-[#D8FF3E]">{wpm} WPM</span>
        </div>
        <div className="rounded-2xl p-3.5 border border-border bg-[#171510] flex flex-col">
          <span className="font-mono text-[10px] uppercase text-muted tracking-widest">Accuracy</span>
          <span className="font-mono text-2xl font-bold text-[#F6EDD6]">{accuracy}%</span>
        </div>
        <div className="rounded-2xl p-3.5 border border-border bg-[#171510] flex flex-col">
          <span className="font-mono text-[10px] uppercase text-muted tracking-widest">Streak</span>
          <span className="font-mono text-2xl font-bold text-[#F4D35E]">{streak}</span>
        </div>
        <div className="rounded-2xl p-3.5 border border-border bg-[#171510] flex flex-col">
          <span className="font-mono text-[10px] uppercase text-muted tracking-widest">Progress</span>
          <span className="font-mono text-2xl font-bold text-foreground">
            {Math.round(((completedChars + userInput.length) / lessonTotalChars) * 100)}%
          </span>
        </div>
      </div>

      {/* Main Typing Display */}
      <div 
        onClick={() => inputRef.current?.focus()}
        className="relative p-8 border border-border rounded-3xl bg-[#171510] mb-6 cursor-text min-h-[160px] flex items-center justify-center text-center select-none"
      >
        <div className="font-mono text-xl sm:text-2xl leading-relaxed tracking-wider max-w-3xl">
          {currentExerciseText.split("").map((char, i) => {
            let color = "text-muted/50";
            const bg = "";
            if (i < userInput.length) {
              color = "text-[#D8FF3E] font-bold";
            } else if (i === userInput.length) {
              if (errorIndex === i) {
                color = "text-red-400 bg-red-500/20 font-bold";
              } else {
                color = "text-[#FFFDF7] bg-[#D8FF3E]/25 border-b-2 border-[#D8FF3E] font-bold";
              }
            }
            return (
              <span key={i} className={`${color} ${bg} transition-colors duration-75`}>
                {char}
              </span>
            );
          })}
        </div>

        {/* Hidden active input */}
        <input
          ref={inputRef}
          type="text"
          value={userInput}
          onChange={handleInputChange}
          maxLength={currentExerciseText.length}
          aria-label="Type the displayed exercise"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          className="absolute opacity-0 pointer-events-none w-0 h-0"
          autoFocus
        />
      </div>

      {/* Virtual Visual Keyboard (Academy 3D Keycaps with Neon Green #D8FF3E Highlights) */}
      {!lesson.isStory && (
        <div className="rounded-3xl p-6 border border-white/10 bg-[#171510] mb-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted flex items-center gap-1.5 font-bold">
              <KeyboardIcon className="w-3.5 h-3.5 text-[#D8FF3E]" /> Visual Finger Positioning & Next Key
            </span>
            <span className="font-mono text-xs text-[#D8FF3E] font-bold">
              TARGET: {nextChar === " " ? "[SPACEBAR]" : `[ ${nextChar} ]`}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1.5 select-none overflow-x-auto py-2">
            {KEYBOARD_ROWS.map((row, rowIdx) => (
              <div key={rowIdx} className="flex gap-1.5">
                {row.map(key => {
                  const isTarget = nextChar === key;
                  const isPhysicalPressed = activeKey === key;
                  const isHomeKey = key === "F" || key === "J";

                  return (
                    <div
                      key={key}
                      className={`w-9 h-10 sm:w-11 sm:h-12 rounded-lg border font-mono text-xs sm:text-sm font-bold flex flex-col items-center justify-center transition-all duration-75 relative ${
                        isTarget
                          ? "border-[#E9FF8A] border-b-[4px] border-b-[#9EC218] bg-[#D8FF3E] text-[#14130F] font-bold scale-105 z-10 shadow-[0_0_18px_rgba(216,255,62,0.45)]"
                          : isPhysicalPressed
                          ? "border-[#D8FF3E] translate-y-[2px] bg-[#D8FF3E]/25 text-[#D8FF3E]"
                          : "border-white/10 border-b-[4px] border-b-black/80 bg-[#242019] text-[#EAE0C4]/70"
                      }`}
                    >
                      <span>{key}</span>
                      {isHomeKey && !isTarget && (
                        <span className="w-2.5 h-0.5 bg-[#D8FF3E]/70 rounded-full mt-0.5" />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Spacebar Row */}
            <div className="flex gap-1.5 mt-1">
              <div
                className={`w-64 sm:w-80 h-10 rounded-lg border font-mono text-xs font-bold flex items-center justify-center transition-all ${
                  nextChar === " "
                    ? "border-[#E9FF8A] border-b-[4px] border-b-[#9EC218] bg-[#D8FF3E] text-[#14130F] font-bold scale-[1.02] shadow-[0_0_18px_rgba(216,255,62,0.4)]"
                    : activeKey === " "
                    ? "border-[#D8FF3E] translate-y-[2px] bg-[#D8FF3E]/25 text-[#D8FF3E]"
                    : "border-white/10 border-b-[4px] border-b-black/80 bg-[#242019] text-[#EAE0C4]/70"
                }`}
              >
                SPACE
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Completion Modal */}
      {isCompleted && (
        <div className="fixed inset-0 bg-background/95 backdrop-blur-md flex items-center justify-center z-50 p-6">
          <div className="max-w-md w-full border border-[#D8FF3E]/50 bg-[#171510] p-8 text-center relative rounded-3xl shadow-2xl">
            <div className="w-16 h-16 rounded-full border border-[#D8FF3E]/40 bg-[#D8FF3E]/15 flex items-center justify-center mx-auto mb-4 text-[#D8FF3E]">
              <Award className="w-8 h-8" />
            </div>

            <h2 className="text-3xl font-bold uppercase tracking-tight mb-1">
              Lesson Complete!
            </h2>
            <p className="font-mono text-xs text-muted uppercase tracking-widest mb-6">
              {lesson.title} mastered.
            </p>

            {/* Star Rating */}
            <div className="flex items-center justify-center gap-2 mb-6">
              {[1, 2, 3].map(i => (
                <Star
                  key={i}
                  className={`w-8 h-8 transition-all ${
                    i <= starsEarned
                      ? "text-amber-400 fill-amber-400 scale-110"
                      : "text-border/60 fill-none"
                  }`}
                />
              ))}
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-2 gap-3 mb-8">
              <div className="p-3 border border-border bg-background">
                <span className="block font-mono text-[10px] uppercase text-muted">Final WPM</span>
                <span className="font-mono text-xl font-bold text-primary">{wpm}</span>
              </div>
              <div className="p-3 border border-border bg-background">
                <span className="block font-mono text-[10px] uppercase text-muted">Accuracy</span>
                <span className="font-mono text-xl font-bold text-foreground">{accuracy}%</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col gap-3">
              <button
                onClick={() => {
                  setUserInput("");
                  setExerciseIndex(0);
                  setStartTime(null);
                  setKeystrokes(0);
                  setErrors(0);
                  setCompletedChars(0);
                  setWpm(0);
                  setAccuracy(100);
                  setStreak(0);
                  setErrorIndex(null);
                  setIsCompleted(false);
                }}
                className="w-full py-3 border border-border bg-background-2 font-mono text-xs uppercase tracking-widest text-foreground hover:border-primary transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> Restart Lesson
              </button>

              {nextLesson ? (
                <Link
                  to={`/learn/${nextLesson.slug}`}
                  className="w-full py-3.5 rounded-full bg-[#D8FF3E] text-[#14130F] font-mono text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 hover:brightness-95 transition-transform active:scale-95"
                >
                  Continue to Next Lesson <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <Link
                  to="/practice"
                  className="w-full py-3.5 rounded-full bg-[#D8FF3E] text-[#14130F] font-mono text-xs uppercase tracking-widest font-bold flex items-center justify-center gap-2 hover:brightness-95"
                >
                  Enter Open Practice
                </Link>
              )}

              <Link
                to="/learn"
                className="w-full py-3 border border-border bg-background font-mono text-xs uppercase tracking-widest text-foreground hover:border-primary transition-colors block text-center"
              >
                Back to Curriculum
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
