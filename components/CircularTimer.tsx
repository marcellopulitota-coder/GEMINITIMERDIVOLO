import React from 'react';
import type { TimerState } from '../types';

interface CircularTimerProps {
  timeLeft: number;
  totalTime: number;
  timerState: TimerState;
  isFlashing: boolean;
}

const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const CircularTimer: React.FC<CircularTimerProps> = ({ timeLeft, totalTime, timerState, isFlashing }) => {
  const radius = 120;
  const strokeWidth = 16;
  const normalizedRadius = radius - strokeWidth / 2;
  const circumference = normalizedRadius * 2 * Math.PI;

  const progress = totalTime > 0 ? timeLeft / totalTime : 0;
  const strokeDashoffset = circumference * (1 - progress);

  const getTextColor = () => {
    if (isFlashing) return 'text-yellow-400';
    if (timerState === 'running') return 'text-green-400';
    return 'text-white';
  };

  return (
    <div className="relative flex items-center justify-center w-72 h-72 md:w-80 md:h-80">
      <svg
        height={radius * 2}
        width={radius * 2}
        className="-rotate-90"
      >
        <circle
          stroke="#333"
          fill="transparent"
          strokeWidth={strokeWidth}
          r={normalizedRadius}
          cx={radius}
          cy={radius}
        />
        <circle
          stroke={isFlashing ? '#FACC15' : 'url(#gradient)'}
          fill="transparent"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          r={normalizedRadius}
          cx={radius}
          cy={radius}
          style={{ transition: 'stroke-dashoffset 0.5s linear, stroke 0.2s linear' }}
        />
        <defs>
            <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
        </defs>
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className={`text-6xl md:text-7xl font-mono font-bold tracking-wider transition-colors duration-200 ${getTextColor()}`}>
          {formatTime(timeLeft)}
        </span>
      </div>
    </div>
  );
};

export default CircularTimer;