import React, { useState, useEffect } from 'react';
import { TimeEntry, InvoiceConfig } from './types';
import StatsDashboard from './components/StatsDashboard';
import TimerDashboard from './components/TimerDashboard';
import HistoryList from './components/HistoryList';
import InvoiceCreator from './components/InvoiceCreator';
import AuthScreen from './components/AuthScreen';
import ConfirmModal from './components/ConfirmModal';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, setDoc, updateDoc, deleteDoc, collection, onSnapshot } from 'firebase/firestore';
import { Clock, FileText, Settings, Trash2, ShieldAlert, Sparkles, FolderUp, Download } from 'lucide-react';

export default function App() {
  // 1. Firebase Authentication State
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isDataLoading, setIsDataLoading] = useState(false);

  // 2. Core Operational States
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [hourlyRate, setHourlyRate] = useState<number>(45.00);
  const [activeSession, setActiveSession] = useState<{
    startTime: string;
    description: string;
    hourlyRate: number;
  } | null>(null);
  const [invoiceConfig, setInvoiceConfig] = useState<InvoiceConfig | null>(null);

  // Navigation tab: 'dashboard' | 'invoice'
  const [activeTab, setActiveTab] = useState<'dashboard' | 'invoice'>('dashboard');

  // Reusable custom Confirm-Modal State
  const [modalConfig, setModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    isDangerous?: boolean;
    confirmText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  // Monitor Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Sync users settings &completed entries from Firestore
  useEffect(() => {
    if (!user) {
      setEntries([]);
      setHourlyRate(45.00);
      setActiveSession(null);
      setInvoiceConfig(null);
      return;
    }

    setIsDataLoading(true);

    // Dynamic real-time sync of user settings & configs
    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribeUser = onSnapshot(userDocRef, async (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (typeof data.hourlyRate === 'number') {
          setHourlyRate(data.hourlyRate);
        }
        if (data.activeSession !== undefined) {
          setActiveSession(data.activeSession);
        }
        if (data.invoiceConfig !== undefined) {
          setInvoiceConfig(data.invoiceConfig);
        }
      } else {
        // Prepare initial document in Firestore
        try {
          await setDoc(userDocRef, {
            hourlyRate: 45.00,
            activeSession: null,
            invoiceConfig: null,
          });
        } catch (error) {
          console.error('Error auto-creating profile in Firestore:', error);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    });

    // Dynamic real-time sync of completed time entries
    const entriesColRef = collection(db, 'users', user.uid, 'entries');
    const unsubscribeEntries = onSnapshot(entriesColRef, (snapshot) => {
      const fetchedEntries: TimeEntry[] = [];
      snapshot.forEach((doc) => {
        fetchedEntries.push(doc.data() as TimeEntry);
      });
      
      // Sort client side by startTime descending
      fetchedEntries.sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
      
      setEntries(fetchedEntries);
      setIsDataLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}/entries`);
      setIsDataLoading(false);
    });

    return () => {
      unsubscribeUser();
      unsubscribeEntries();
    };
  }, [user]);

  // 3. Firestore Action Handlers
  const handleAddNewEntry = async (newEntry: Omit<TimeEntry, 'id'>) => {
    if (!user) return;
    const entryId = `entry-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const entry: TimeEntry = {
      ...newEntry,
      id: entryId,
    };
    try {
      await setDoc(doc(db, 'users', user.uid, 'entries', entryId), entry);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/entries/${entryId}`);
    }
  };

  const handleDeleteEntry = async (id: string) => {
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'entries', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}/entries/${id}`);
    }
  };

  const handleUpdateEntry = async (id: string, updatedFields: Partial<TimeEntry>) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'entries', id), updatedFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}/entries/${id}`);
    }
  };

  const handleUpdateHourlyRate = async (rate: number) => {
    setHourlyRate(rate);
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { hourlyRate: rate });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleSetActiveSession = async (session: typeof activeSession) => {
    setActiveSession(session);
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { activeSession: session });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleUpdateInvoiceConfig = async (config: InvoiceConfig) => {
    setInvoiceConfig(config);
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { invoiceConfig: config });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleContinueTheme = async (description: string, rate: number) => {
    if (!user) return;
    if (activeSession) {
      // Auto-save the previous active session if it had any significant progress (>= 3 seconds)
      const endTime = new Date().toISOString();
      const startTime = new Date(activeSession.startTime);
      const durationSec = Math.floor((new Date(endTime).getTime() - startTime.getTime()) / 1000);
      if (durationSec >= 3) {
        const calculatedEarnings = (durationSec / 3600) * activeSession.hourlyRate;
        await handleAddNewEntry({
          description: activeSession.description || 'Allgemeine Tätigkeit',
          startTime: activeSession.startTime,
          endTime,
          durationSeconds: durationSec,
          hourlyRate: activeSession.hourlyRate,
          earnings: calculatedEarnings,
        });
      }
    }
    const newSession = {
      startTime: new Date().toISOString(),
      description: description,
      hourlyRate: rate,
    };
    await handleSetActiveSession(newSession);
    
    // Smooth scroll to the live timer
    setTimeout(() => {
      const el = document.getElementById('timer-dashboard-card');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  // Seeding high-quality example data for quick trials
  const handleLoadDemoData = async () => {
    if (!user) return;

    const executeLoad = async () => {
      const demoRate = hourlyRate || 35.00;
      const demoEntries: TimeEntry[] = [
        {
          id: `demo-1-${Math.random().toString(36).substring(2, 5)}`,
          description: 'Thema 1: Softwarearchitektur & Setup',
          startTime: '2026-05-15T09:00:00Z',
          endTime: '2026-05-15T11:30:00Z', // 2.5 hours
          durationSeconds: 2.5 * 3600,
          hourlyRate: demoRate,
          earnings: 2.5 * demoRate
        },
        {
          id: `demo-2-${Math.random().toString(36).substring(2, 5)}`,
          description: 'Thema 2: API-Entwicklung & Datenbankverknüpfung',
          startTime: '2026-05-18T10:00:00Z',
          endTime: '2026-05-18T15:00:00Z', // 5 hours
          durationSeconds: 5 * 3600,
          hourlyRate: demoRate,
          earnings: 5 * demoRate
        },
        {
          id: `demo-3-${Math.random().toString(36).substring(2, 5)}`,
          description: 'Thema 1: Frontend Code-Review & Bugfixes',
          startTime: '2026-05-19T13:00:00Z',
          endTime: '2026-05-19T15:15:00Z', // 2.25 hours
          durationSeconds: 2.25 * 3600,
          hourlyRate: demoRate,
          earnings: 2.25 * demoRate
        },
        {
          id: `demo-4-${Math.random().toString(36).substring(2, 5)}`,
          description: 'Test 3: System-Integrationstest & Qualitätssicherung',
          startTime: '2026-05-22T08:30:00Z',
          endTime: '2026-05-22T12:00:00Z', // 3.5 hours
          durationSeconds: 3.5 * 3600,
          hourlyRate: demoRate,
          earnings: 3.5 * demoRate
        }
      ];

      try {
        for (const entry of demoEntries) {
          await setDoc(doc(db, 'users', user.uid, 'entries', entry.id), entry);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/entries`);
      }
    };

    if (entries.length > 0) {
      setModalConfig({
        isOpen: true,
        title: 'Beispieldaten laden',
        message: 'Das Laden von Beispieldaten überschreibt nicht deine existierenden Einträge, sondern fügt neue Beispiel-Arbeitsstunden für Mai 2026 hinzu. Möchtest du fortfahren?',
        isDangerous: false,
        confirmText: 'Fortfahren',
        onConfirm: executeLoad,
      });
    } else {
      executeLoad();
    }
  };

  const handleClearAllData = async () => {
    if (!user) return;
    setModalConfig({
      isOpen: true,
      title: 'Alle Daten unwiderruflich löschen',
      message: 'Bist du absolut sicher? Alle erfassten Arbeitsstunden werden unwiderruflich gelöscht.',
      isDangerous: true,
      confirmText: 'Unwiderruflich löschen',
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'users', user.uid), { activeSession: null });
          for (const entry of entries) {
            await deleteDoc(doc(db, 'users', user.uid, 'entries', entry.id));
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, `users/${user.uid}`);
        }
      }
    });
  };

  // Loading Screens
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6" id="app-loading-screen">
        <div className="flex flex-col items-center space-y-4">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
          <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Lade Sicherheitsumgebung...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen liquid-glass-mesh text-slate-800 font-sans selection:bg-indigo-500 selection:text-white" id="app-root-container">
      
      {/* 1. Header Hero Panel */}
      <header className="relative bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 border-b border-indigo-900/40 text-white overflow-hidden py-10 px-6 sm:px-12 shadow-lg">
        {/* Decorative Grid Mesh Background */}
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#818cf8_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none"></div>
        {/* Apple liquid glass light spot */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl bg-gradient-to-r from-white via-indigo-100 to-white bg-clip-text text-transparent">
              Arbeitszeit-Tracker <span className="text-indigo-400 font-normal">PRO</span>
            </h1>
            <p className="text-slate-300 max-w-xl text-xs sm:text-sm leading-relaxed">
              Erfasse Arbeitszeiten live, berechne Verdienste anhand deines Stundenlohns und generiere rechtssichere PDFs für deinen Arbeitgeber.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-2xl border border-white/20 max-w-full truncate text-xs shrink-0 select-none shadow-inner">
              {user.photoURL && (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Profil'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              )}
              <span className="font-semibold text-slate-100 truncate max-w-[120px]">
                {user.displayName || user.email}
              </span>
            </div>
            
            <button
              onClick={handleLoadDemoData}
              className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 font-semibold rounded-2xl text-[11px] flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-sm"
            >
              <Sparkles size={13} className="text-yellow-400" />
              Beispieldaten
            </button>
            <button
              onClick={handleClearAllData}
              className="px-3.5 py-2 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/15 font-semibold rounded-2xl text-[11px] flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-sm"
            >
              <Trash2 size={13} />
              Löschen
            </button>
            <button
              id="auth-logout-button"
              onClick={() => signOut(auth)}
              className="px-4 py-2 bg-gradient-to-b from-red-500 to-red-650 hover:brightness-110 text-white font-bold rounded-2xl text-[11px] flex items-center gap-1.5 transition cursor-pointer active:scale-95 shadow-md"
            >
              Abmelden
            </button>
          </div>
        </div>
      </header>
 
      {/* 2. Main Content Container */}
      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Sync spinner indicator */}
        {isDataLoading && (
          <div className="flex justify-end pr-2 -mb-6" id="realtime-sync-indicator">
            <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider flex items-center gap-1.5 bg-white/40 border border-white/60 px-3 py-1 rounded-xl backdrop-blur-sm shadow-sm select-none">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              Synchronisiere...
            </span>
          </div>
        )}
 
        {/* 3. Navigation Tab Bar with Apple Segments style */}
        <div className="flex bg-slate-200/50 border border-slate-200/60 p-1 rounded-2xl max-w-2xl backdrop-blur-md shadow-inner" id="main-navigation-tabs">
          <button
            id="tab-dashboard"
            onClick={() => setActiveTab('dashboard')}
            className={`py-2.5 px-6 font-bold text-xs transition-all duration-200 flex items-center gap-2 cursor-pointer rounded-xl flex-1 justify-center ${
              activeTab === 'dashboard'
                ? 'bg-white text-indigo-650 shadow-md border border-slate-200/40 font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock size={15} />
            Zeiterfassung & Stundenübersicht
          </button>
          <button
            id="tab-invoice"
            onClick={() => setActiveTab('invoice')}
            className={`py-2.5 px-6 font-bold text-xs transition-all duration-200 flex items-center gap-2 cursor-pointer rounded-xl flex-1 justify-center ${
              activeTab === 'invoice'
                ? 'bg-white text-indigo-650 shadow-md border border-slate-200/40 font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText size={15} />
            Rechnung erstellen (PDF)
          </button>
        </div>

        {/* 4. Primary View Switching */}
        {activeTab === 'dashboard' ? (
          <div className="space-y-8 animate-fade-in" id="dashboard-view-wrapper">
            {/* Stats Dashboard */}
            <StatsDashboard entries={entries} />

            {/* Live Track Clock & Input */}
            <TimerDashboard
              hourlyRate={hourlyRate}
              setHourlyRate={handleUpdateHourlyRate}
              onAddEntry={handleAddNewEntry}
              activeSession={activeSession}
              setActiveSession={handleSetActiveSession}
            />

            {/* List Overview with inline writing and copy attributes */}
            <HistoryList
              entries={entries}
              onDeleteEntry={handleDeleteEntry}
              onUpdateEntry={handleUpdateEntry}
              onAddManualEntry={handleAddNewEntry}
              defaultHourlyRate={hourlyRate}
              onContinueTheme={handleContinueTheme}
            />
          </div>
        ) : (
          <div className="animate-fade-in" id="invoice-view-wrapper">
            {/* Full Invoice Generation System */}
            <InvoiceCreator 
              entries={entries}
              invoiceConfig={invoiceConfig}
              onUpdateInvoiceConfig={handleUpdateInvoiceConfig}
            />
          </div>
        )}

      </main>

      {/* 5. Subdued Professional Footer */}
      <footer className="text-center py-10 text-xs text-slate-400 border-t border-slate-200 max-w-7xl mx-auto">
        <p>Arbeitszeit-Tracker PRO | Alle Angaben sind sicher in der Firebase Cloud synchronisiert und verschlüsselt gespeichert.</p>
        <p className="mt-1">Entwickelt für eine reibungslose Zeiterfassung und unkomplizierten PDF-Download.</p>
      </footer>

      {/* 6. Reusable custom Confirm Dialog to prevent sandbox iframe blocking */}
      <ConfirmModal
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        isDangerous={modalConfig.isDangerous}
        confirmText={modalConfig.confirmText}
        onConfirm={modalConfig.onConfirm}
        onCancel={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
      />

    </div>
  );
}
