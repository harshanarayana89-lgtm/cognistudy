import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { musicEngine } from '../services/musicEngine';
import { voiceEngine } from '../services/voiceEngine';
import type { Flashcard } from '../types/domain';

interface FlashcardDeckProps {
  cards: Flashcard[];
  initialMastered: number;
  onMasterProgress: (masteredCount: number) => Promise<void>;
  onNextStage?: () => void;
}

export const FlashcardDeck: React.FC<FlashcardDeckProps> = ({
  cards,
  initialMastered,
  onMasterProgress,
  onNextStage,
}) => {
  const [deck, setDeck] = useState<Flashcard[]>(cards);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(() => voiceEngine.isSpeaking());
  const [masteredIds, setMasteredIds] = useState<Set<string>>(
    () => new Set(cards.slice(0, initialMastered).map((c) => c.id))
  );

  // Only reset deck/cursor when the actual card set changes (switching chapters), NOT on progress refresh
  const cardsKey = cards.map((c) => c.id).join('|');
  useEffect(() => {
    setDeck(cards);
    setIndex(0);
    setFlipped(false);
    setMasteredIds(new Set(cards.slice(0, initialMastered).map((c) => c.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardsKey]);

  useEffect(() => {
    if (initialMastered <= 0) return;
    setMasteredIds((prev) => {
      if (prev.size >= initialMastered) return prev;
      const next = new Set(prev);
      for (const c of cards.slice(0, initialMastered)) {
        next.add(c.id);
      }
      return next;
    });
  }, [cards, initialMastered]);

  useEffect(() => {
    const unsub = voiceEngine.subscribe(() => {
      setIsSpeaking(voiceEngine.isSpeaking());
    });
    return () => {
      unsub();
      voiceEngine.stop();
    };
  }, []);

  const current = deck[index];

  const handleFlip = useCallback(() => {
    musicEngine.playSfx('flip');
    setFlipped((f) => !f);
  }, []);

  const handleGotIt = useCallback(async () => {
    if (!current || deck.length === 0) return;
    musicEngine.playSfx('correct');
    const nextSet = new Set(masteredIds);
    nextSet.add(current.id);
    setMasteredIds(nextSet);
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deck.length);
    await onMasterProgress(nextSet.size);
  }, [current, deck.length, masteredIds, onMasterProgress]);

  const handleReviewAgain = useCallback(() => {
    if (deck.length === 0) return;
    musicEngine.playSfx('click');
    setFlipped(false);
    setIndex((prev) => (prev + 1) % deck.length);
  }, [deck.length]);

  const handleShuffle = () => {
    musicEngine.playSfx('flip');
    setDeck((prev) => [...prev].sort(() => Math.random() - 0.5));
    setIndex(0);
    setFlipped(false);
  };

  const handleSpeakSide = () => {
    if (!current) return;
    if (isSpeaking) {
      voiceEngine.stop();
    } else {
      voiceEngine.speak(flipped ? current.back : current.front);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        handleFlip();
      } else if (e.key === 'ArrowRight') {
        void handleGotIt();
      } else if (e.key === 'ArrowLeft') {
        handleReviewAgain();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleFlip, handleGotIt, handleReviewAgain]);

  if (deck.length === 0 || !current) {
    return (
      <div className="paper-card rounded-xl p-8 text-center text-sm text-zinc-400">
        No flashcards added to this chapter yet. Admins can add cards in the Admin Panel.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
        <span>
          Card <strong className="text-zinc-100">{index + 1}</strong> of {deck.length} ·{' '}
          <span className="hidden text-zinc-500 sm:inline">Space: Flip · ←/→: Rate</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex items-center gap-1 rounded-lg border border-[#262934] bg-[#13151B] px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-[#1C202B]"
          >
            <Shuffle className="h-3 w-3" /> Shuffle
          </button>
          {voiceEngine.isSupported() && (
            <button
              type="button"
              onClick={handleSpeakSide}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isSpeaking
                  ? 'border-rose-800/60 bg-rose-950/60 text-rose-300'
                  : 'border-[#262934] bg-[#13151B] text-zinc-300 hover:bg-[#1C202B]'
              }`}
            >
              {isSpeaking ? (
                <>
                  <Square className="h-2.5 w-2.5 fill-current" /> Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3 w-3" /> Speak Side
                </>
              )}
            </button>
          )}
          <span className="font-semibold text-emerald-400">
            {masteredIds.size}/{deck.length} Mastered
          </span>
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#262934]">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${Math.round((masteredIds.size / deck.length) * 100)}%` }}
        />
      </div>

      {/* Flip Card */}
      <button
        type="button"
        onClick={handleFlip}
        className="perspective-1000 group block w-full text-left focus:outline-none"
      >
        <div
          className={`transform-style-3d relative min-h-[260px] w-full rounded-2xl transition-transform duration-500 ${
            flipped ? 'rotate-y-180' : ''
          }`}
        >
          {/* Front */}
          <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#262934] bg-[#13151B] p-6 shadow-md sm:p-8">
            <div className="flex items-center justify-between">
              <span className="rounded-md border border-[#2E3556] bg-[#1D2136] px-2.5 py-1 text-[11px] font-semibold text-[#8E9BFF]">
                {current.tag}
              </span>
              <span className="text-xs text-zinc-500">
                Click or <kbd className="rounded border border-[#262934] bg-[#181B24] px-1.5 py-0.5 text-[10px] text-zinc-300">Space</kbd> to flip
              </span>
            </div>
            <p className="my-auto text-center font-display text-xl font-bold leading-snug text-zinc-100 sm:text-2xl">
              {current.front}
            </p>
            <div className="text-center text-xs font-medium text-zinc-500">Question Side · No Peeking</div>
          </div>

          {/* Back */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border-2 border-emerald-700/60 bg-[#121D1A] p-6 shadow-md sm:p-8">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                <Sparkles className="h-3 w-3" /> Answer Unlocked
              </span>
              <span className="text-xs text-zinc-400">Click to flip back</span>
            </div>
            <p className="my-auto text-center text-base font-medium leading-relaxed text-emerald-50 sm:text-lg">
              {current.back}
            </p>
            <div className="text-center text-xs font-medium text-emerald-400">Memory Check · Did You Cook?</div>
          </div>
        </div>
      </button>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleReviewAgain}
          className="inline-flex items-center gap-2 rounded-lg border border-[#262934] bg-[#181B24] px-5 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-[#202430]"
        >
          <RotateCcw className="h-4 w-4" /> Run It Back
        </button>
        <button
          type="button"
          onClick={() => void handleGotIt()}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
        >
          <Check className="h-4 w-4" /> Cooked It! (+15 XP)
        </button>
      </div>

      {masteredIds.size >= deck.length && onNextStage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-800/60 bg-emerald-950/40 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            All {deck.length} flashcards mastered! (20/20%)
          </div>
          <button
            type="button"
            onClick={onNextStage}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6D7BFF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B69F0]"
          >
            Next: Practice Quiz <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
