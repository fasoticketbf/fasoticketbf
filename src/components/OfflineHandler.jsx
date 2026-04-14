import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WifiOff, Wifi, RefreshCw, X } from 'lucide-react';
import toast from 'react-hot-toast';

export default function OfflineHandler() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showBanner, setShowBanner] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [connectionStable, setConnectionStable] = useState(false);
  const [offlineMessageShown, setOfflineMessageShown] = useState(false);
  const [onlineMessageShown, setOnlineMessageShown] = useState(false);
  
  // Refs pour les timeouts et intervalles
  const stabilityTimeoutRef = useRef(null);
  const offlineTimeoutRef = useRef(null);
  const checkIntervalRef = useRef(null);
  const lastOnlineStatusRef = useRef(navigator.onLine);
  const stabilityCheckCountRef = useRef(0);
  const mountedRef = useRef(true);
  
  // Nombre de vérifications de stabilité consécutives requises (5 secondes à 1 vérification/seconde)
  const REQUIRED_STABLE_CHECKS = 5;
  const CHECK_INTERVAL_MS = 1000; // 1 seconde entre chaque vérification

  // Nettoyage des timeouts et intervalles au démontage
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (stabilityTimeoutRef.current) clearTimeout(stabilityTimeoutRef.current);
      if (offlineTimeoutRef.current) clearTimeout(offlineTimeoutRef.current);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, []);

  // Fonction pour réinitialiser les compteurs de stabilité
  const resetStabilityCheck = useCallback(() => {
    stabilityCheckCountRef.current = 0;
    setConnectionStable(false);
    if (stabilityTimeoutRef.current) {
      clearTimeout(stabilityTimeoutRef.current);
      stabilityTimeoutRef.current = null;
    }
  }, []);

  // Fonction pour démarrer la vérification de stabilité de la connexion
  const startStabilityCheck = useCallback(() => {
    // Réinitialiser les compteurs
    resetStabilityCheck();
    
    // Démarrer l'intervalle de vérification
    if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    
    checkIntervalRef.current = setInterval(() => {
      if (!mountedRef.current) return;
      
      const currentOnlineStatus = navigator.onLine;
      
      if (currentOnlineStatus) {
        // Si on est en ligne, incrémenter le compteur
        stabilityCheckCountRef.current++;
        
        if (stabilityCheckCountRef.current >= REQUIRED_STABLE_CHECKS && !connectionStable) {
          // Connexion stable pendant REQUIRED_STABLE_CHECKS secondes consécutives
          setConnectionStable(true);
          
          // Afficher le message de reconnexion UNE SEULE FOIS
          if (!onlineMessageShown && !isOffline) {
            setOnlineMessageShown(true);
            setShowBanner(true);
            toast.success('✅ Connexion rétablie', { duration: 4000 });
            
            // Masquer la bannière après 5 secondes
            setTimeout(() => {
              if (mountedRef.current) {
                setShowBanner(false);
                // Réinitialiser les états après masquage
                setTimeout(() => {
                  if (mountedRef.current) {
                    setOnlineMessageShown(false);
                    setOfflineMessageShown(false);
                  }
                }, 1000);
              }
            }, 5000);
          }
          
          // Arrêter l'intervalle car la connexion est stable
          if (checkIntervalRef.current) {
            clearInterval(checkIntervalRef.current);
            checkIntervalRef.current = null;
          }
        }
      } else {
        // Si on est hors ligne pendant la vérification, réinitialiser
        resetStabilityCheck();
      }
    }, CHECK_INTERVAL_MS);
  }, [connectionStable, onlineMessageShown, isOffline, resetStabilityCheck]);

  // Gestionnaire pour le retour en ligne (détection immédiate mais pas de message immédiat)
  const handleOnline = useCallback(() => {
    console.log('🌐 Connexion détectée, vérification de stabilité...');
    
    // Annuler tout timeout de stabilité existant
    if (stabilityTimeoutRef.current) {
      clearTimeout(stabilityTimeoutRef.current);
      stabilityTimeoutRef.current = null;
    }
    
    // Attendre 1 seconde avant de commencer la vérification de stabilité
    // pour éviter les faux positifs (connexions instables)
    stabilityTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current) {
        startStabilityCheck();
      }
    }, 1000);
  }, [startStabilityCheck]);

  // Gestionnaire pour la perte de connexion
  const handleOffline = useCallback(() => {
    console.log('⚠️ Connexion perdue');
    
    // Annuler toute vérification de stabilité en cours
    resetStabilityCheck();
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }
    
    // Mettre à jour l'état
    setIsOffline(true);
    setConnectionStable(false);
    setOnlineMessageShown(false);
    
    // Afficher le message de perte de connexion UNE SEULE FOIS
    if (!offlineMessageShown) {
      setOfflineMessageShown(true);
      setShowBanner(true);
      toast.error('⚠️ Connexion perdue. Vérifiez votre connexion internet.', { 
        duration: 5000,
        id: 'offline-toast' // ID unique pour éviter les doublons
      });
    }
  }, [resetStabilityCheck, offlineMessageShown]);

  // Écouter les événements réseau
  useEffect(() => {
    const onlineHandler = () => {
      if (mountedRef.current) {
        handleOnline();
      }
    };
    
    const offlineHandler = () => {
      if (mountedRef.current) {
        handleOffline();
      }
    };
    
    window.addEventListener('online', onlineHandler);
    window.addEventListener('offline', offlineHandler);
    
    // Vérification périodique de la connexion (toutes les 10 secondes)
    // pour détecter les changements d'état qui pourraient être manqués
    const periodicCheckInterval = setInterval(() => {
      if (!mountedRef.current) return;
      
      const currentStatus = navigator.onLine;
      
      // Si l'état a changé sans déclencher d'événement
      if (currentStatus !== lastOnlineStatusRef.current) {
        console.log('🔄 Changement d\'état détecté par vérification périodique:', currentStatus ? 'en ligne' : 'hors ligne');
        lastOnlineStatusRef.current = currentStatus;
        
        if (currentStatus) {
          handleOnline();
        } else {
          handleOffline();
        }
      }
    }, 10000); // Vérification toutes les 10 secondes
    
    lastOnlineStatusRef.current = navigator.onLine;
    
    // Si initialement hors ligne, afficher le message
    if (!navigator.onLine && !offlineMessageShown) {
      handleOffline();
    }
    
    return () => {
      window.removeEventListener('online', onlineHandler);
      window.removeEventListener('offline', offlineHandler);
      clearInterval(periodicCheckInterval);
      if (stabilityTimeoutRef.current) clearTimeout(stabilityTimeoutRef.current);
      if (checkIntervalRef.current) clearInterval(checkIntervalRef.current);
    };
  }, [handleOnline, handleOffline, offlineMessageShown]);

  // Réessayer manuellement
  const handleRetry = useCallback(() => {
    setRetrying(true);
    
    // Vérifier la connexion
    if (navigator.onLine) {
      toast.loading('Vérification de la connexion...', { id: 'retry-toast' });
      
      // Faire une requête de test vers une API fiable
      fetch('https://www.google.com/favicon.ico', { 
        mode: 'no-cors',
        cache: 'no-store'
      })
        .catch(() => {}) // Ignorer l'erreur CORS, on veut juste voir si la requête part
        .finally(() => {
          // Attendre 2 secondes pour s'assurer que la connexion est stable
          setTimeout(() => {
            if (navigator.onLine) {
              toast.success('Connexion vérifiée, rechargement...', { id: 'retry-toast' });
              setTimeout(() => {
                window.location.reload();
              }, 500);
            } else {
              toast.error('Toujours hors ligne. Vérifiez votre connexion.', { id: 'retry-toast' });
              setRetrying(false);
            }
          }, 2000);
        });
    } else {
      toast.error('Toujours hors ligne. Vérifiez votre connexion internet.', { id: 'retry-toast' });
      setRetrying(false);
    }
  }, []);

  // Fermer manuellement la bannière
  const handleDismiss = useCallback(() => {
    setShowBanner(false);
    // Ne pas réinitialiser offlineMessageShown tout de suite pour éviter le spam
    setTimeout(() => {
      if (mountedRef.current && !navigator.onLine) {
        // Si toujours hors ligne, permettre un nouveau message après 30 secondes
        setOfflineMessageShown(false);
      }
    }, 30000);
  }, []);

  // Ne pas afficher si tout va bien (connecté et stable)
  if (!showBanner && !isOffline && connectionStable) return null;
  
  // Ne pas afficher si connecté et stable sans raison
  if (navigator.onLine && connectionStable && !showBanner) return null;

  return (
    <div className={`fixed top-16 left-4 right-4 md:left-auto md:right-4 md:top-16 md:max-w-sm z-50 transition-all duration-300 ${
      showBanner ? 'translate-y-0 opacity-100' : 'translate-y-[-100%] opacity-0 pointer-events-none'
    }`}>
      <div className={`rounded-xl p-4 shadow-xl border ${
        isOffline 
          ? 'bg-festival-red/20 border-festival-red/30' 
          : 'bg-green-500/20 border-green-500/30'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
            isOffline 
              ? 'bg-festival-red/20' 
              : 'bg-green-500/20'
          }`}>
            {isOffline ? (
              <WifiOff className="h-5 w-5 text-festival-red" />
            ) : (
              <Wifi className="h-5 w-5 text-green-500" />
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-white font-bold text-sm">
              {isOffline ? '⚠️ Hors ligne' : '✅ Connexion rétablie'}
            </h3>
            <p className="text-gray-400 text-xs mt-0.5">
              {isOffline 
                ? 'Vérifiez votre connexion internet. Reconnexion automatique...' 
                : 'Votre connexion est de nouveau stable. Vous pouvez recharger la page.'}
            </p>
            {isOffline && (
              <div className="mt-2 w-full bg-festival-gray rounded-full h-1 overflow-hidden">
                <div className="bg-festival-yellow h-1 rounded-full animate-pulse" style={{ width: '100%' }}></div>
              </div>
            )}
            {!isOffline && connectionStable && (
              <div className="mt-2 flex gap-2">
                <button
                  onClick={handleRetry}
                  disabled={retrying}
                  className="bg-festival-yellow text-festival-black px-3 py-1 rounded-lg text-xs font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-1"
                >
                  {retrying ? (
                    <RefreshCw className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  Recharger
                </button>
                <button
                  onClick={handleDismiss}
                  className="text-gray-400 text-xs hover:text-white transition"
                >
                  Plus tard
                </button>
              </div>
            )}
          </div>
          {isOffline && (
            <button
              onClick={handleRetry}
              disabled={retrying}
              className="p-2 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition disabled:opacity-50"
              title="Réessayer"
            >
              {retrying ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </button>
          )}
          {!isOffline && (
            <button
              onClick={handleDismiss}
              className="p-1 text-gray-500 hover:text-gray-300 transition"
              title="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}