import React, { useState, useEffect } from 'react';
import { TimeEntry, InvoiceConfig } from '../types';
import { generateInvoicePDF, formatCurrency, formatHours, formatDateGerman } from '../utils/pdfGenerator';
import { 
  FileText, Download, Calendar, User, Building, 
  Settings, Layers, AlertCircle, FileSpreadsheet, Eye 
} from 'lucide-react';

interface InvoiceCreatorProps {
  entries: TimeEntry[];
  invoiceConfig: InvoiceConfig | null;
  onUpdateInvoiceConfig: (config: InvoiceConfig) => void;
}

export default function InvoiceCreator({ entries, invoiceConfig, onUpdateInvoiceConfig }: InvoiceCreatorProps) {
  // Try to load any saved billing config from props, or localStorage, or assign defaults
  const [config, setConfig] = useState<InvoiceConfig>(() => {
    if (invoiceConfig) {
      return invoiceConfig;
    }
    try {
      const saved = localStorage.getItem('invoice_profile_config');
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to parse billing config', e);
    }

    // Default dates: First to of current month
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const firstDay = `${year}-${month}-01`;
    
    // Get last day of month
    const lastDayNum = new Date(year, today.getMonth() + 1, 0).getDate();
    const lastDay = `${year}-${month}-${String(lastDayNum).padStart(2, '0')}`;

    return {
      myName: 'Max Mustermann',
      myAddress: 'Musterstraße 12, 12345 Musterstadt',
      myEmail: 'max.mustermann@email.de',
      clientName: 'Muster-Chef & Co. KG',
      clientAddress: 'Hauptstraße 100\n10001 Berlin',
      invoiceNumber: `RE-${year}-${String(today.getMonth() + 1).padStart(2, '0')}01`,
      taxRate: 0, // No tax default (e.g. Kleinunternehmer)
      dateFrom: firstDay,
      dateTo: lastDay,
    };
  });

  // Sync state with incoming cloud config props if it loads later
  useEffect(() => {
    if (invoiceConfig) {
      setConfig(invoiceConfig);
    }
  }, [invoiceConfig]);

  // Track settings sync with localStorage and bubble up to parent (Firestore)
  useEffect(() => {
    localStorage.setItem('invoice_profile_config', JSON.stringify(config));
    onUpdateInvoiceConfig(config);
  }, [config, onUpdateInvoiceConfig]);

  // Form input handlers
  const handleChange = (field: keyof InvoiceConfig, value: any) => {
    setConfig(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Filter entries based on selected dates (using entry.startTime)
  const filteredEntries = entries.filter(e => {
    const entryDate = e.startTime.substring(0, 10); // "YYYY-MM-DD"
    return entryDate >= config.dateFrom && entryDate <= config.dateTo;
  });

  // Aggregate filtered entries by Description (Theme/Thema) as requested
  const aggregatedData: { [key: string]: { seconds: number; earnings: number; rate: number } } = {};
  filteredEntries.forEach(e => {
    const desc = e.description.trim() || 'Allgemeine Tätigkeit';
    if (!aggregatedData[desc]) {
      aggregatedData[desc] = { seconds: 0, earnings: 0, rate: e.hourlyRate };
    }
    aggregatedData[desc].seconds += e.durationSeconds;
    aggregatedData[desc].earnings += e.earnings;
  });

  // Summary Math
  const netSum = filteredEntries.reduce((s, e) => s + e.earnings, 0);
  const totalSecondsNum = filteredEntries.reduce((s, e) => s + e.durationSeconds, 0);
  const taxAmount = (netSum * config.taxRate) / 100;
  const grossSum = netSum + taxAmount;

  // Triggers PDF download
  const handleDownload = () => {
    if (filteredEntries.length === 0) {
      alert('Im ausgewählten Zeitraum liegen keine erfassten Stunden vor. Bitte passe den Zeitraum an.');
      return;
    }
    generateInvoicePDF(filteredEntries, config);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="invoice-creator-container">
      
      {/* Configuration Column (Left) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm space-y-5">
          <h2 className="text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Settings size={18} className="text-indigo-600" />
            Rechnungseinstellungen
          </h2>

          {/* Date Picker Range */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-3">
            <h3 className="text-xs font-bold text-slate-600 uppercase tracking-widest flex items-center gap-1.5">
              <Calendar size={14} className="text-indigo-500" />
              Rechnungs-Zeitraum
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-500 uppercase">Von</label>
                <input
                  id="invoice-from-date"
                  type="date"
                  value={config.dateFrom}
                  onChange={e => handleChange('dateFrom', e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-500 uppercase">Bis</label>
                <input
                  id="invoice-to-date"
                  type="date"
                  value={config.dateTo}
                  onChange={e => handleChange('dateTo', e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4">
            
            {/* Invoice metadata fields */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Rechnungsnummer</label>
                <input
                  id="config-inv-num"
                  type="text"
                  value={config.invoiceNumber}
                  onChange={e => handleChange('invoiceNumber', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 text-sm rounded-xl"
                  placeholder="RE-2026-0001"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Umsatzsteuer (%)</label>
                <select
                  id="config-tax-rate"
                  value={config.taxRate}
                  onChange={e => handleChange('taxRate', parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-200 text-sm rounded-xl bg-white"
                >
                  <option value={0}>0% (Kleinunternehmer)</option>
                  <option value={7}>7% (Ermäßigt)</option>
                  <option value={19}>19% (Standard DE)</option>
                </select>
              </div>
            </div>

            {/* Sender Address */}
            <div className="border-t border-slate-150 pt-3 space-y-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                <User size={12} /> Meine Angabe (Absender)
              </span>
              
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500">Name</label>
                    <input
                      id="config-my-name"
                      type="text"
                      value={config.myName}
                      onChange={e => handleChange('myName', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 text-xs rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-500">E-Mail</label>
                    <input
                      id="config-my-email"
                      type="email"
                      value={config.myEmail}
                      onChange={e => handleChange('myEmail', e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 text-xs rounded-lg"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Anschrift / Adresse</label>
                  <input
                    id="config-my-address"
                    type="text"
                    value={config.myAddress}
                    onChange={e => handleChange('myAddress', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 text-xs rounded-lg"
                    placeholder="Musterweg 1, 12345 Stadt"
                  />
                </div>
              </div>
            </div>

            {/* Recipient Address */}
            <div className="border-t border-slate-150 pt-3 space-y-3">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1">
                <Building size={12} /> Empfänger (Chef / Kunde)
              </span>
              
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Firmenname / Ansprechpartner</label>
                  <input
                    id="config-client-name"
                    type="text"
                    value={config.clientName}
                    onChange={e => handleChange('clientName', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 text-xs rounded-lg"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-500">Anschrift</label>
                  <textarea
                    id="config-client-address"
                    rows={2}
                    value={config.clientAddress}
                    onChange={e => handleChange('clientAddress', e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 text-xs rounded-lg"
                    placeholder="Abteilungsleiter IT&#10;Musterweg 42&#10;54321 Berlin"
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Invoice Preview & Summary Column (Right) */}
      <div className="lg:col-span-7 space-y-6" id="invoice-preview-column">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col h-full min-h-[500px]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <h2 className="text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2">
              <Eye size={18} className="text-indigo-600" />
              Rechnungsvorschau
            </h2>

            <button
              id="download-pdf-button"
              onClick={handleDownload}
              disabled={filteredEntries.length === 0}
              className="w-full sm:w-auto px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow"
            >
              <Download size={14} />
              PDF herunterladen
            </button>
          </div>

          {/* Interactive Document Layout */}
          {filteredEntries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400 text-center">
              <FileSpreadsheet size={48} className="stroke-1 mb-2 text-slate-350" />
              <p className="font-semibold text-slate-600 text-sm">Keine Stunden im ausgewählten Zeitraum</p>
              <p className="text-xs mt-1 max-w-xs">
                In der Spanne vom <strong>{formatDateGerman(config.dateFrom)}</strong> bis zum{' '}
                <strong>{formatDateGerman(config.dateTo)}</strong> wurden keine Stunden erfasst. Ändere die Filterdaten links.
              </p>
            </div>
          ) : (
            <div className="flex-1 mt-6 space-y-6 pb-6 text-slate-800" id="interactive-invoice-paper">
              
              {/* Header block simulated paper */}
              <div className="flex justify-between items-start text-xs text-slate-500">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest block">Rechnungsnummer</span>
                  <p className="font-bold text-slate-800 text-sm">{config.invoiceNumber || 'RE-2026-0001'}</p>
                  <p>Zeitraum: {formatDateGerman(config.dateFrom)} - {formatDateGerman(config.dateTo)}</p>
                </div>
                <div className="text-right space-y-0.5">
                  <p className="font-bold text-slate-800">{config.myName}</p>
                  <p>{config.myAddress}</p>
                  <p className="text-indigo-600">{config.myEmail}</p>
                </div>
              </div>

              {/* Client block */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs text-slate-700">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Rechnungsempfänger</span>
                <p className="font-bold text-slate-800 text-sm">{config.clientName}</p>
                <p className="whitespace-pre-line mt-1">{config.clientAddress}</p>
              </div>

              {/* Aggregated List (Thema / Beschreibung) as requested by user */}
              <div className="space-y-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Dienstleistungsaufstellung</span>
                
                <div className="border border-slate-150 rounded-xl overflow-hidden divide-y divide-slate-150 bg-slate-50/50">
                  <div className="grid grid-cols-12 gap-2 px-4 py-2 bg-slate-100/75 border-b border-slate-150 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    <div className="col-span-6">Tätigkeit / Thema</div>
                    <div className="col-span-2 text-right">Dauer</div>
                    <div className="col-span-2 text-right">Satz</div>
                    <div className="col-span-2 text-right">Betrag</div>
                  </div>

                  {Object.keys(aggregatedData).map((descKey, i) => {
                    const rowData = aggregatedData[descKey];
                    return (
                      <div key={i} className="grid grid-cols-12 gap-2 px-4 py-2.5 text-xs">
                        <div className="col-span-6 font-semibold text-slate-700 truncate" title={descKey}>
                          {descKey}
                        </div>
                        <div className="col-span-2 text-right font-medium">
                          {formatHours(rowData.seconds)}
                        </div>
                        <div className="col-span-2 text-right text-slate-500">
                          {formatCurrency(rowData.rate)}/h
                        </div>
                        <div className="col-span-2 text-right font-bold text-slate-900">
                          {formatCurrency(rowData.earnings)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Total calculations */}
              <div className="space-y-1.5 text-xs text-slate-600 flex flex-col items-end pt-4 border-t border-slate-200">
                <div className="flex justify-between w-64">
                  <span>Gesamte Stunden:</span>
                  <span className="font-bold text-slate-800">{formatHours(totalSecondsNum)}</span>
                </div>
                <div className="flex justify-between w-64">
                  <span>Netto Summe:</span>
                  <span>{formatCurrency(netSum)}</span>
                </div>
                
                {config.taxRate > 0 && (
                  <div className="flex justify-between w-64">
                    <span>Umsatzsteuer ({config.taxRate}%):</span>
                    <span>{formatCurrency(taxAmount)}</span>
                  </div>
                )}
                
                <div className="flex justify-between w-64 text-sm font-bold border-t border-slate-200 pt-2 text-slate-900">
                  <span className="text-indigo-700">Rechnungsbetrag:</span>
                  <span className="text-lg text-indigo-700 font-sans tracking-tight">{formatCurrency(grossSum)}</span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 pt-6 border-t border-dashed border-slate-200">
                <p>Diese Rechnung ist elektronisch erstellt und ohne Unterschrift gültig.</p>
              </div>

            </div>
          )}
        </div>
      </div>

    </div>
  );
}
