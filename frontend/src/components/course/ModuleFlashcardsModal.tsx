import React, { useState } from 'react';
import { 
  X, RotateCw, ChevronLeft, ChevronRight, CheckCircle2, Award, Sparkles, BookOpen, Shuffle, Lightbulb 
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Flashcard {
  id: number;
  question: string;
  category: string;
  answer: string;
  codeSnippet?: string;
  keyTakeaway: string;
}

interface ModuleFlashcardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  courseTitle: string;
  lessonTitle: string;
}

export const ModuleFlashcardsModal: React.FC<ModuleFlashcardsModalProps> = ({
  isOpen,
  onClose,
  courseTitle,
  lessonTitle,
}) => {
  // Built-in intelligent flashcards tailored to course & interview preparation
  const initialCards: Flashcard[] = [
    {
      id: 1,
      category: 'Core Concepts & Architecture',
      question: 'What is the primary difference between State vs Props in React?',
      answer: 'Props are read-only inputs passed from a parent component to configure a child. State is internal, mutable data managed by the component itself over time.',
      codeSnippet: '// Props (Immutable input)\nfunction UserCard({ name }) { ... }\n\n// State (Mutable internal reactive value)\nconst [count, setCount] = useState(0);',
      keyTakeaway: 'Props = external parameters. State = internal memory.'
    },
    {
      id: 2,
      category: 'Performance & Optimization',
      question: 'When should you use useMemo() versus useCallback()?',
      answer: 'useMemo caches the result of a heavy calculation. useCallback caches the function definition itself between renders to prevent unnecessary child re-renders.',
      codeSnippet: '// Caches calculated number/array\nconst memoizedValue = useMemo(() => computeHeavy(a, b), [a, b]);\n\n// Caches function reference\nconst handleClick = useCallback(() => doSomething(), []);',
      keyTakeaway: 'useMemo returns a VALUE; useCallback returns a FUNCTION.'
    },
    {
      id: 3,
      category: 'JavaScript Runtime',
      question: 'How does the JavaScript Event Loop handle Microtasks vs Macrotasks?',
      answer: 'Microtasks (Promise.then, MutationObserver, queueMicrotask) run immediately after the current synchronous script finishes and BEFORE the next Macrotask (setTimeout, setInterval, I/O) is dequeued.',
      keyTakeaway: 'All pending Microtasks drain completely before any Macrotask executes.'
    },
    {
      id: 4,
      category: 'Data Structures & Algorithms',
      question: 'What is the Time and Space complexity of looking up a key in a Hash Map / Object?',
      answer: 'Average Case: O(1) Constant time. Worst Case: O(n) Linear time in rare scenarios with heavy hash collisions.',
      keyTakeaway: 'Hash maps provide near instant O(1) retrieval using mathematical bucket indexing.'
    },
    {
      id: 5,
      category: 'Database & Backend',
      question: 'What is the N+1 Query problem in ORMs, and how do you solve it?',
      answer: 'Occurs when you fetch N parent records in 1 query, and then make N additional queries in a loop to fetch each record’s relation. Solved using Eager Loading (SQL JOIN) or batch querying.',
      codeSnippet: '// Problem: 1 query for users + 50 queries for profiles\n// Solution: Eager load relations\nawait userRepository.find({ relations: [\'profile\'] });',
      keyTakeaway: 'Always use JOIN or batch relations to avoid database connection exhaustion.'
    },
    {
      id: 6,
      category: 'Modern Web Security',
      question: 'What is the difference between Authentication (AuthN) and Authorization (AuthZ)?',
      answer: 'AuthN answers "Who are you?" (verifying credentials, JWT, password). AuthZ answers "What permissions do you have?" (Role-Based Access Control, e.g., Student vs Staff vs Admin).',
      keyTakeaway: 'AuthN = Identity verification. AuthZ = Permission verification.'
    }
  ];

  const [cards, setCards] = useState<Flashcard[]>(initialCards);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [masteredIds, setMasteredIds] = useState<number[]>([]);

  if (!isOpen) return null;

  const currentCard = cards[currentIndex];
  const isMastered = masteredIds.includes(currentCard.id);

  const handleNext = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1) % cards.length);
  };

  const handlePrev = () => {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev - 1 + cards.length) % cards.length);
  };

  const handleToggleMastered = () => {
    if (isMastered) {
      setMasteredIds(masteredIds.filter(id => id !== currentCard.id));
      toast.success('Marked for more practice');
    } else {
      setMasteredIds([...masteredIds, currentCard.id]);
      toast.success('Marked as Mastered! ⭐');
    }
  };

  const handleShuffle = () => {
    setIsFlipped(false);
    setCards([...cards].sort(() => Math.random() - 0.5));
    setCurrentIndex(0);
    toast.success('Deck shuffled!');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl rounded-3xl bg-white/95 backdrop-blur-2xl border-[1.5px] border-white/90 shadow-[0_24px_60px_rgba(0,0,0,0.25)] p-6 space-y-4 text-stone-900 animate-scale-up">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-100/90 text-amber-900 flex items-center justify-center shadow-2xs">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-stone-900">Module Knowledge Check & Flashcards</h3>
              <p className="text-[11px] text-stone-500 font-medium">
                {courseTitle} • {lessonTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="p-1.5 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
              title="Shuffle Cards"
            >
              <Shuffle size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Progress & Deck Status */}
        <div className="flex items-center justify-between text-xs font-bold text-stone-600">
          <span>Card {currentIndex + 1} of {cards.length}</span>
          <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 size={12} className="text-emerald-600" />
            <span>{masteredIds.length} / {cards.length} Mastered</span>
          </div>
        </div>

        {/* ── 3D FLIP CARD CONTAINER ── */}
        <div
          onClick={() => setIsFlipped(!isFlipped)}
          className={`w-full min-h-[260px] p-6 rounded-3xl transition-all duration-300 cursor-pointer select-none flex flex-col justify-between border-[1.5px] shadow-sm relative overflow-hidden ${
            isFlipped
              ? 'bg-stone-900 text-amber-50 border-stone-800'
              : 'bg-amber-50/70 text-stone-900 border-amber-200/80 hover:border-amber-300'
          }`}
        >
          {/* Top Tag & Flip indicator */}
          <div className="flex items-center justify-between">
            <span className={`text-[9px] uppercase font-black px-2.5 py-0.5 rounded-full tracking-wider border ${
              isFlipped
                ? 'bg-stone-800 text-amber-300 border-stone-700'
                : 'bg-white text-stone-700 border-stone-200'
            }`}>
              {currentCard.category}
            </span>

            <span className="text-[10px] font-bold flex items-center gap-1 opacity-70">
              <RotateCw size={11} />
              <span>{isFlipped ? 'Answer View (Tap to see question)' : 'Tap to Flip & Reveal'}</span>
            </span>
          </div>

          {/* Middle Body */}
          <div className="py-4 space-y-2.5">
            {isFlipped ? (
              <div className="space-y-2.5 animate-fade-in">
                <span className="text-[10px] uppercase font-black text-emerald-400 tracking-wider block">
                  Answer & Explanation:
                </span>
                <p className="text-sm font-semibold leading-relaxed text-stone-100">
                  {currentCard.answer}
                </p>
                {currentCard.codeSnippet && (
                  <div className="rounded-xl bg-stone-950 p-2.5 font-mono text-[11px] text-amber-100 overflow-x-auto border border-stone-800">
                    <pre>{currentCard.codeSnippet}</pre>
                  </div>
                )}
                <div className="pt-1 text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <Lightbulb size={13} className="shrink-0 text-amber-400" />
                  <span>Key Takeaway: {currentCard.keyTakeaway}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 animate-fade-in">
                <span className="text-[10px] uppercase font-black text-amber-800 tracking-wider block">
                  Question / Interview Challenge:
                </span>
                <h4 className="text-base sm:text-lg font-black text-stone-900 leading-snug">
                  {currentCard.question}
                </h4>
              </div>
            )}
          </div>

          {/* Bottom Prompt */}
          <div className="pt-2 border-t border-stone-200/50 flex items-center justify-between text-[10px] font-medium opacity-60">
            <span>Click card anytime to flip</span>
            <span>{isFlipped ? 'Answered' : 'Unrevealed'}</span>
          </div>
        </div>

        {/* ── CONTROLS: PREV, NEXT, MASTERED ── */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold transition-colors cursor-pointer"
              title="Previous Card"
            >
              <ChevronLeft size={16} />
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold transition-colors cursor-pointer"
              title="Next Card"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleMastered}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${
              isMastered
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-white hover:bg-stone-100 text-stone-700 border border-stone-200'
            }`}
          >
            <CheckCircle2 size={13} className={isMastered ? 'text-white' : 'text-stone-400'} />
            <span>{isMastered ? 'Mastered!' : 'Mark as Mastered'}</span>
          </button>
        </div>

      </div>
    </div>
  );
};

