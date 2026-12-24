import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

async function unregisterExistingServiceWorkers(clearAllCaches = false): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((reg) => reg.unregister()));
    if (clearAllCaches && 'caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    // Abaikan jika browser membatasi akses SW/Cache
  }
}

async function registerServiceWorkerSafely(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  // Di mode dev / preview, bersihkan SW lama agar preview tidak pernah error atau menyajikan cache usang
  if (import.meta.env.DEV) {
    await unregisterExistingServiceWorkers(true);
    return;
  }

  const swProbeUrl = '/sw.js';
  try {
    const probe = await fetch(swProbeUrl, {
      method: 'GET',
      credentials: 'same-origin',
      redirect: 'manual',
      cache: 'no-store',
    });
    const isRedirect =
      probe.type === 'opaqueredirect' ||
      probe.redirected ||
      (probe.status >= 300 && probe.status < 400);
    const contentType = probe.headers.get('content-type') || '';
    const isJsScript = probe.ok && /javascript|ecmascript/i.test(contentType);
    if (isRedirect || !isJsScript) {
      await unregisterExistingServiceWorkers(false);
      return;
    }
  } catch {
    return;
  }

  const hadController = Boolean(navigator.serviceWorker.controller);
  let hasReloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || hasReloaded) return;
    hasReloaded = true;
    window.location.reload();
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        void registration.update().catch(() => {
          // Abaikan kegagalan update check saat offline
        });
      }
    },
    onRegisterError(error) {
      const msg = error instanceof Error ? error.message : String(error ?? '');
      if (/redirect|securityerror|disallowed/i.test(msg)) {
        return;
      }
      console.warn('PWA service worker registration skipped:', error);
    },
  });
}

void registerServiceWorkerSafely();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
