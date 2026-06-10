import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, CircleHelp, Settings, CheckCircle2, TrendingUp, Sparkles, Clock, Edit3, Check, X } from 'lucide-react';
import { formatCurrency } from '../utils/pdfGenerator';

interface TimerDashboardProps {
  hourlyRate: number;
  setHourlyRate: (rate: number) => void;
  onAddEntry: (entry: {
    description: string;
    startTime: string;
    endTime: string;
    durationSeconds: number;
    hourlyRate: number;
    earnings: number;
  }) => void;
  activeSession: { startTime: string; description: string; hourlyRate: number } | null;
  setActiveSession: (session: { startTime: string; description: string; hourlyRate: number } | null) => void;
}

export default function TimerDashboard({
  hourlyRate,
  setHourlyRate,
  onAddEntry,
  activeSession,
  setActiveSession,
}: TimerDashboardProps) {
  // Local state for the current user input before or during tracking
  const [description, setDescription] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [rateInput, setRateInput] = useState(hourlyRate.toString());

  // Forgot-to-start (Custom Start Time) State
  const [useCustomStartTime, setUseCustomStartTime] = useState(false);
  
  // Helper to format Date target to HH:MM string
  const getHHMM = (date: Date): string => {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  };

  const [customStartTime, setCustomStartTime] = useState(() => {
    const date = new Date();
    date.setHours(date.getHours() - 1); // default to 1 hour ago
    return getHHMM(date);
  });

  // Editing active running timer start time
  const [isEditingStartTime, setIsEditingStartTime] = useState(false);
  const [editingStartTimeValue, setEditingStartTimeValue] = useState('');
  
  // Timer interval ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Sync rateInput with prop if it changes externally
  useEffect(() => {
    setRateInput(hourlyRate.toString());
  }, [hourlyRate]);

  // Keep description synchronized with activeSession description if active
  useEffect(() => {
    if (activeSession) {
      setDescription(activeSession.description);
    }
  }, [activeSession]);

  // Handle timer progression
  useEffect(() => {
    if (activeSession) {
      const calculateElapsed = () => {
        const start = new Date(activeSession.startTime).getTime();
        const now = Date.now();
        const diff = Math.max(0, Math.floor((now - start) / 1000));
        setElapsedSeconds(diff);
      };

      // Run once immediately
      calculateElapsed();

      // Start interval
      timerRef.current = setInterval(calculateElapsed, 1000);
    } else {
      setElapsedSeconds(0);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [activeSession]);

  // Handle Start
  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    
    const validatedRate = parseFloat(rateInput) || 0;
    if (validatedRate <= 0) {
      alert('Bitte gib einen gültigen Stundenlohn ein (größer als 0).');
      return;
    }
    
    // Save hourlyRate global setting
    setHourlyRate(validatedRate);

    let startTimeISO = new Date().toISOString();

    if (useCustomStartTime && customStartTime) {
      const [hours, minutes] = customStartTime.split(':').map(Number);
      const now = new Date();
      const targetDate = new Date(now);
      targetDate.setHours(hours, minutes, 0, 0);

      // If the target time is in the future compared to now, user likely means it started yesterday late evening
      if (targetDate.getTime() > now.getTime()) {
        targetDate.setDate(targetDate.getDate() - 1);
      }
      startTimeISO = targetDate.toISOString();
    }

    const newSession = {
      startTime: startTimeISO,
      description: description.trim() || 'Allgemeine Tätigkeit',
      hourlyRate: validatedRate,
    };

    setActiveSession(newSession);
    setUseCustomStartTime(false); // reset toggle
  };

  // Turn on edit mode for active session's start time
  const handleStartEditingStartTime = () => {
    if (!activeSession) return;
    const date = new Date(activeSession.startTime);
    setEditingStartTimeValue(getHHMM(date));
    setIsEditingStartTime(true);
  };

  // Save the modified start time of active session
  const handleSaveStartTime = () => {
    if (!activeSession || !editingStartTimeValue) return;

    const [hours, minutes] = editingStartTimeValue.split(':').map(Number);
    const originalStartDate = new Date(activeSession.startTime);
    const targetDate = new Date(originalStartDate);
    targetDate.setHours(hours, minutes, 0, 0);

    const now = new Date();
    // If future, shift back by a day
    if (targetDate.getTime() > now.getTime()) {
      targetDate.setDate(targetDate.getDate() - 1);
    }

    setActiveSession({
      ...activeSession,
      startTime: targetDate.toISOString()
    });

    setIsEditingStartTime(false);
  };

  // Handle Stop
  const handleStop = () => {
    if (!activeSession) return;

    const endTime = new Date().toISOString();
    const durationSec = elapsedSeconds;
    
    // Minimum 3 seconds duration (discards accidental ultra-short tracks)
    if (durationSec < 3) {
      setActiveSession(null);
      setDescription('');
      setIsEditingStartTime(false);
      return;
    }

    const calculatedEarnings = (durationSec / 3600) * activeSession.hourlyRate;

    onAddEntry({
      description: activeSession.description || description.trim() || 'Allgemeine Tätigkeit',
      startTime: activeSession.startTime,
      endTime,
      durationSeconds: durationSec,
      hourlyRate: activeSession.hourlyRate,
      earnings: calculatedEarnings,
    });

    // Reset state
    setActiveSession(null);
    setDescription('');
    setIsEditingStartTime(false);
  };

  // Format Elapsed Time: HH:MM:SS
  const formatTimer = (totalSec: number): string => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  };

  // Live Earnings formula
  const liveEarningsVal = (elapsedSeconds / 3600) * (activeSession?.hourlyRate || hourlyRate);

  const formattedStartTimeLabel = activeSession 
    ? new Date(activeSession.startTime).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className="glass-card rounded-3xl p-6 md:p-8 shadow-xl" id="timer-dashboard-card">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        
        {/* Left column: Setup state when idle OR Status message when active */}
        <div className="flex-1 space-y-4">
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
              {activeSession ? (
                <span className="flex items-center gap-2 text-indigo-600 animate-fade-in font-extrabold">
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-600"></span>
                  </span>
                  Arbeitszeiterfassung läuft
                </span>
              ) : (
                <span className="font-extrabold text-slate-900">Neue Session Starten</span>
              )}
            </h2>
            <p className="text-xs text-slate-500">
              {activeSession 
                ? 'Deine Stunden werden in Echtzeit berechnet und lokal gespeichert.' 
                : 'Definiere dein Thema und starte den Timer für die automatische Abrechnung.'}
            </p>
          </div>
 
          <form onSubmit={handleStart} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              {/* Task description input */}
              <div className="md:col-span-7 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Thema / Woran arbeitest du?
                </label>
                <input
                  id="task-description-input"
                  type="text"
                  placeholder="z.B. Thema 1, Bugfix, Meetings..."
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    if (activeSession) {
                      // Live update description of running session
                      setActiveSession({
                        ...activeSession,
                        description: e.target.value
                      });
                    }
                  }}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-white/70 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition duration-150 text-slate-700 text-sm font-semibold"
                />
              </div>
 
              {/* Hourly wage setting */}
              <div className="md:col-span-3 space-y-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Stundenlohn (€/Std)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-[13px] text-slate-400 text-sm font-medium">€</span>
                  <input
                    id="hourly-wage-input"
                    type="number"
                    step="0.01"
                    min="1"
                    placeholder="25.00"
                    value={rateInput}
                    onChange={(e) => {
                      setRateInput(e.target.value);
                      if (!activeSession) {
                        const parsed = parseFloat(e.target.value) || 0;
                        setHourlyRate(parsed);
                      }
                    }}
                    disabled={!!activeSession}
                    className="w-full pl-8 pr-4 py-3 border border-slate-200 rounded-xl bg-white/70 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition duration-155 text-slate-700 text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>
 
              {/* Start Button if idle */}
              {!activeSession && (
                <div className="md:col-span-2">
                  <button
                    id="timer-start-button"
                    type="submit"
                    className="liquid-glass-btn liquid-glass-indigo w-full py-3 px-5 text-white font-bold rounded-xl shadow-md transition duration-150 text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play size={15} fill="currentColor" />
                    Starten
                  </button>
                </div>
              )}
            </div>
 
            {/* Custom past start time options (when idle) */}
            {!activeSession && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1" id="forgot-start-container">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-650 cursor-pointer select-none">
                  <input
                     id="forgot-start-checkbox"
                     type="checkbox"
                     checked={useCustomStartTime}
                     onChange={(e) => setUseCustomStartTime(e.target.checked)}
                     className="rounded border-slate-300 text-indigo-650 focus:ring-indigo-500 h-4 w-4"
                  />
                  Ich habe bereits früher angefangen (verpasster Start)
                </label>
 
                {useCustomStartTime && (
                  <div className="flex items-center gap-2 animate-fade-in" id="forgot-time-input-container">
                    <label className="text-xs text-slate-500 font-bold">Startzeit:</label>
                    <input
                      id="forgot-start-time-input"
                      type="time"
                      value={customStartTime}
                      onChange={(e) => setCustomStartTime(e.target.value)}
                      required
                      className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-extrabold text-indigo-900 focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 font-normal italic">
                      (Nachträglich ab heute {customStartTime} Uhr erfasst)
                    </span>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>
 
        {/* Right column: Running Timer Display with Stop Button & editing functionality */}
        {activeSession && (
          <div 
            id="running-timer-display"
            className="flex flex-col sm:flex-row items-center gap-6 p-6 bg-indigo-50/70 border border-indigo-200/40 backdrop-blur shadow-inner rounded-3xl min-w-full lg:min-w-[420px] justify-between self-stretch relative overflow-hidden"
          >
            {/* Glossy sheen for running session */}
            <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent pointer-events-none"></div>
            
            <div className="flex flex-col gap-2 flex-1 relative z-10">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-md animate-pulse shrink-0">
                  <Clock size={20} className="animate-spin duration-10000" />
                </div>
                <div className="space-y-0.5">
                  <span className="text-2xl font-mono font-black text-slate-930 tracking-tight block">
                    {formatTimer(elapsedSeconds)}
                  </span>
                  <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block flex items-center gap-1">
                    <TrendingUp size={11} />
                    Live Verdienst: {formatCurrency(liveEarningsVal)}
                  </span>
                </div>
              </div>
 
              {/* Editable Start Time section directly on running session */}
              <div className="text-[11px] text-slate-500 font-medium mt-1 flex items-center gap-1.5 flex-wrap">
                {isEditingStartTime ? (
                  <div className="flex items-center gap-1.5 bg-indigo-100/60 p-1.5 rounded-xl border border-indigo-200/50 animate-fade-in" id="running-start-edit-mode">
                    <span className="font-bold text-indigo-900">Startzeit:</span>
                    <input
                      id="running-start-time-input-field"
                      type="time"
                      value={editingStartTimeValue}
                      onChange={(e) => setEditingStartTimeValue(e.target.value)}
                      className="px-1.5 py-0.5 border border-indigo-200 bg-white rounded text-xs outline-none font-bold text-slate-800 w-20"
                    />
                    <button
                      id="save-running-start-time"
                      type="button"
                      onClick={handleSaveStartTime}
                      className="p-1 bg-indigo-600 text-white hover:bg-indigo-700 rounded transition cursor-pointer"
                      title="Änderung speichern"
                    >
                      <Check size={11} />
                    </button>
                    <button
                      id="cancel-running-start-time"
                      type="button"
                      onClick={() => setIsEditingStartTime(false)}
                      className="p-1 bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 rounded transition cursor-pointer"
                      title="Abbrechen"
                    >
                      <X size={11} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5" id="running-start-view-mode">
                    <span>Begonnen um: <strong className="text-slate-800">{formattedStartTimeLabel} Uhr</strong> (heute)</span>
                    <button
                      id="change-running-start-time"
                      type="button"
                      onClick={handleStartEditingStartTime}
                      className="text-indigo-650 hover:text-indigo-850 flex items-center gap-0.5 cursor-pointer hover:underline font-bold transition ml-0.5"
                      title="Startzeit nachträglich korrigieren"
                    >
                      <Edit3 size={11} />
                      Anpassen
                    </button>
                  </div>
                )}
              </div>
 
            </div>
 
            <button
              id="timer-stop-button"
              onClick={handleStop}
              className="liquid-glass-btn liquid-glass-rose w-full sm:w-auto py-3 px-6 text-white font-bold rounded-xl shadow-md transition duration-150 flex items-center justify-center gap-2 text-sm cursor-pointer self-center"
            >
              <Square size={15} fill="currentColor" />
              Stoppen
            </button>
          </div>
        )}
 
      </div>
    </div>
  );
}
