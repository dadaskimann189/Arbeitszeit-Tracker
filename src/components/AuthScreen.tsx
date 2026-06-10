import React, { useState } from 'react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../firebase';
import { Clock, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';

export default function AuthScreen() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState('');

  const loginWithGoogle = async () => {
    setIsLoggingIn(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      // Using signInWithPopup as recommended in AI Studio iframe context
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error('Google Sign In Error:', err);
      setError(
        err?.message?.includes('popup-closed-by-user')
          ? 'Der Anmeldeprozess wurde abgebrochen.'
          : 'Fehler bei der Anmeldung mit Google. Bitte versuche es erneut.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden" id="auth-screen-container">
      {/* Decorative Grid Mesh Background */}
      <div className="absolute inset-0 opacity-5 bg-[radial-gradient(#4f46e5_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none"></div>
      
      {/* Soft color blobs */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 pointer-events-none"></div>
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-sky-200 rounded-full mix-blend-multiply filter blur-3xl opacity-30 pointer-events-none"></div>

      <div className="max-w-md w-full space-y-8 relative z-10" id="auth-card-wrapper">
        <div className="text-center space-y-4">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200">
            <Clock size={30} className="animate-pulse" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
              Arbeitszeit-Tracker <span className="text-indigo-600 font-bold">PRO</span>
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Erfasse deine Arbeitsstunden und verwalte Rechnungen sicher in der Cloud
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-8 shadow-xl space-y-6 sm:p-10" id="auth-main-card">
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-slate-800 tracking-tight">Sichere Speichergarantie</h2>
            
            {/* Value Proposition List */}
            <div className="space-y-3.5 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-full p-1 bg-indigo-55 text-indigo-600">
                  <ShieldCheck size={14} />
                </div>
                <div>
                  <strong className="text-slate-800">Echtzeit-Cloud-Speicher:</strong> Deine Einträge, dein aktueller Timer und deine Rechnungsdaten sind sicher in deinem Profil gespeichert. Kein Datenverlust mehr beim Schließen des Browsers.
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-full p-1 bg-indigo-55 text-indigo-600">
                  <Sparkles size={14} />
                </div>
                <div>
                  <strong className="text-slate-800">Aktiver Timer läuft weiter:</strong> Du kannst die App während einer Zeiterfassung schließen – der Timer erfasst die Zeit serverseitig weiter, wenn du dich wieder einloggst!
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-full p-1 bg-indigo-55 text-indigo-600">
                  <Clock size={14} />
                </div>
                <div>
                  <strong className="text-slate-800">Geräteübergreifend:</strong> Melde dich auf jedem beliebigen Gerät an und greife sofort auf deinen vollständige Stundenübersicht zu.
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-3.5 rounded-xl text-xs flex flex-col gap-1.5" id="auth-error-banner">
              <div className="flex items-center gap-2.5">
                <AlertCircle size={16} className="text-red-650 shrink-0" />
                <span className="font-semibold">{error}</span>
              </div>
              <p className="text-[11px] text-red-600 pl-6">
                Einige Browser blockieren Pop-Ups in eingebetteten Vorschau-Fenstern (Iframes). Nutze den Button unten, um die App in einem vollwertigen Tab zu öffnen.
              </p>
            </div>
          )}

          <div className="pt-2 space-y-4">
            <button
              id="google-sign-in-button"
              type="button"
              onClick={loginWithGoogle}
              disabled={isLoggingIn}
              className="w-full flex items-center justify-center gap-2.5 py-3.5 px-4 border border-slate-250 rounded-2xl bg-white hover:bg-slate-50 font-bold text-slate-700 shadow-sm cursor-pointer transition active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none"
            >
              {isLoggingIn ? (
                <span className="flex items-center gap-2 text-xs text-slate-500">
                  <svg className="animate-spin h-4 w-4 text-indigo-600" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Wird angemeldet...
                </span>
              ) : (
                <>
                  {/* Google G Logo SVG */}
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  <span className="text-sm">Mit Google anmelden</span>
                </>
              )}
            </button>

            {/* Robust Iframe and Pop-Up Help & Escape Action */}
            <div className="border-t border-slate-100 pt-4 text-center">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-2">Vorschau-Hilfe</span>
              <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
                Falls sich das Google-Login-Fenster nicht öffnet oder blockiert wird, klicke bitte hier:
              </p>
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 py-2 px-4 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-xl text-xs transition cursor-pointer active:scale-95"
              >
                In neuem Browser-Tab öffnen ↗
              </a>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          Rechtssicher und DSGVO-konform. Deine Daten sind durch modernste Google Cloud Security-Regeln geschützt.
        </p>
      </div>
    </div>
  );
}
