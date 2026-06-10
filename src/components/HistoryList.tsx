import React, { useState } from 'react';
import { TimeEntry } from '../types';
import { 
  Trash2, Edit3, Check, X, PlusCircle, Calendar, 
  Clock, Euro, Copy, ClipboardCheck, ArrowUpDown, Play
} from 'lucide-react';
import { formatCurrency, formatHours } from '../utils/pdfGenerator';

interface HistoryListProps {
  entries: TimeEntry[];
  onDeleteEntry: (id: string) => void;
  onUpdateEntry: (id: string, updatedFields: Partial<TimeEntry>) => void;
  onAddManualEntry: (entry: Omit<TimeEntry, 'id'>) => void;
  defaultHourlyRate: number;
  onContinueTheme: (description: string, rate: number) => void;
}

export default function HistoryList({
  entries,
  onDeleteEntry,
  onUpdateEntry,
  onAddManualEntry,
  defaultHourlyRate,
  onContinueTheme,
}: HistoryListProps) {
  // Manual Entry Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [manualDesc, setManualDesc] = useState('');
  const [manualDate, setManualDate] = useState(new Date().toISOString().substring(0, 10));
  const [manualStartTime, setManualStartTime] = useState('09:00');
  const [manualEndTime, setManualEndTime] = useState('17:00');
  const [manualRate, setManualRate] = useState(defaultHourlyRate.toString());

  // Inline Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDesc, setEditingDesc] = useState('');
  const [editingRate, setEditingRate] = useState('');
  const [editingDurationStr, setEditingDurationStr] = useState(''); // in hours

  // Copy Feedback State
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  // Sorting
  const [sortBy, setSortBy] = useState<'date' | 'earnings'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Delete Confirmation State
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Manual Add submit handler
  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualDesc.trim()) {
      alert('Bitte gib eine Beschreibung der Tätigkeit an.');
      return;
    }

    const rate = parseFloat(manualRate) || 0;
    if (rate <= 0) {
      alert('Bitte gib einen gültigen Stundenlohn ein.');
      return;
    }

    // Build start and end dates
    const startISO = `${manualDate}T${manualStartTime}:00`;
    const endISO = `${manualDate}T${manualEndTime}:00`;
    
    const startMs = new Date(startISO).getTime();
    let endMs = new Date(endISO).getTime();

    if (isNaN(startMs) || isNaN(endMs)) {
      alert('Geben Sie ein gültiges Datum und gültige Uhrzeiten ein.');
      return;
    }

    // If end is before start, assume it's next day (night shift) or incorrect
    if (endMs <= startMs) {
      endMs += 24 * 60 * 60 * 1000; // Shift end by 1 day
    }

    const durationSeconds = (endMs - startMs) / 1000;
    const earnings = (durationSeconds / 3600) * rate;

    onAddManualEntry({
      description: manualDesc.trim(),
      startTime: new Date(startMs).toISOString(),
      endTime: new Date(endMs).toISOString(),
      durationSeconds,
      hourlyRate: rate,
      earnings,
    });

    // Reset Form
    setManualDesc('');
    setShowAddForm(false);
  };

  // Turn on edit mode for raw
  const startEditing = (entry: TimeEntry) => {
    setEditingId(entry.id);
    setEditingDesc(entry.description);
    setEditingRate(entry.hourlyRate.toString());
    setEditingDurationStr((entry.durationSeconds / 3600).toFixed(2));
  };

  // Save inline edits
  const saveEdits = (id: string) => {
    const rate = parseFloat(editingRate) || 0;
    const hours = parseFloat(editingDurationStr) || 0;

    if (rate < 0 || hours <= 0) {
      alert('Bitte gib einen gültigen Stundenlohn und eine positive Dauer an.');
      return;
    }

    const durationSeconds = Math.round(hours * 3600);
    const earnings = hours * rate;

    onUpdateEntry(id, {
      description: editingDesc.trim() || 'Allgemeine Tätigkeit',
      hourlyRate: rate,
      durationSeconds,
      earnings,
    });

    setEditingId(null);
  };

  // Toggle order
  const toggleSort = (field: 'date' | 'earnings') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  // Process and sort entries
  const sortedEntries = [...entries].sort((a, b) => {
    let comparison = 0;
    if (sortBy === 'date') {
      comparison = new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
    } else {
      comparison = a.earnings - b.earnings;
    }
    return sortOrder === 'desc' ? -comparison : comparison;
  });

  // Copy entry format to clipboard
  const copySingleToClipboard = (entry: TimeEntry, index: number) => {
    const dateFormatted = new Date(entry.startTime).toLocaleDateString('de-DE');
    const hoursFormatted = (entry.durationSeconds / 3600).toFixed(2).replace('.', ',');
    const earningsFormatted = formatCurrency(entry.earnings);
    
    const text = `Bericht vom ${dateFormatted}:
Tätigkeit: ${entry.description}
Arbeitszeit: ${hoursFormatted} Stunden (Stundenlohn: ${formatCurrency(entry.hourlyRate)})
Verdienst: ${earningsFormatted}`;

    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // Copy entire list in clean human readable format
  const copyAllToClipboard = () => {
    if (entries.length === 0) return;

    let text = `ARBEITSBERICHT GANZER ZEITRAUM\n`;
    text += `===================================\n\n`;

    let totalHrs = 0;
    let totalEarned = 0;

    // Group by date or print individually
    sortedEntries.forEach((e) => {
      const dateFormatted = new Date(e.startTime).toLocaleDateString('de-DE');
      const hrs = e.durationSeconds / 3600;
      totalHrs += hrs;
      totalEarned += e.earnings;

      text += `Datum: ${dateFormatted}\n`;
      text += `Tätigkeit: ${e.description}\n`;
      text += `Dauer: ${hrs.toFixed(1).replace('.', ',')} Std. @ ${formatCurrency(e.hourlyRate)}/Std.\n`;
      text += `Verdienst: ${formatCurrency(e.earnings)}\n`;
      text += `-----------------------------------\n`;
    });

    text += `\nZUSAMMENFASSUNG:\n`;
    text += `Arbeitsstunden gesamt: ${totalHrs.toFixed(2).replace('.', ',')} Stunden\n`;
    text += `Betrag gesamt: ${formatCurrency(totalEarned)}`;

    navigator.clipboard.writeText(text);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  return (
    <div className="space-y-6" id="history-section">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">Erfasste Arbeitszeiten</h2>
          <p className="text-sm text-slate-500 mt-1">Hier kannst du deine Tätigkeiten einsehen, bearbeiten und für deinen Chef kopieren.</p>
        </div>

        <div className="flex items-center gap-2">
          {entries.length > 0 && (
            <button
              id="copy-all-btn"
              onClick={copyAllToClipboard}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
              title="Kopiert alle angezeigten Einträge in einer schönen Liste"
            >
              {copiedAll ? <ClipboardCheck size={14} className="text-emerald-600" /> : <Copy size={14} />}
              {copiedAll ? 'Bericht kopiert!' : 'Alles kopieren'}
            </button>
          )}

          <button
            id="toggle-add-form-btn"
            onClick={() => setShowAddForm(!showAddForm)}
            className="liquid-glass-btn liquid-glass-indigo px-4 py-2 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <PlusCircle size={14} />
            Eintrag hinzufügen
          </button>
        </div>
      </div>

      {/* Manual Entry Expansion Panel */}
      {showAddForm && (
        <form 
          id="manual-entry-form"
          onSubmit={handleAddManual}
          className="glass-card p-5 rounded-3xl space-y-4 animate-fade-in shadow-xl"
        >
          <div className="flex justify-between items-center pb-2 border-b border-slate-200/50">
            <h3 className="text-xs font-extrabold text-indigo-900 flex items-center gap-1.5 uppercase tracking-wider">
              <Calendar size={15} />
              Arbeitszeit manuell nachtragen
            </h3>
            <button 
              type="button" 
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Description */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Thema / Tätigkeit</label>
              <input
                id="manual-input-desc"
                type="text"
                required
                placeholder="Thema 1, Kundensupport, Refactoring..."
                value={manualDesc}
                onChange={(e) => setManualDesc(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white/75 font-semibold focus:bg-white"
              />
            </div>

            {/* Date */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Datum</label>
              <input
                id="manual-input-date"
                type="date"
                required
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white/75 font-bold text-slate-800 focus:bg-white"
              />
            </div>

            {/* Time range: Start/End */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Uhrzeit (Von - Bis)</label>
              <div className="flex items-center gap-2">
                <input
                  id="manual-input-start"
                  type="time"
                  required
                  value={manualStartTime}
                  onChange={(e) => setManualStartTime(e.target.value)}
                  className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs bg-white/75 font-bold text-slate-800 focus:bg-white"
                />
                <span className="text-slate-400 text-xs">bis</span>
                <input
                  id="manual-input-end"
                  type="time"
                  required
                  value={manualEndTime}
                  onChange={(e) => setManualEndTime(e.target.value)}
                  className="w-full px-2 py-2 border border-slate-200 rounded-xl text-xs bg-white/75 font-bold text-slate-800 focus:bg-white"
                />
              </div>
            </div>

            {/* Wage rate */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Stundenlohn (€/Std)</label>
              <input
                id="manual-input-rate"
                type="number"
                step="0.01"
                required
                value={manualRate}
                onChange={(e) => setManualRate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white/75 font-bold text-indigo-900 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer active:scale-95 transition"
            >
              Abbrechen
            </button>
            <button
              id="manual-add-submit"
              type="submit"
              className="liquid-glass-btn liquid-glass-indigo px-4 py-2 text-white font-bold rounded-xl text-xs cursor-pointer"
            >
              Eintrag Speichern
            </button>
          </div>
        </form>
      )}

      {/* Overview list */}
      {entries.length === 0 ? (
        <div id="empty-history" className="glass-card rounded-2xl p-12 text-center text-slate-500 shadow-xl">
          <Clock className="mx-auto text-indigo-300 stroke-1 mb-3" size={42} />
          <p className="font-extrabold text-slate-800 text-sm">Noch keine Stunden erfasst</p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Starte den Live-Timer auf dem Dashboard oder trage Zeiten manuell über den oberen Button nach, um deinen ersten Bericht zu erstellen.
          </p>
        </div>
      ) : (
        <div className="glass-card rounded-3xl overflow-hidden shadow-xl" id="history-table-container">
          {/* Header sorting controls */}
          <div className="flex items-center justify-between px-5 py-3.5 bg-white/20 border-b border-slate-200/50 text-slate-700 text-xs font-semibold select-none">
            <span>{entries.length} Einträge vorhanden</span>
            <div className="flex items-center gap-4">
              <button
                onClick={() => toggleSort('date')}
                className="flex items-center gap-1 hover:text-indigo-650 transition cursor-pointer"
              >
                Datum
                <ArrowUpDown size={12} className={sortBy === 'date' ? 'text-indigo-650' : 'text-slate-400'} />
              </button>
              <button
                onClick={() => toggleSort('earnings')}
                className="flex items-center gap-1 hover:text-indigo-650 transition cursor-pointer"
              >
                Verdienst
                <ArrowUpDown size={12} className={sortBy === 'earnings' ? 'text-indigo-650' : 'text-slate-400'} />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {sortedEntries.map((entry, idx) => {
              const isEditing = editingId === entry.id;
              const startDate = new Date(entry.startTime);
              const endDate = new Date(entry.endTime);

              return (
                <div 
                  key={entry.id} 
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 transition duration-150"
                  id={`entry-row-${entry.id}`}
                >
                  
                  {/* Left Column: Date & Description info */}
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {/* Date Badge */}
                      <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold font-sans flex items-center gap-1 border border-slate-150">
                        <Calendar size={11} className="text-slate-500" />
                        {startDate.toLocaleDateString('de-DE', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric'
                        })}
                      </span>

                      {/* Time period badge */}
                      <span className="text-xs text-slate-400 flex items-center gap-1 font-medium bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                        <Clock size={11} />
                        {startDate.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} - {endDate.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    {/* Description - Edit / Display mode */}
                    {isEditing ? (
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase font-bold text-slate-400 block">Tätigkeit bearbeiten</label>
                        <input
                          id={`edit-desc-${entry.id}`}
                          type="text"
                          value={editingDesc}
                          onChange={(e) => setEditingDesc(e.target.value)}
                          className="w-full px-3 py-1.5 border border-indigo-200 rounded-lg text-sm bg-white focus:ring-2 focus:ring-indigo-500 max-w-lg outline-none font-medium text-slate-700"
                        />
                      </div>
                    ) : (
                      <p className="text-sm font-semibold text-slate-750 line-clamp-2">
                        {entry.description || 'Keine Beschreibung angegeben'}
                      </p>
                    )}
                  </div>

                  {/* Middle Column: Metric fields (Duration, Hourly Rate, Earned Outcome) */}
                  <div className="flex flex-wrap items-center gap-5 sm:gap-8 min-w-max md:justify-end">
                    
                    {/* Time Duration widget */}
                    <div className="text-left md:text-right">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Arbeitszeit</span>
                      {isEditing ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <input
                            id={`edit-dur-${entry.id}`}
                            type="number"
                            step="0.01"
                            value={editingDurationStr}
                            onChange={(e) => setEditingDurationStr(e.target.value)}
                            className="w-16 px-1.5 py-0.5 border border-slate-300 rounded text-center text-xs outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                          />
                          <span className="text-xs text-slate-500">Std.</span>
                        </div>
                      ) : (
                        <span className="text-sm font-bold text-slate-800 font-sans">
                          {formatHours(entry.durationSeconds)}
                        </span>
                      )}
                    </div>

                    {/* Rate widget */}
                    <div className="text-left md:text-right">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Stundenlohn</span>
                      {isEditing ? (
                        <div className="flex items-center gap-1 mt-0.5">
                          <input
                            id={`edit-rate-${entry.id}`}
                            type="number"
                            step="0.01"
                            value={editingRate}
                            onChange={(e) => setEditingRate(e.target.value)}
                            className="w-16 px-1.5 py-0.5 border border-slate-300 rounded text-center text-xs outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                          />
                          <span className="text-xs text-slate-500">€</span>
                        </div>
                      ) : (
                        <span className="text-sm font-medium text-slate-500">
                          {formatCurrency(entry.hourlyRate)}/Std.
                        </span>
                      )}
                    </div>

                    {/* Earning Outcome column */}
                    <div className="text-left md:text-right min-w-[70px]">
                      <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">Verdienst</span>
                      <span className="text-sm font-bold text-slate-900 font-sans block mt-0.5 bg-slate-100/50 px-2 py-0.5 rounded text-emerald-700">
                        {isEditing 
                          ? formatCurrency((parseFloat(editingDurationStr) || 0) * (parseFloat(editingRate) || 0))
                          : formatCurrency(entry.earnings)
                        }
                      </span>
                    </div>

                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex items-center gap-1.5 self-end md:self-center">
                    {isEditing ? (
                      <>
                        <button
                          id={`save-edit-btn-${entry.id}`}
                          onClick={() => saveEdits(entry.id)}
                          className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 rounded-lg cursor-pointer"
                          title="Speichern"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          id={`cancel-edit-btn-${entry.id}`}
                          onClick={() => setEditingId(null)}
                          className="p-1.5 bg-slate-100 text-slate-500 hover:bg-slate-200 rounded-lg cursor-pointer"
                          title="Abbrechen"
                        >
                          <X size={16} />
                        </button>
                      </>
                    ) : deleteConfirmId === entry.id ? (
                      <div className="flex items-center gap-1.5 bg-red-50 border border-red-100 py-1 px-2.5 rounded-xl text-xs font-semibold animate-fade-in" id={`delete-confirm-${entry.id}`}>
                        <span className="text-red-700 mr-1">Löschen?</span>
                        <button
                          id={`confirm-delete-btn-${entry.id}`}
                          onClick={() => {
                            onDeleteEntry(entry.id);
                            setDeleteConfirmId(null);
                          }}
                          className="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded-lg transition cursor-pointer font-bold"
                        >
                          Ja
                        </button>
                        <button
                          id={`cancel-delete-btn-${entry.id}`}
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition cursor-pointer font-bold"
                        >
                          Nein
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          id={`continue-theme-btn-${entry.id}`}
                          onClick={() => onContinueTheme(entry.description, entry.hourlyRate)}
                          className="px-2.5 py-1 text-indigo-600 hover:bg-indigo-50 border border-indigo-150 rounded-lg cursor-pointer transition flex items-center gap-1 text-xs font-semibold"
                          title="An dieser Tätigkeit weiterarbeiten (Timer starten)"
                        >
                          <Play size={12} fill="currentColor" />
                          <span>Weiterarbeiten</span>
                        </button>
                        <button
                          id={`copy-single-btn-${entry.id}`}
                          onClick={() => copySingleToClipboard(entry, idx)}
                          className="p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 rounded-lg cursor-pointer transition"
                          title="Kopieren für Chef"
                        >
                          {copiedIndex === idx ? (
                            <ClipboardCheck size={16} className="text-emerald-600 animate-pulse" />
                          ) : (
                            <Copy size={16} />
                          )}
                        </button>
                        <button
                          id={`edit-entry-btn-${entry.id}`}
                          onClick={() => startEditing(entry)}
                          className="p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 rounded-lg cursor-pointer transition"
                          title="Eintrag bearbeiten"
                        >
                          <Edit3 size={16} />
                        </button>
                        <button
                          id={`delete-entry-btn-${entry.id}`}
                          onClick={() => setDeleteConfirmId(entry.id)}
                          className="p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 rounded-lg cursor-pointer transition"
                          title="Eintrag löschen"
                        >
                          <Trash2 size={16} />
                        </button>
                      </>
                    )}
                  </div>

                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
