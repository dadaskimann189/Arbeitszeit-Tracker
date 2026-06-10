import React from 'react';
import { TimeEntry } from '../types';
import { Clock, Euro, ClipboardCheck, TrendingUp } from 'lucide-react';
import { formatCurrency, formatHours } from '../utils/pdfGenerator';

interface StatsDashboardProps {
  entries: TimeEntry[];
}

export default function StatsDashboard({ entries }: StatsDashboardProps) {
  // Calculations
  const totalSeconds = entries.reduce((sum, e) => sum + e.durationSeconds, 0);
  const totalHours = totalSeconds / 3600;
  const totalEarnings = entries.reduce((sum, e) => sum + e.earnings, 0);
  
  // Calculate average hourly wage weighted by duration
  const averageHourlyWage = totalHours > 0
    ? totalEarnings / totalHours
    : 0;

  const totalSessions = entries.length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-5" id="stats-container">
      {/* Total Earnings Card */}
      <div 
        id="stat-earnings"
        className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 to-slate-950 text-white p-6 shadow-xl transition-all hover:-translate-y-1 duration-300 border border-indigo-500/30"
      >
        {/* Soft radial glow reflecting light */}
        <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/10 to-transparent pointer-events-none rounded-t-3xl"></div>
        <div className="flex justify-between items-start relative z-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-300">Verdienst Gesamt</p>
            <h3 className="text-3xl font-extrabold tracking-tight mt-1 font-sans">
              {formatCurrency(totalEarnings)}
            </h3>
          </div>
          <div className="p-3 bg-white/10 backdrop-blur-md text-emerald-400 rounded-2xl border border-white/20 shadow-inner">
            <Euro size={20} />
          </div>
        </div>
        <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-4 translate-y-4">
          <Euro size={120} />
        </div>
      </div>

      {/* Total Hours Card */}
      <div 
        id="stat-hours"
        className="glass-card rounded-3xl p-6 shadow-xl transition-all hover:-translate-y-1 duration-300"
      >
        <div className="flex justify-between items-start relative z-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Arbeitszeit Gesamt</p>
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-950 mt-1 font-sans">
              {formatHours(totalSeconds)}
            </h3>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-2xl border border-white shadow-inner">
            <Clock size={20} />
          </div>
        </div>
        <div className="absolute right-0 bottom-0 opacity-5 pointer-events-none translate-x-4 translate-y-4">
          <Clock size={120} />
        </div>
      </div>

      {/* Average Hourly Wage Card */}
      <div 
        id="stat-avg-wage"
        className="glass-card rounded-3xl p-6 shadow-xl transition-all hover:-translate-y-1 duration-300"
      >
        <div className="flex justify-between items-start relative z-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Ø Stundenlohn</p>
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-950 mt-1 font-sans">
              {formatCurrency(averageHourlyWage)}
            </h3>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-650 rounded-2xl border border-white shadow-inner">
            <TrendingUp size={20} />
          </div>
        </div>
        <div className="absolute right-0 bottom-0 opacity-5 pointer-events-none translate-x-4 translate-y-4">
          <TrendingUp size={120} />
        </div>
      </div>

      {/* Total Sessions Card */}
      <div 
        id="stat-sessions"
        className="glass-card rounded-3xl p-6 shadow-xl transition-all hover:-translate-y-1 duration-300"
      >
        <div className="flex justify-between items-start relative z-10">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Einträge</p>
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-950 mt-1 font-sans">
              {totalSessions}
            </h3>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-550 rounded-2xl border border-white shadow-inner">
            <ClipboardCheck size={20} />
          </div>
        </div>
        <div className="absolute right-0 bottom-0 opacity-5 pointer-events-none translate-x-4 translate-y-4">
          <ClipboardCheck size={120} />
        </div>
      </div>
    </div>
  );
}
