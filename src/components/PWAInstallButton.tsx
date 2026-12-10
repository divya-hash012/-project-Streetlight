import { Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'drawer';
}

export function PWAInstallButton({ variant = 'navbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
    } else {
      setShowGuide(true);
    }
  };

  const buttonClass =
    variant === 'drawer'
      ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-blue-700 hover:bg-blue-600 text-white transition-colors cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-100 bg-indigo-900 hover:bg-indigo-800 border border-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
        )}
        <span>{isInstallable ? 'Install App' : 'Mobile App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-blue-700 to-violet-700 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h3 id="pwa-install-title" className="text-base font-bold text-slate-900">
                    Install Mobile App
                  </h3>
                  <p className="text-xs text-slate-500">Smart Streetlight Mobile App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2 text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4">
                <li>
                  1. Open this site in <strong>Safari</strong> on your iPhone or iPad.
                </li>
                <li className="flex items-center gap-1.5">
                  <span>2. Tap the</span>
                  <Share className="h-3.5 w-3.5 text-blue-700 inline" aria-hidden="true" />
                  <strong>Share</strong>
                  <span>button in the browser bar.</span>
                </li>
                <li>
                  3. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-4">
                <li>
                  1. Open this app in <strong>Chrome</strong> or <strong>Edge</strong> on your
                  Android phone or desktop.
                </li>
                <li>
                  2. Open the browser menu (<strong>⋮</strong>) and tap{' '}
                  <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </li>
                <li>
                  3. Launch <strong>Smart Streetlight</strong> directly from your home screen in
                  standalone app mode.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-lg bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 py-2.5 text-xs font-semibold text-white cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
