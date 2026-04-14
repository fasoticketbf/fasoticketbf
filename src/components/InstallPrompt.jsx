import React, { useState, useEffect } from 'react';
import { Download, X } from 'lucide-react';

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    // Vérifier si l'application est déjà installée (mode standalone)
    const isInStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                                window.navigator.standalone === true;
    setIsStandalone(isInStandaloneMode);
    
    if (isInStandaloneMode) {
      setIsInstalled(true);
      return;
    }

    // Détecter iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    setIsIOS(isIOSDevice);

    // Écouter l'événement beforeinstallprompt (Android/Chrome)
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      
      // Ne pas afficher si l'utilisateur a déjà refusé récemment
      const lastDismissed = localStorage.getItem('installPromptDismissed');
      if (!lastDismissed || Date.now() - parseInt(lastDismissed) > 7 * 24 * 60 * 60 * 1000) {
        setShowPrompt(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Écouter l'événement appinstalled
    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setShowPrompt(false);
      setIsInstalled(true);
      localStorage.removeItem('installPromptDismissed');
    };

    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to the install prompt: ${outcome}`);

    setDeferredPrompt(null);
    setShowPrompt(false);
    
    if (outcome === 'accepted') {
      setIsInstalled(true);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('installPromptDismissed', Date.now().toString());
  };

  // Ne pas afficher si déjà installé
  if (isInstalled || isStandalone) {
    return null;
  }

  // Instructions pour iOS
  if (isIOS && !isStandalone) {
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:bottom-4 md:max-w-sm z-50">
        <div className="bg-festival-dark rounded-xl p-4 border border-festival-yellow/30 shadow-xl animate-in slide-in-from-bottom-5 duration-300">
          <div className="flex gap-3">
            <div className="w-10 h-10 bg-festival-yellow/20 rounded-full flex items-center justify-center flex-shrink-0">
              <Download className="h-5 w-5 text-festival-yellow" />
            </div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-sm">Installer l'application</h3>
              <p className="text-gray-400 text-xs mt-1">
                Pour installer FASO TICKET sur votre iPhone/iPad :
              </p>
              <ol className="text-gray-400 text-xs mt-2 space-y-1 list-decimal list-inside">
                <li>Appuyez sur le bouton <span className="text-festival-yellow">Partager</span> <span className="text-white">⎋</span></li>
                <li>Faites défiler et appuyez sur <span className="text-festival-yellow">"Ajouter à l'écran d'accueil"</span></li>
                <li>Appuyez sur <span className="text-festival-yellow">"Ajouter"</span> en haut à droite</li>
              </ol>
              <button
                onClick={handleDismiss}
                className="text-gray-400 text-xs mt-3 hover:text-white transition"
              >
                Plus tard
              </button>
            </div>
            <button
              onClick={handleDismiss}
              className="text-gray-500 hover:text-gray-300 transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Ne pas afficher si l'utilisateur a déjà refusé
  const lastDismissed = localStorage.getItem('installPromptDismissed');
  if (lastDismissed && Date.now() - parseInt(lastDismissed) < 7 * 24 * 60 * 60 * 1000) {
    return null;
  }

  if (!showPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:bottom-4 md:max-w-sm z-50">
      <div className="bg-festival-dark rounded-xl p-4 border border-festival-yellow/30 shadow-xl animate-in slide-in-from-bottom-5 duration-300">
        <div className="flex gap-3">
          <div className="w-10 h-10 bg-festival-yellow/20 rounded-full flex items-center justify-center flex-shrink-0">
            <Download className="h-5 w-5 text-festival-yellow" />
          </div>
          <div className="flex-1">
            <h3 className="text-white font-bold text-sm">Installer l'application</h3>
            <p className="text-gray-400 text-xs mt-1">
              Installez FASO TICKET sur votre appareil pour un accès plus rapide et hors ligne.
            </p>
            <div className="flex gap-3 mt-3">
              <button
                onClick={handleInstall}
                className="bg-festival-yellow text-festival-black px-4 py-1.5 rounded-lg text-xs font-bold hover:bg-yellow-400 transition"
              >
                Installer
              </button>
              <button
                onClick={handleDismiss}
                className="text-gray-400 text-xs hover:text-white transition"
              >
                Plus tard
              </button>
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="text-gray-500 hover:text-gray-300 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}