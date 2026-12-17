import React, { useState, useEffect } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

type BreathPhase = 'Inhale' | 'Hold (Full)' | 'Exhale' | 'Hold (Empty)';

export const InteractiveBreathworkPacer: React.FC = () => {
  const [isActive, setIsActive] = useState<boolean>(false);
  const [phaseIndex, setPhaseIndex] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(4);
  const [cyclesCompleted, setCyclesCompleted] = useState<number>(0);

  const PHASES: { name: BreathPhase; duration: number; tip: string }[] = [
    { name: 'Inhale', duration: 4, tip: 'Breathe in slowly through your nose. Expand diaphragm.' },
    { name: 'Hold (Full)', duration: 4, tip: 'Gently suspend breath. Keep chest relaxed and shoulders soft.' },
    { name: 'Exhale', duration: 4, tip: 'Smoothly release air through slightly parted lips. Feel tension drop.' },
    { name: 'Hold (Empty)', duration: 4, tip: 'Stillness. Stimulates the vagal brake to lower heart rate.' }
  ];

  const currentPhase = PHASES[phaseIndex];

  useEffect(() => {
    let timer: any;
    if (isActive) {
      timer = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) {
            setPhaseIndex(pIndex => {
              const nextIndex = (pIndex + 1) % PHASES.length;
              if (nextIndex === 0) {
                setCyclesCompleted(c => c + 1);
              }
              return nextIndex;
            });
            return PHASES[(phaseIndex + 1) % PHASES.length].duration;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isActive, phaseIndex]);

  const handleReset = () => {
    setIsActive(false);
    setPhaseIndex(0);
    setSecondsLeft(4);
    setCyclesCompleted(0);
  };

  // Grow on the inhale, stay full, shrink on the exhale, stay empty
  const isExpanded = isActive && (currentPhase.name === 'Inhale' || currentPhase.name === 'Hold (Full)');
  const scale = !isActive ? 'scale-100' : isExpanded ? 'scale-125' : 'scale-90';

  return (
    <div className="bg-sky rounded-[28px] sm:rounded-[36px] p-6 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
      <div className="min-w-0">
        <h2 className="h-section">Try 1-minute box breathing right now</h2>
        <p className="lead mt-4">
          Box Breathing (4-4-4-4) is clinically proven to stimulate the parasympathetic vagal brake, reducing stress hormones (cortisol) and blunting post-meal glucose spikes within 5 minutes.
        </p>

        <div className="grid grid-cols-2 gap-5 mt-7 pt-6 border-t border-[#CFDFF7]">
          <div>
            <div className="text-[26px] font-bold tracking-[-0.03em]">+38%</div>
            <div className="text-sm text-body">HRV coherence balance</div>
          </div>
          <div>
            <div className="text-[26px] font-bold tracking-[-0.03em]">{cyclesCompleted}</div>
            <div className="text-sm text-body">Rounds done</div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 mt-7">
          <button type="button" onClick={() => setIsActive(!isActive)} className="btn btn-primary">
            {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
            <span>{isActive ? 'Pause Pacer' : 'Start 1-Minute Session'}</span>
          </button>
          <button type="button" onClick={handleReset} className="btn btn-light w-12 !px-0" title="Reset Pacer" aria-label="Reset pacer">
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center min-w-0 py-6">
        <div className="relative flex items-center justify-center w-56 h-56 sm:w-72 sm:h-72">
          <div className={`absolute inset-0 rounded-full bg-white/50 transition-transform duration-[4000ms] ease-in-out ${scale}`} />
          <div className={`absolute inset-[14%] rounded-full bg-white/80 transition-transform duration-[4000ms] ease-in-out ${scale}`} />
          <div className={`absolute inset-[28%] rounded-full bg-blue-600 transition-transform duration-[4000ms] ease-in-out ${scale}`} />
          <div className="relative text-center text-white" aria-live="off">
            <div className="text-3xl font-bold tracking-tight leading-none">{secondsLeft}s</div>
            <div className="text-xs font-semibold mt-1.5">{currentPhase.name}</div>
          </div>
        </div>
        <p className="text-[15px] text-body text-center mt-12 max-w-xs min-h-[48px]">{currentPhase.tip}</p>
      </div>
    </div>
  );
};
