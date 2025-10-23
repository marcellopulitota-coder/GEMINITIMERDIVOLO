import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { TimerState } from './types';
import CircularTimer from './components/CircularTimer';
import { audioService } from './services/audioService';

const App: React.FC = () => {
    const [minutesInput, setMinutesInput] = useState<string>('5');
    const [timeLeft, setTimeLeft] = useState<number>(0);
    const [totalTime, setTotalTime] = useState<number>(0);
    const [timerState, setTimerState] = useState<TimerState>('idle');
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [isFlashing, setIsFlashing] = useState<boolean>(false);

    const timerIntervalRef = useRef<number | null>(null);
    const alarmTimeoutRef = useRef<number | null>(null);
    const flashIntervalRef = useRef<number | null>(null);
    
    const cleanupIntervals = useCallback(() => {
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        if (alarmTimeoutRef.current) clearTimeout(alarmTimeoutRef.current);
        if (flashIntervalRef.current) clearInterval(flashIntervalRef.current);
        timerIntervalRef.current = null;
        alarmTimeoutRef.current = null;
        flashIntervalRef.current = null;
        setIsFlashing(false);
    }, []);

    const handleStart = useCallback(async () => {
        const minutes = parseInt(minutesInput, 10);
        if (isNaN(minutes) || minutes <= 0) {
            alert("Per favore, inserisci un numero di minuti valido.");
            return;
        }

        cleanupIntervals();
        setIsProcessing(true);
        try {
            await audioService.generateAndPlaySpeech("Timer avviato");
            const totalSeconds = minutes * 60;
            setTotalTime(totalSeconds);
            setTimeLeft(totalSeconds);
            setTimerState('running');
        } catch (error) {
            console.error("Failed to start timer audio", error);
        } finally {
            setIsProcessing(false);
        }
    }, [minutesInput, cleanupIntervals]);
    
    const handleReset = useCallback(() => {
        cleanupIntervals();
        audioService.stopCurrentSpeech(); // Stop any active alarm sound
        setTimerState('idle');
        setTimeLeft(0);
        setTotalTime(0);
    }, [cleanupIntervals]);
    
    useEffect(() => {
        if (timerState === 'running') {
            timerIntervalRef.current = window.setInterval(() => {
                setTimeLeft(prev => {
                    const newTimeLeft = prev - 1;
                    
                    if (newTimeLeft > 0 && newTimeLeft <= 10) {
                        audioService.playBeep();
                    }

                    if (newTimeLeft <= 0) {
                        cleanupIntervals();
                        setTimerState('finished');
                        return 0;
                    }

                    if (newTimeLeft > 0 && newTimeLeft % 60 === 0) {
                        const minutesRemaining = newTimeLeft / 60;
                        const message = minutesRemaining > 1 
                            ? `Mancano ${minutesRemaining} minuti`
                            : 'Manca un minuto';
                        audioService.generateAndPlaySpeech(message);
                    }
                    return newTimeLeft;
                });
            }, 1000);
        }

        return () => {
            if (timerIntervalRef.current) {
                clearInterval(timerIntervalRef.current);
            }
        };
    }, [timerState, cleanupIntervals]);

    useEffect(() => {
        if (timerState === 'finished') {
            let isCancelled = false;

            const playAlarmLoop = async () => {
                if (isCancelled) return;

                try {
                    await audioService.generateAndPlaySpeech("Marcello, il tempo di volo è scaduto e devi atterrare quanto prima");
                    if (!isCancelled) {
                        alarmTimeoutRef.current = window.setTimeout(playAlarmLoop, 10000);
                    }
                } catch (error) {
                    if (!isCancelled) {
                        console.error("Error in alarm loop:", error);
                        // Optionally retry after a delay
                        alarmTimeoutRef.current = window.setTimeout(playAlarmLoop, 10000);
                    }
                }
            };
            
            playAlarmLoop();
            
            flashIntervalRef.current = window.setInterval(() => {
                setIsFlashing(prev => !prev);
            }, 500);
        
            return () => {
                isCancelled = true;
                cleanupIntervals();
                audioService.stopCurrentSpeech();
            };
        }
    }, [timerState, cleanupIntervals]);

    const renderControls = () => {
        switch (timerState) {
            case 'running':
                return (
                    <button
                        onClick={handleReset}
                        className="w-full bg-red-500 hover:bg-red-600 text-white font-bold py-4 px-4 rounded-lg text-xl transition-colors focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-opacity-75"
                    >
                        RESET
                    </button>
                );
            case 'finished':
                return (
                    <button
                        onClick={handleReset}
                        className="w-full bg-blue-500 hover:bg-blue-600 text-white font-bold py-4 px-4 rounded-lg text-xl transition-colors focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-opacity-75"
                    >
                        HO CAPITO
                    </button>
                );
            case 'idle':
            default:
                return (
                    <div className="w-full flex flex-col space-y-4">
                        <div className="flex items-center bg-gray-800 rounded-lg p-2">
                            <input
                                type="number"
                                value={minutesInput}
                                onChange={(e) => setMinutesInput(e.target.value)}
                                className="w-full bg-transparent text-white text-center text-2xl font-mono focus:outline-none appearance-none"
                                placeholder="Minuti"
                                min="1"
                            />
                            <span className="text-gray-400 text-xl font-semibold pr-2">min</span>
                        </div>
                        <button
                            onClick={handleStart}
                            disabled={isProcessing}
                            className="w-full bg-green-500 hover:bg-green-600 text-white font-bold py-4 px-4 rounded-lg text-xl transition-colors disabled:bg-gray-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-opacity-75"
                        >
                            {isProcessing ? 'AVVIO...' : 'AVVIA'}
                        </button>
                    </div>
                );
        }
    };

    return (
        <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4 antialiased">
            <div className="w-full max-w-sm mx-auto bg-black rounded-3xl shadow-2xl shadow-blue-500/20 p-6 flex flex-col items-center justify-between border-2 border-gray-700" style={{ height: '80vh', minHeight: '600px' }}>
                <header className="w-full text-center">
                    <h1 className="text-3xl font-bold tracking-wider text-blue-400">TIMER di VOLO</h1>
                </header>
                
                <main className="flex-grow flex items-center justify-center">
                    <CircularTimer 
                        timeLeft={timerState === 'idle' ? (parseInt(minutesInput, 10) || 0) * 60 : timeLeft} 
                        totalTime={totalTime > 0 ? totalTime : (parseInt(minutesInput, 10) || 0) * 60}
                        timerState={timerState}
                        isFlashing={timerState === 'finished' && isFlashing} 
                    />
                </main>

                <footer className="w-full pt-4">
                    {renderControls()}
                </footer>
            </div>
        </div>
    );
};

export default App;