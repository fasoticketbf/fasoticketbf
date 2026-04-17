import React, { useState, useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Award, Ticket, Crown, Sparkles, Building2, Sofa, Loader, Shield, Calendar, MapPin, User, WifiOff, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

// =====================================================
// COMPOSANT D'AFFICHAGE DE TICKET/BADGE
// AVEC QR CODE SUR FOND BLANC GARANTI
// ET GESTION ROBUSTE DES TIMEOUTS (CORRIGÉE)
// =====================================================
export default function TicketDisplay({
  imageUrl,
  nom,
  categorie,
  badgeCouleur = '#FFD700',
  code,
  qrValue,
  evenementNom,
  evenementDate,
  evenementLieu,
  evenementInfos,
  beneficiaireNom,
  role,
  photoIdentiteUrl,
  avantages = [],
  utilisationsRestantes,
  utilisationsMax,
  estUtilise = false,
  estTelecharge = false,
  estScanne = false,
  expiresAt = null,
  afficheUrl
}) {
  // ========== ÉTATS ==========
  const [qrLoaded, setQrLoaded] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [photoIdentiteError, setPhotoIdentiteError] = useState(false);
  const [ticketImageError, setTicketImageError] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingTime, setLoadingTime] = useState(0);
  
  // ========== REFS ==========
  const qrContainerRef = useRef(null);
  const loadingTimeoutRef = useRef(null);
  const loadingIntervalRef = useRef(null);
  const mountedRef = useRef(true);
  const qrLoadAttemptedRef = useRef(false);

  // =====================================================
  // INITIALISATION ET NETTOYAGE
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    qrLoadAttemptedRef.current = false;
    
    // Surveillance réseau
    const handleOffline = () => setNetworkError(true);
    const handleOnline = () => {
      setNetworkError(false);
      // Si le QR n'est pas chargé et qu'il n'y a pas d'erreur, on peut réessayer
      if (!qrLoaded && !qrError && qrValue) {
        setQrError(false);
        setIsLoading(true);
        qrLoadAttemptedRef.current = false;
      }
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
      }
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }
    };
  }, [qrLoaded, qrError, qrValue]);

  // =====================================================
  // RÉINITIALISATION QUAND LE QR VALUE CHANGE
  // =====================================================
  useEffect(() => {
    if (qrValue && qrValue !== '') {
      // Réinitialiser les états quand on reçoit une nouvelle valeur QR
      setQrLoaded(false);
      setQrError(false);
      setIsLoading(true);
      setLoadingTime(0);
      qrLoadAttemptedRef.current = false;
      
      // Nettoyer les timers précédents
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
      
      // Démarrer un compteur de temps de chargement (juste pour affichage)
      loadingIntervalRef.current = setInterval(() => {
        if (mountedRef.current && !qrLoaded && !qrError) {
          setLoadingTime(prev => prev + 1);
        }
      }, 1000);
      
      // CORRECTION : Timeout beaucoup plus long (15 secondes) et ne pas afficher d'erreur
      // Le QR code finira par se charger, on garde juste le loader
      loadingTimeoutRef.current = setTimeout(() => {
        if (mountedRef.current && !qrLoaded && !qrError) {
          console.warn('⚠️ QR code prend du temps à charger, mais on continue d\'attendre...');
          // NE PAS METTRE D'ERREUR - on continue juste d'afficher le loader
          // Le QR code finira par se charger
        }
      }, 15000);
      
    } else {
      setIsLoading(false);
    }
    
    return () => {
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
    };
  }, [qrValue]);

  // =====================================================
  // CALLBACKS DE CHARGEMENT DU QR CODE
  // =====================================================
  const handleQrLoad = () => {
    if (mountedRef.current) {
      console.log('✅ QR code chargé avec succès');
      setQrLoaded(true);
      setQrError(false);
      setIsLoading(false);
      qrLoadAttemptedRef.current = true;
      
      // Nettoyer les timers
      if (loadingTimeoutRef.current) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
    }
  };

  const handleQrError = (error) => {
    if (mountedRef.current) {
      console.error('❌ Erreur chargement QR code:', error);
      
      // Si on n'a pas encore essayé de charger, on ne met pas d'erreur tout de suite
      if (!qrLoadAttemptedRef.current) {
        qrLoadAttemptedRef.current = true;
        // On laisse une chance au QR de se charger
        setTimeout(() => {
          if (mountedRef.current && !qrLoaded) {
            // Seulement après un délai on affiche l'erreur
            setQrError(true);
            setIsLoading(false);
            if (loadingIntervalRef.current) {
              clearInterval(loadingIntervalRef.current);
            }
          }
        }, 3000);
      } else {
        // Deuxième tentative échouée, on affiche l'erreur
        setQrError(true);
        setIsLoading(false);
        if (loadingIntervalRef.current) {
          clearInterval(loadingIntervalRef.current);
        }
      }
    }
  };

  // =====================================================
  // RÉESSAYER LE CHARGEMENT DU QR
  // =====================================================
  const handleRetryQr = () => {
    setQrError(false);
    setIsLoading(true);
    setLoadingTime(0);
    qrLoadAttemptedRef.current = false;
    
    // Forcer le re-render du QR code en changeant légèrement la valeur
    // (ajout d'un timestamp pour éviter le cache)
    const element = qrContainerRef.current;
    if (element) {
      const qrElement = element.querySelector('svg');
      if (qrElement) {
        qrElement.remove();
      }
    }
  };

  // =====================================================
  // FORMATAGE DES DATES
  // =====================================================
  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'EEEE dd MMMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const formatTime = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'HH:mm', { locale: fr });
    } catch {
      return '';
    }
  };

  // =====================================================
  // ICÔNE SELON LA CATÉGORIE
  // =====================================================
  const getIconeForCategorie = () => {
    switch(categorie) {
      case 'vip': return <Crown className="h-4 w-4" />;
      case 'vvip': return <Sparkles className="h-4 w-4" />;
      case 'stand': return <Building2 className="h-4 w-4" />;
      case 'salon': return <Sofa className="h-4 w-4" />;
      case 'badge': return <Award className="h-4 w-4" />;
      default: return <Ticket className="h-4 w-4" />;
    }
  };

  const getTypeLabel = () => {
    if (categorie === 'badge') return 'BADGE';
    return categorie?.toUpperCase() || 'TICKET';
  };

  // =====================================================
  // STATUT DU TICKET
  // =====================================================
  const getStatusInfo = () => {
    if (estScanne) {
      return { text: 'SCANNÉ', color: 'text-red-400', bgColor: 'bg-red-500/20', borderColor: 'border-red-500/30' };
    }
    if (estUtilise && !estScanne) {
      return { text: 'UTILISÉ', color: 'text-orange-400', bgColor: 'bg-orange-500/20', borderColor: 'border-orange-500/30' };
    }
    if (estTelecharge && !estScanne && !estUtilise) {
      return { text: 'TÉLÉCHARGÉ', color: 'text-yellow-400', bgColor: 'bg-yellow-500/20', borderColor: 'border-yellow-500/30' };
    }
    if (expiresAt && new Date(expiresAt) < new Date()) {
      return { text: 'EXPIRÉ', color: 'text-red-400', bgColor: 'bg-red-500/20', borderColor: 'border-red-500/30' };
    }
    return { text: 'VALIDE', color: 'text-green-400', bgColor: 'bg-green-500/20', borderColor: 'border-green-500/30' };
  };

  const status = getStatusInfo();
  const hasValidPhoto = photoIdentiteUrl && photoIdentiteUrl !== '' && photoIdentiteUrl !== null && !photoIdentiteError;
  const hasValidQr = qrValue && qrValue !== '';

  // =====================================================
  // RENDU
  // =====================================================
  return (
    <div className="relative rounded-2xl overflow-hidden shadow-2xl w-full" style={{ maxWidth: '1000px', marginLeft: 'auto', marginRight: 'auto' }}>
      {/* Fond avec affiche de l'événement */}
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ 
          backgroundImage: afficheUrl ? `url(${afficheUrl})` : 'none',
          filter: 'blur(8px) brightness(0.3)',
          transform: 'scale(1.1)'
        }}
      />
      
      {/* Overlay de couleur */}
      <div className="absolute inset-0 bg-black/60" />
      
      {/* Contenu principal */}
      <div className="relative z-10 p-5">
        {/* En-tête : Type et Statut */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div 
              className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5"
              style={{ backgroundColor: badgeCouleur, color: '#000' }}
            >
              {getIconeForCategorie()}
              <span>{getTypeLabel()}</span>
            </div>
            <span className="text-white font-bold text-base">{nom}</span>
          </div>
          <div className={`px-3 py-1.5 rounded-full text-xs font-bold ${status.bgColor} ${status.color} border ${status.borderColor}`}>
            {status.text}
          </div>
        </div>

        {/* Ligne 1 : Photo d'identité + QR Code + Photo du ticket */}
        <div className="flex items-stretch gap-2 mb-2">
          {/* Photo d'identité - Cadre horizontal */}
          <div className="flex-1 bg-black/40 backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden" style={{ minHeight: '120px' }}>
            {hasValidPhoto ? (
              <img 
                src={photoIdentiteUrl} 
                alt="Pièce d'identité"
                className="w-full h-full object-cover"
                onError={() => setPhotoIdentiteError(true)}
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3">
                <Shield className="h-8 w-8 text-white/30 mb-1" />
                <p className="text-white/50 text-xs text-center">Photo d'identité</p>
              </div>
            )}
          </div>

          {/* ✅ QR CODE - AVEC CADRE BLANC ÉPAIS ET FOND BLANC GARANTI */}
          <div 
            ref={qrContainerRef}
            className="flex items-center justify-center" 
            style={{ 
              width: '120px', 
              minWidth: '120px',
              backgroundColor: '#FFFFFF',
              padding: '12px',
              borderRadius: '12px',
              border: '2px solid #FFD700',
              boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
            }}
          >
            {networkError ? (
              <div className="w-[90px] h-[90px] flex flex-col items-center justify-center bg-white">
                <WifiOff className="h-6 w-6 text-gray-400 mb-1" />
                <p className="text-[8px] text-gray-400 text-center">Hors ligne</p>
              </div>
            ) : hasValidQr ? (
              !qrError ? (
                <div 
                  style={{ 
                    backgroundColor: '#FFFFFF', 
                    padding: '0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative'
                  }}
                >
                  {!qrLoaded && (
                    <div style={{ position: 'absolute', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                      <Loader className="h-5 w-5 text-gray-400 animate-spin" />
                      {loadingTime > 3 && (
                        <p className="text-[8px] text-gray-400 mt-1">Chargement...</p>
                      )}
                    </div>
                  )}
                  <QRCodeSVG 
                    key={`qr-${qrValue}`}
                    value={qrValue}
                    size={90}
                    level="H"
                    includeMargin={true}
                    bgColor="#FFFFFF"
                    fgColor="#000000"
                    onLoad={handleQrLoad}
                    onError={handleQrError}
                    style={{ opacity: qrLoaded ? 1 : 0.3 }}
                  />
                </div>
              ) : (
                <div className="w-[90px] h-[90px] flex flex-col items-center justify-center bg-white p-2">
                  <p className="text-[10px] text-gray-500 text-center mb-1">QR non chargé</p>
                  <button 
                    onClick={handleRetryQr}
                    className="text-[10px] bg-festival-yellow text-festival-black px-2 py-1 rounded hover:bg-yellow-400 transition flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Réessayer
                  </button>
                </div>
              )
            ) : (
              <div className="w-[90px] h-[90px] flex items-center justify-center bg-white">
                <Loader className="h-6 w-6 text-gray-400 animate-spin" />
              </div>
            )}
          </div>

          {/* Photo du ticket - Cadre horizontal */}
          <div className="flex-1 bg-black/40 backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden" style={{ minHeight: '120px' }}>
            {imageUrl && !ticketImageError ? (
              <img 
                src={imageUrl} 
                alt={nom}
                className="w-full h-full object-cover"
                onError={() => setTicketImageError(true)}
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3">
                <Ticket className="h-8 w-8 text-white/30 mb-1" />
                <p className="text-white/50 text-xs text-center">Image du ticket</p>
              </div>
            )}
          </div>
        </div>

        {/* Ligne 2 : Événement */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-white text-xs">
            <span className="text-festival-yellow">📋</span>
            {evenementNom && <span className="font-medium">{evenementNom}</span>}
            {evenementDate && (
              <>
                <span className="text-white/30">•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-festival-yellow" />
                  {formatDate(evenementDate)} {formatTime(evenementDate)}
                </span>
              </>
            )}
            {evenementLieu && (
              <>
                <span className="text-white/30">•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-festival-yellow" />
                  {evenementLieu}
                </span>
              </>
            )}
          </div>
          {evenementInfos && (
            <div className="text-white/40 text-xs mt-1 ml-5">{evenementInfos}</div>
          )}
        </div>

        {/* Ligne 3 : Bénéficiaire + Rôle */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2 mb-1.5">
          <div className="flex items-baseline gap-4">
            {beneficiaireNom && (
              <div className="flex items-center gap-2">
                <span className="text-festival-yellow text-xs">👤 BÉNÉFICIAIRE:</span>
                <span className="text-white font-medium text-sm">{beneficiaireNom}</span>
              </div>
            )}
            {role && (
              <div className="flex items-center gap-2">
                <span className="text-festival-yellow text-xs">🎭 RÔLE:</span>
                <span className="text-white text-sm">{role}</span>
              </div>
            )}
          </div>
        </div>

        {/* Ligne 4 : Code unique */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="text-festival-yellow text-xs">🔑 CODE UNIQUE:</span>
            <span className="text-festival-yellow font-mono text-sm tracking-wider">{code}</span>
          </div>
        </div>

        {/* Pied de page */}
        <div className="mt-3 text-center">
          <p className="text-festival-yellow text-[10px]">
            FASO TICKET - Billetterie sécurisée
          </p>
        </div>
      </div>
    </div>
  );
}