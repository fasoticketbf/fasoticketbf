import React, { useState, useEffect, useRef, useCallback } from 'react';
import { WifiOff, RefreshCw, Home, AlertTriangle, CheckCircle, XCircle, Activity, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// =====================================================
// GESTIONNAIRE HORS LIGNE - COMPLET ET ROBUSTE
// Sécurisé, fiable, adaptable, fluide, gère les conflits
// =====================================================

export default function OfflineHandler() {
  const navigate = useNavigate();
  
  // ========== ÉTATS ==========
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showFullScreen, setShowFullScreen] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [connectionQuality, setConnectionQuality] = useState('unknown');
  const [retryCount, setRetryCount] = useState(0);
  const [lastCheckTime, setLastCheckTime] = useState(Date.now());
  const [showBanner, setShowBanner] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [networkType, setNetworkType] = useState('unknown');
  
  // ========== REFS ==========
  const mountedRef = useRef(true);
  const checkIntervalRef = useRef(null);
  const qualityIntervalRef = useRef(null);
  const offlineStartTimeRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const bannerTimeoutRef = useRef(null);
  const fullScreenTimeoutRef = useRef(null);
  const lastOnlineRef = useRef(navigator.onLine);
  const connectionAttemptsRef = useRef(0);
  const pingLatencyRef = useRef([]);

  // =====================================================
  // CONSTANTES
  // =====================================================
  const BANNER_DELAY = 1000;
  const FULLSCREEN_DELAY = 5000;
  const QUALITY_CHECK_INTERVAL = 30000;
  const CONNECTION_CHECK_INTERVAL = 10000;
  const MAX_RETRY_ATTEMPTS = 10;
  const SLOW_CONNECTION_THRESHOLD = 2000;

  // =====================================================
  // DÉTECTION DU TYPE DE RÉSEAU
  // =====================================================
  const detectNetworkType = useCallback(() => {
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection) {
      setNetworkType(connection.effectiveType || 'unknown');
      return connection.effectiveType;
    }
    return 'unknown';
  }, []);

  // =====================================================
  // VÉRIFICATION DE LA QUALITÉ DE CONNEXION
  // =====================================================
  const checkConnectionQuality = useCallback(async () => {
    if (!navigator.onLine) {
      setConnectionQuality('offline');
      return;
    }
    
    const startTime = performance.now();
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch('/favicon.ico', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      const latency = performance.now() - startTime;
      
      pingLatencyRef.current.push(latency);
      if (pingLatencyRef.current.length > 5) {
        pingLatencyRef.current.shift();
      }
      
      const avgLatency = pingLatencyRef.current.reduce((a, b) => a + b, 0) / pingLatencyRef.current.length;
      
      if (avgLatency < 300) {
        setConnectionQuality('excellent');
      } else if (avgLatency < 800) {
        setConnectionQuality('good');
      } else if (avgLatency < SLOW_CONNECTION_THRESHOLD) {
        setConnectionQuality('fair');
      } else {
        setConnectionQuality('slow');
      }
      
      return { success: true, latency: avgLatency };
      
    } catch (error) {
      setConnectionQuality('unstable');
      return { success: false, error: error.message };
    }
  }, []);

  // =====================================================
  // NETTOYAGE COMPLET
  // =====================================================
  const cleanupTimers = useCallback(() => {
    if (checkIntervalRef.current) {
      clearInterval(checkIntervalRef.current);
      checkIntervalRef.current = null;
    }
    if (qualityIntervalRef.current) {
      clearInterval(qualityIntervalRef.current);
      qualityIntervalRef.current = null;
    }
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
    if (bannerTimeoutRef.current) {
      clearTimeout(bannerTimeoutRef.current);
      bannerTimeoutRef.current = null;
    }
    if (fullScreenTimeoutRef.current) {
      clearTimeout(fullScreenTimeoutRef.current);
      fullScreenTimeoutRef.current = null;
    }
  }, []);

  // =====================================================
  // GESTION DE LA PERTE DE CONNEXION
  // =====================================================
  const handleOffline = useCallback(() => {
    if (!mountedRef.current) return;
    
    console.log('⚠️ Connexion perdue');
    setIsOffline(true);
    setConnectionQuality('offline');
    offlineStartTimeRef.current = Date.now();
    connectionAttemptsRef.current = 0;
    
    // Nettoyer les timeouts existants
    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    if (fullScreenTimeoutRef.current) clearTimeout(fullScreenTimeoutRef.current);
    
    // Afficher la bannière après un court délai
    bannerTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current && !navigator.onLine) {
        setShowBanner(true);
      }
    }, BANNER_DELAY);
    
    // Afficher le plein écran après un délai plus long
    fullScreenTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current && !navigator.onLine) {
        setShowFullScreen(true);
        setShowBanner(false);
      }
    }, FULLSCREEN_DELAY);
  }, []);

  // =====================================================
  // GESTION DU RETOUR EN LIGNE
  // =====================================================
  const handleOnline = useCallback(async () => {
    if (!mountedRef.current) return;
    
    console.log('✅ Connexion rétablie');
    
    // Nettoyer les timeouts
    if (bannerTimeoutRef.current) clearTimeout(bannerTimeoutRef.current);
    if (fullScreenTimeoutRef.current) clearTimeout(fullScreenTimeoutRef.current);
    
    // Vérifier la qualité de connexion
    await checkConnectionQuality();
    detectNetworkType();
    
    // Mettre à jour les états
    setIsOffline(false);
    setShowFullScreen(false);
    setShowBanner(false);
    setRetryCount(0);
    offlineStartTimeRef.current = null;
    connectionAttemptsRef.current = 0;
    lastOnlineRef.current = true;
    setLastCheckTime(Date.now());
  }, [checkConnectionQuality, detectNetworkType]);

  // =====================================================
  // INITIALISATION
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    
    // Détection initiale
    detectNetworkType();
    
    if (navigator.onLine) {
      checkConnectionQuality();
    } else {
      handleOffline();
    }
    
    // Écouteurs d'événements
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    // Surveillance du type de réseau
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection) {
      connection.addEventListener('change', detectNetworkType);
    }
    
    // Vérification périodique de la connexion
    checkIntervalRef.current = setInterval(() => {
      const currentStatus = navigator.onLine;
      
      if (currentStatus !== lastOnlineRef.current) {
        lastOnlineRef.current = currentStatus;
        
        if (currentStatus) {
          handleOnline();
        } else {
          handleOffline();
        }
      }
      
      setLastCheckTime(Date.now());
    }, CONNECTION_CHECK_INTERVAL);
    
    // Vérification périodique de la qualité
    qualityIntervalRef.current = setInterval(() => {
      if (navigator.onLine) {
        checkConnectionQuality();
      }
    }, QUALITY_CHECK_INTERVAL);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (connection) {
        connection.removeEventListener('change', detectNetworkType);
      }
      cleanupTimers();
    };
  }, [handleOffline, handleOnline, detectNetworkType, checkConnectionQuality, cleanupTimers]);

  // =====================================================
  // TENTATIVE DE RECONNEXION MANUELLE
  // =====================================================
  const handleManualRetry = useCallback(async () => {
    if (isRetrying || isChecking) return;
    
    setIsRetrying(true);
    setIsChecking(true);
    setRetryCount(prev => prev + 1);
    connectionAttemptsRef.current += 1;
    
    try {
      // Vérifier immédiatement
      if (navigator.onLine) {
        await handleOnline();
      } else {
        // Tester avec une requête
        const qualityResult = await checkConnectionQuality();
        
        if (qualityResult.success) {
          await handleOnline();
        }
      }
    } finally {
      if (mountedRef.current) {
        setIsRetrying(false);
        setIsChecking(false);
        setLastCheckTime(Date.now());
      }
    }
  }, [isRetrying, isChecking, handleOnline, checkConnectionQuality]);

  // =====================================================
  // RETOUR À L'ACCUEIL
  // =====================================================
  const handleGoHome = useCallback(() => {
    if (navigator.onLine && connectionQuality !== 'offline') {
      navigate('/');
      setShowFullScreen(false);
    }
  }, [navigate, connectionQuality]);

  // =====================================================
  // FERMER LA BANNIÈRE MANUELLEMENT
  // =====================================================
  const handleDismissBanner = useCallback(() => {
    setShowBanner(false);
    if (bannerTimeoutRef.current) {
      clearTimeout(bannerTimeoutRef.current);
    }
  }, []);

  // =====================================================
  // FORCER LA VÉRIFICATION DE CONNEXION
  // =====================================================
  const handleForceCheck = useCallback(async () => {
    setIsChecking(true);
    await checkConnectionQuality();
    setLastCheckTime(Date.now());
    setIsChecking(false);
  }, [checkConnectionQuality]);

  // =====================================================
  // FORMATAGE DU TEMPS
  // =====================================================
  const formatOfflineTime = useCallback(() => {
    if (!offlineStartTimeRef.current) return '';
    
    const diff = Date.now() - offlineStartTimeRef.current;
    const minutes = Math.floor(diff / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);
    
    if (minutes > 0) {
      return `${minutes} minute${minutes > 1 ? 's' : ''} et ${seconds} seconde${seconds > 1 ? 's' : ''}`;
    }
    return `${seconds} seconde${seconds > 1 ? 's' : ''}`;
  }, []);

  // =====================================================
  // OBTENIR LA COULEUR DE QUALITÉ
  // =====================================================
  const getQualityColor = useCallback((quality) => {
    switch (quality) {
      case 'excellent': return 'text-green-500';
      case 'good': return 'text-green-400';
      case 'fair': return 'text-yellow-500';
      case 'slow': return 'text-orange-500';
      case 'unstable': return 'text-red-500';
      case 'offline': return 'text-red-500';
      default: return 'text-gray-500';
    }
  }, []);

  // =====================================================
  // OBTENIR L'ICÔNE DE QUALITÉ
  // =====================================================
  const getQualityIcon = useCallback((quality) => {
    switch (quality) {
      case 'excellent': return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'good': return <CheckCircle className="h-4 w-4 text-green-400" />;
      case 'fair': return <Activity className="h-4 w-4 text-yellow-500" />;
      case 'slow': return <Clock className="h-4 w-4 text-orange-500" />;
      case 'unstable': return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'offline': return <XCircle className="h-4 w-4 text-red-500" />;
      default: return <Activity className="h-4 w-4 text-gray-500" />;
    }
  }, []);

  // =====================================================
  // RENDU - PLEIN ÉCRAN QUAND HORS LIGNE
  // =====================================================
  if (isOffline && showFullScreen) {
    const offlineTime = formatOfflineTime();
    const canGoHome = navigator.onLine && connectionQuality !== 'offline';
    
    return (
      <div className="fixed inset-0 bg-festival-black z-[9999] flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="bg-festival-dark rounded-2xl p-8 border border-festival-red/30 shadow-2xl text-center">
            {/* Icône */}
            <div className="w-24 h-24 bg-festival-red/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <WifiOff className="h-12 w-12 text-festival-red" />
            </div>
            
            {/* Titre */}
            <h2 className="text-2xl font-bold text-white mb-2">
              Connexion perdue
            </h2>
            
            {/* Message */}
            <p className="text-gray-400 mb-4">
              Votre connexion internet a été interrompue.
            </p>
            
            {/* Information détaillée */}
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-festival-yellow flex-shrink-0 mt-0.5" />
                <div className="text-left">
                  <p className="text-sm text-gray-300 mb-2">
                    L'application ne peut pas fonctionner sans connexion internet.
                  </p>
                  <p className="text-xs text-gray-500">
                    Une fois votre connexion rétablie, cliquez sur le bouton ci-dessous.
                  </p>
                </div>
              </div>
            </div>
            
            {/* Statistiques */}
            <div className="space-y-2 mb-6">
              {offlineTime && (
                <p className="text-xs text-gray-500">
                  ⏱️ Hors ligne depuis {offlineTime}
                </p>
              )}
              {retryCount > 0 && (
                <p className="text-xs text-gray-500">
                  🔄 {retryCount} tentative{retryCount > 1 ? 's' : ''} de reconnexion
                </p>
              )}
              {networkType !== 'unknown' && (
                <p className="text-xs text-gray-500">
                  📶 Type de réseau : {networkType}
                </p>
              )}
            </div>
            
            {/* Boutons */}
            <div className="space-y-3">
              <button
                onClick={handleManualRetry}
                disabled={isRetrying || isChecking}
                className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2 text-lg"
              >
                {isRetrying || isChecking ? (
                  <>
                    <RefreshCw className="h-5 w-5 animate-spin" />
                    Vérification...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-5 w-5" />
                    Réessayer la connexion
                  </>
                )}
              </button>
              
              <button
                onClick={handleGoHome}
                disabled={!canGoHome}
                className={`w-full border py-4 rounded-lg font-bold transition flex items-center justify-center gap-2 text-lg ${
                  canGoHome
                    ? 'border-festival-gray text-gray-300 hover:bg-festival-gray'
                    : 'border-gray-600 text-gray-600 cursor-not-allowed'
                }`}
              >
                <Home className="h-5 w-5" />
                Retour à l'accueil
              </button>
            </div>
            
            {/* Message d'espoir */}
            <p className="text-xs text-gray-600 mt-6">
              Cette page disparaîtra automatiquement dès que votre connexion sera rétablie.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // BANNIÈRE FLOTTANTE
  // =====================================================
  if (isOffline && showBanner) {
    return (
      <div className="fixed top-20 left-4 right-4 md:left-auto md:right-4 md:max-w-sm z-[9998] transition-all duration-300">
        <div className="bg-festival-red/20 backdrop-blur-sm border border-festival-red/30 rounded-xl p-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-festival-red/20 rounded-full flex items-center justify-center flex-shrink-0">
              <WifiOff className="h-5 w-5 text-festival-red" />
            </div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-sm">Connexion instable</h3>
              <p className="text-gray-400 text-xs">Tentative de reconnexion en cours...</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleForceCheck}
                disabled={isChecking}
                className="p-2 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition disabled:opacity-50"
                title="Vérifier la connexion"
              >
                {isChecking ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4" />
                )}
              </button>
              <button
                onClick={handleDismissBanner}
                className="p-2 bg-gray-500/20 text-gray-400 rounded-lg hover:bg-gray-500/30 transition"
                title="Masquer"
              >
                <XCircle className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // BANNIÈRE DE QUALITÉ DE CONNEXION (si lente)
  // =====================================================
  if (!isOffline && (connectionQuality === 'slow' || connectionQuality === 'unstable')) {
    return (
      <div className="fixed top-20 left-4 right-4 md:left-auto md:right-4 md:max-w-sm z-[9997] transition-all duration-300">
        <div className="bg-yellow-500/10 backdrop-blur-sm border border-yellow-500/30 rounded-xl p-4 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-full flex items-center justify-center flex-shrink-0">
              {getQualityIcon(connectionQuality)}
            </div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-sm">
                Connexion {connectionQuality === 'slow' ? 'lente' : 'instable'}
              </h3>
              <p className="text-gray-400 text-xs">
                Certaines fonctionnalités peuvent être affectées
              </p>
            </div>
            <button
              onClick={handleForceCheck}
              disabled={isChecking}
              className="p-2 bg-yellow-500/20 text-yellow-500 rounded-lg hover:bg-yellow-500/30 transition disabled:opacity-50"
              title="Vérifier la connexion"
            >
              {isChecking ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RIEN À AFFICHER SI CONNEXION BONNE
  // =====================================================
  return null;
}