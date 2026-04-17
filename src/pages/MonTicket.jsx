import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Download, AlertCircle, Phone, ArrowLeft, Loader, 
  MessageCircle, CheckCircle, RefreshCw, WifiOff, Home
} from 'lucide-react';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import TicketDisplay from '../components/TicketDisplay';
import TicketDisplayAchat from '../components/TicketDisplayAchat';
import { useAuth } from '../context/AuthContext';

// =====================================================
// DÉTECTION DE L'APPAREIL
// =====================================================
const detectDevice = () => {
  const ua = navigator.userAgent;
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua);
  return { isMobile };
};

const device = detectDevice();

// =====================================================
// CONFIGURATION ADAPTATIVE
// =====================================================
const ADAPTIVE_CONFIG = {
  maxRetries: device.isMobile ? 5 : 3,
  retryDelay: device.isMobile ? 2000 : 1000,
  redirectDelay: device.isMobile ? 3000 : 2000,
  qrCheckInterval: 200
};

// =====================================================
// FONCTIONS UTILITAIRES
// =====================================================
const isUUID = (str) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

const is24CharCode = (str) => {
  const codeRegex = /^[A-Z0-9]{24}$/i;
  return codeRegex.test(str);
};

export default function MonTicket() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { initialized, loading: authLoading } = useAuth();
  
  // ========== ÉTATS ==========
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [vente, setVente] = useState(null);
  const [event, setEvent] = useState(null);
  const [ticketType, setTicketType] = useState(null);
  const [organisateur, setOrganisateur] = useState(null);
  const [alreadyDownloaded, setAlreadyDownloaded] = useState(false);
  const [contactInfo, setContactInfo] = useState(null);
  const [isCodeRedeem, setIsCodeRedeem] = useState(false);
  const [codeData, setCodeData] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [qrReady, setQrReady] = useState(false);
  const [pageReady, setPageReady] = useState(false);
  const [qrValue, setQrValue] = useState('');
  const [networkError, setNetworkError] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [ticketNotFound, setTicketNotFound] = useState(false);
  const [fetchAttempts, setFetchAttempts] = useState(0);
  const [showContactOptions, setShowContactOptions] = useState(false);
  
  // ========== REFS ==========
  const ticketRef = useRef(null);
  const downloadMarked = useRef(false);
  const redirectTimeoutRef = useRef(null);
  const qrCheckInterval = useRef(null);
  const mountedRef = useRef(true);
  const retryTimeoutRef = useRef(null);
  const fetchInProgress = useRef(false);

  // =====================================================
  // NETTOYAGE
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    
    const handleOffline = () => {
      setIsOffline(true);
      setNetworkError(true);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setNetworkError(false);
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    setIsOffline(!navigator.onLine);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
    };
  }, []);

  // =====================================================
  // INITIALISATION
  // =====================================================
  useEffect(() => {
    if (initialized && !authLoading) {
      setPageReady(true);
    }
  }, [initialized, authLoading]);

  useEffect(() => {
    if (!pageReady) return;
    
    if (id) {
      fetchTicketWithRetry();
    } else {
      const lastId = localStorage.getItem('lastTicketId');
      if (lastId) {
        navigate(`/verify/${lastId}`, { replace: true });
      } else {
        setError('Ticket non trouvé');
        setLoading(false);
      }
    }
  }, [id, pageReady]);

  // =====================================================
  // SURVEILLANCE DU QR CODE
  // =====================================================
  useEffect(() => {
    if (!ticketRef.current) {
      setQrReady(false);
      return;
    }
    
    setQrReady(false);
    if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    
    qrCheckInterval.current = setInterval(() => {
      if (ticketRef.current) {
        const qrSvg = ticketRef.current.querySelector('svg');
        if (qrSvg && qrSvg.getBoundingClientRect().width > 0) {
          setQrReady(true);
          clearInterval(qrCheckInterval.current);
        }
      }
    }, ADAPTIVE_CONFIG.qrCheckInterval);
    
    return () => {
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [vente, codeData, ticketType, qrValue, pageReady]);

  // =====================================================
  // FETCH AVEC RETRY AUTOMATIQUE
  // =====================================================
  const fetchTicketWithRetry = async () => {
    if (fetchInProgress.current) return;
    fetchInProgress.current = true;
    
    const maxAttempts = ADAPTIVE_CONFIG.maxRetries;
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        setFetchAttempts(attempt + 1);
        const success = await fetchTicket();
        
        if (success) {
          fetchInProgress.current = false;
          return;
        }
        
        if (attempt < maxAttempts - 1) {
          await new Promise(resolve => {
            retryTimeoutRef.current = setTimeout(resolve, ADAPTIVE_CONFIG.retryDelay * (attempt + 1));
          });
        }
      } catch (error) {
        console.error(`Tentative ${attempt + 1} échouée:`, error);
      }
    }
    
    fetchInProgress.current = false;
    setTicketNotFound(true);
    setLoading(false);
  };

  const fetchTicket = async () => {
    try {
      setLoading(true);
      setError(null);

      if (!id) {
        throw new Error('Aucun ID fourni');
      }

      // Vérifier si c'est un code à 24 caractères
      if (is24CharCode(id)) {
        setIsCodeRedeem(true);
        
        const { data: codeInfo, error: codeError } = await supabase
          .from('codes')
          .select(`
            *,
            organisateur:organisateur_id (
              nom_structure, telephone, num_orange, nom_paiement
            )
          `)
          .eq('code', id.toUpperCase())
          .maybeSingle();

        if (codeError) throw codeError;

        if (!codeInfo) {
          throw new Error('Code invalide ou inexistant');
        }

        setCodeData(codeInfo);
        setAlreadyDownloaded(codeInfo.utilisations_restantes === 0);
        
        if (codeInfo.organisateur) {
          setContactInfo({
            telephone: codeInfo.organisateur.num_orange || codeInfo.organisateur.telephone || '01765372',
            nom: codeInfo.organisateur.nom_structure,
            nom_paiement: codeInfo.organisateur.nom_paiement
          });
        }
        
        if (codeInfo.evenement_id) {
          const { data: eventData } = await supabase
            .from('evenements')
            .select('*')
            .eq('id', codeInfo.evenement_id)
            .maybeSingle();
          if (eventData) setEvent(eventData);
        }
        
        if (codeInfo.type === 'badge') {
          setTicketType({
            nom: codeInfo.nom,
            categorie: 'badge',
            badge_couleur: '#FFD700',
            image_url: codeInfo.image_url,
            avantages: codeInfo.avantages || [],
            photo_identite_url: codeInfo.photo_identite_url
          });
        } else {
          setTicketType({
            nom: codeInfo.nom,
            categorie: 'simple',
            badge_couleur: '#FFD700',
            image_url: codeInfo.image_url,
            avantages: codeInfo.avantages || [],
            photo_identite_url: codeInfo.photo_identite_url
          });
        }
        
        const generatedQrValue = `${window.location.origin}/verify/${codeInfo.code}`;
        setQrValue(generatedQrValue);
        
        setLoading(false);
        return true;
      }

      // Sinon, c'est un UUID → récupération normale dans ventes
      const { data: venteData, error: venteError } = await supabase
        .from('ventes')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (venteError) throw venteError;

      if (!venteData) {
        const lastId = localStorage.getItem('lastTicketId');
        if (lastId === id) {
          setContactInfo({
            telephone: localStorage.getItem('lastTicketOrganisateurTel') || '01765372',
            message: 'Votre ticket a bien été créé mais ne peut pas être chargé pour le moment.'
          });
          setError('TICKET_CREATED_BUT_NOT_FOUND');
          setLoading(false);
          return false;
        }
        setError('Ticket non trouvé');
        setLoading(false);
        return false;
      }

      setVente(venteData);
      setAlreadyDownloaded(venteData.est_telecharge || false);

      if (venteData.evenement_id) {
        const { data: eventData } = await supabase
          .from('evenements')
          .select('*')
          .eq('id', venteData.evenement_id)
          .maybeSingle();
        if (eventData) setEvent(eventData);
      }

      if (venteData.ticket_type_id) {
        const { data: typeData } = await supabase
          .from('ticket_types')
          .select('*')
          .eq('id', venteData.ticket_type_id)
          .maybeSingle();
        if (typeData) setTicketType(typeData);
      }

      if (venteData.organisateur_id) {
        const { data: orgData } = await supabase
          .from('profiles')
          .select('nom_structure, telephone, num_orange, nom_paiement')
          .eq('id', venteData.organisateur_id)
          .maybeSingle();
        if (orgData) {
          setOrganisateur(orgData);
          setContactInfo({
            telephone: orgData.num_orange || orgData.telephone || '01765372',
            nom: orgData.nom_structure,
            nom_paiement: orgData.nom_paiement
          });
        } else {
          setContactInfo({
            telephone: localStorage.getItem('lastTicketOrganisateurTel') || '01765372',
            nom: 'Organisateur'
          });
        }
      } else {
        setContactInfo({
          telephone: localStorage.getItem('lastTicketOrganisateurTel') || '01765372',
          nom: 'Organisateur'
        });
      }

      const generatedQrValue = `${window.location.origin}/verify/${venteData.id}`;
      setQrValue(generatedQrValue);

      setLoading(false);
      return true;

    } catch (error) {
      console.error('Erreur fetchTicket:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setNetworkError(true);
      }
      
      return false;
    }
  };

  // =====================================================
  // MARQUER COMME TÉLÉCHARGÉ
  // =====================================================
  const markAsDownloaded = async () => {
    if (downloadMarked.current) return;
    if (alreadyDownloaded) return;
    
    downloadMarked.current = true;
    
    try {
      if (isCodeRedeem && codeData?.id) {
        const { error } = await supabase
          .from('codes')
          .update({ 
            utilisations_restantes: codeData.utilisations_restantes - 1,
            updated_at: new Date().toISOString()
          })
          .eq('id', codeData.id);
        
        if (error) throw error;
        setAlreadyDownloaded(true);
        return true;
        
      } else if (vente?.id) {
        const { error } = await supabase
          .from('ventes')
          .update({ est_telecharge: true })
          .eq('id', vente.id);
        
        if (error) throw error;
        setAlreadyDownloaded(true);
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.error('❌ Erreur marquage:', error);
      return false;
    } finally {
      setTimeout(() => {
        downloadMarked.current = false;
      }, 1000);
    }
  };

  // =====================================================
  // TÉLÉCHARGEMENT DU TICKET
  // =====================================================
  const handleDownload = async () => {
    if (!ticketRef.current) {
      toast.error('Ticket non prêt');
      return;
    }
    if (alreadyDownloaded) {
      toast.error(device.isMobile ? 'Déjà téléchargé' : 'Ticket déjà téléchargé');
      return;
    }
    if (!qrReady) {
      toast.info('Génération du QR code en cours...');
      return;
    }
    if (downloading) {
      toast.info('Téléchargement en cours...');
      return;
    }
    if (isOffline) {
      toast.error('Pas de connexion internet');
      return;
    }

    setDownloading(true);
    
    try {
      toast.loading('Génération de l\'image...', { id: 'download' });
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const canvas = await html2canvas(ticketRef.current, {
        scale: device.isMobile ? 1.5 : 2,
        backgroundColor: '#000000',
        logging: false,
        allowTaint: true,
        useCORS: true,
        windowWidth: ticketRef.current.scrollWidth,
        windowHeight: ticketRef.current.scrollHeight
      });

      const link = document.createElement('a');
      const fileName = isCodeRedeem 
        ? `${codeData?.type === 'badge' ? 'badge' : 'ticket'}-${id}.png`
        : `ticket-${vente?.transaction_id || 'ticket'}.png`;
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      const marked = await markAsDownloaded();
      
      if (marked) {
        toast.success('Ticket téléchargé !', { id: 'download' });
        setAlreadyDownloaded(true);
        if (vente) {
          setVente({ ...vente, est_telecharge: true });
        }
      } else {
        toast.warning('Ticket téléchargé mais non enregistré. Contactez le support.', { id: 'download' });
      }
      
    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      toast.error('Erreur lors du téléchargement. Réessayez.', { id: 'download' });
    } finally {
      setDownloading(false);
    }
  };

  // =====================================================
  // CONTACTER L'ORGANISATEUR
  // =====================================================
  const contacterOrganisateur = () => {
    const tel = contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01765372';
    window.location.href = `tel:${tel}`;
  };

  const contacterWhatsApp = () => {
    const tel = contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01765372';
    const message = encodeURIComponent(`Bonjour, j'ai besoin d'aide pour mon ticket.`);
    window.open(`https://wa.me/${tel}?text=${message}`, '_blank');
  };

  // =====================================================
  // RÉESSAYER LE CHARGEMENT
  // =====================================================
  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    setTicketNotFound(false);
    setError(null);
    setNetworkError(false);
    setFetchAttempts(0);
    fetchTicketWithRetry();
  };

  // =====================================================
  // RETOUR À L'ACCUEIL
  // =====================================================
  const handleGoHome = () => {
    navigate('/');
  };

  // =====================================================
  // RENDU - CHARGEMENT
  // =====================================================
  if (!pageReady || loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">
            {!pageReady ? 'Chargement de l\'application...' : 
             fetchAttempts > 1 ? `Tentative ${fetchAttempts}/${ADAPTIVE_CONFIG.maxRetries}...` : 
             'Chargement de votre ticket...'}
          </p>
          {fetchAttempts > 0 && (
            <p className="text-xs text-gray-500 mt-2">
              Connexion lente, patientez...
            </p>
          )}
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - ERREUR RÉSEAU
  // =====================================================
  if (networkError && !ticketNotFound) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 text-center">
            <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Connexion perdue</h2>
            <p className="text-gray-400 mb-6">
              Vérifiez votre connexion internet et réessayez.
            </p>
            <button
              onClick={handleRetry}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 mx-auto"
            >
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - TICKET EN ATTENTE (VOUS AIMEZ CETTE PARTIE)
  // =====================================================
  if (error === 'TICKET_CREATED_BUT_NOT_FOUND' || ticketNotFound) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-yellow-500/30 text-center">
            <AlertCircle className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Ticket en attente de chargement</h2>
            <p className="text-gray-400 mb-4">
              {contactInfo?.message || 'Votre paiement a bien été validé mais le ticket ne peut pas être chargé pour le moment.'}
            </p>
            
            {fetchAttempts > 0 && (
              <p className="text-xs text-yellow-500 mb-4">
                Tentative {fetchAttempts}/{ADAPTIVE_CONFIG.maxRetries}
              </p>
            )}
            
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-300 mb-2">
                <span className="font-bold text-festival-yellow">📞 Contactez l'organisateur :</span>
              </p>
              
              {!showContactOptions ? (
                <button
                  onClick={() => setShowContactOptions(true)}
                  className="w-full bg-festival-yellow/20 text-festival-yellow py-3 rounded-lg hover:bg-festival-yellow/30 transition flex items-center justify-center gap-2"
                >
                  <Phone className="h-5 w-5" />
                  Voir les contacts
                </button>
              ) : (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={contacterOrganisateur}
                    className="flex items-center justify-center gap-2 bg-festival-yellow/20 text-festival-yellow py-3 rounded-lg hover:bg-festival-yellow/30 transition"
                  >
                    <Phone className="h-5 w-5" />
                    Appeler {contactInfo?.telephone || 'l\'organisateur'}
                  </button>
                  <button
                    onClick={contacterWhatsApp}
                    className="flex items-center justify-center gap-2 bg-green-500/20 text-green-500 py-3 rounded-lg hover:bg-green-500/30 transition"
                  >
                    <MessageCircle className="h-5 w-5" />
                    WhatsApp
                  </button>
                </div>
              )}
            </div>
            
            <div className="flex flex-col gap-3">
              <button
                onClick={handleRetry}
                className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center justify-center gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                Réessayer
              </button>
              <button
                onClick={handleGoHome}
                className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition flex items-center justify-center gap-2"
              >
                <Home className="h-4 w-4" />
                Retour à l'accueil
              </button>
            </div>
            
            <p className="text-xs text-gray-500 mt-6">
              Si le problème persiste, contactez l'organisateur.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - TICKET NON TROUVÉ
  // =====================================================
  if (error || (!vente && !codeData)) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Ticket non trouvé</h2>
            <p className="text-gray-400 mb-6">
              Désolé, nous n'avons pas pu trouver votre ticket.
            </p>
            <button
              onClick={() => navigate('/boutique')}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Retour à la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - TICKET NORMAL
  // =====================================================
  const finalQrValue = qrValue;
  const displayName = isCodeRedeem
    ? (codeData?.utilisateur_nom || 'Bénéficiaire')
    : vente?.nom_acheteur;

  const isUsed = isCodeRedeem
    ? (codeData?.utilisations_restantes === 0)
    : (vente?.is_scanned || false);

  const TicketComponent = isCodeRedeem ? TicketDisplay : TicketDisplayAchat;

  return (
    <div className="min-h-screen bg-festival-black py-6 md:py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <button
          onClick={() => navigate('/boutique')}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-4 md:mb-8"
          style={{ minHeight: 44, minWidth: 44 }}
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="hidden sm:inline">Retour à la boutique</span>
        </button>

        <div className="text-center mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
            Merci {displayName} ! 🎉
          </h1>
          <p className="text-gray-400 text-sm md:text-base">
            Voici votre {isCodeRedeem ? (codeData?.type === 'badge' ? 'badge' : 'ticket') : 'ticket'} pour {event?.nom || 'l\'événement'}
          </p>
          {alreadyDownloaded && (
            <div className="mt-3 inline-flex items-center gap-2 bg-yellow-500/20 text-yellow-500 px-4 py-2 rounded-full text-sm">
              <AlertCircle className="h-4 w-4" />
              {isCodeRedeem ? 'Code déjà utilisé' : 'Ticket déjà téléchargé'}
            </div>
          )}
          {!qrReady && !alreadyDownloaded && !isOffline && (
            <div className="mt-3 inline-flex items-center gap-2 bg-festival-yellow/20 text-festival-yellow px-4 py-2 rounded-full text-sm animate-pulse">
              <Loader className="h-4 w-4 animate-spin" />
              Préparation du QR code...
            </div>
          )}
          {isOffline && (
            <div className="mt-3 inline-flex items-center gap-2 bg-red-500/20 text-red-500 px-4 py-2 rounded-full text-sm">
              <WifiOff className="h-4 w-4" />
              Mode hors ligne
            </div>
          )}
        </div>

        <div ref={ticketRef}>
          <TicketComponent
            {...(isCodeRedeem ? {
              imageUrl: ticketType?.image_url,
              nom: ticketType?.nom || 'Ticket',
              categorie: ticketType?.categorie || 'simple',
              badgeCouleur: ticketType?.badge_couleur || '#FFD700',
              code: codeData?.code,
              qrValue: finalQrValue,
              evenementNom: event?.nom,
              evenementDate: event?.date_event,
              evenementLieu: event?.lieu,
              evenementInfos: event?.infos_supplementaires,
              beneficiaireNom: codeData?.utilisateur_nom,
              role: codeData?.role,
              photoIdentiteUrl: ticketType?.photo_identite_url,
              utilisationsRestantes: codeData?.utilisations_restantes,
              utilisationsMax: codeData?.utilisations_max,
              estUtilise: isUsed,
              estTelecharge: alreadyDownloaded,
              estScanne: isUsed,
              expiresAt: codeData?.expires_at,
              afficheUrl: event?.affiche_url
            } : {
              imageUrl: ticketType?.image_url,
              nom: ticketType?.nom || 'Ticket',
              categorie: ticketType?.categorie || 'simple',
              badgeCouleur: ticketType?.badge_couleur || '#FFD700',
              transactionId: vente?.transaction_id,
              qrValue: finalQrValue,
              evenementNom: event?.nom,
              evenementDate: event?.date_event,
              evenementLieu: event?.lieu,
              evenementInfos: event?.infos_supplementaires,
              acheteurNom: vente?.nom_acheteur,
              acheteurWhatsapp: vente?.whatsapp_acheteur,
              estUtilise: isUsed,
              estTelecharge: alreadyDownloaded,
              estScanne: isUsed,
              afficheUrl: event?.affiche_url,
              dateAchat: vente?.created_at,
              montant: vente?.montant_paye
            })}
          />
        </div>

        <div className="flex justify-center mt-6 md:mt-8 mb-6 md:mb-8">
          <button
            onClick={handleDownload}
            disabled={alreadyDownloaded || downloading || !qrReady || isOffline}
            className={`px-6 md:px-8 py-3 md:py-4 rounded-lg font-bold flex items-center gap-2 transition ${
              alreadyDownloaded || downloading || !qrReady || isOffline
                ? 'bg-gray-600 text-gray-300 cursor-not-allowed' 
                : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
            }`}
            style={{ minHeight: device.isMobile ? 48 : 56 }}
          >
            {downloading ? (
              <><Loader className="h-5 w-5 animate-spin" /> Génération...</>
            ) : isOffline ? (
              <><WifiOff className="h-5 w-5" /> Hors ligne</>
            ) : (
              <><Download className="h-5 w-5" />
              {alreadyDownloaded 
                ? (isCodeRedeem ? 'Code déjà utilisé' : 'Ticket déjà téléchargé') 
                : (isCodeRedeem ? 'Télécharger mon badge/ticket' : 'Télécharger le ticket')}
              </>
            )}
          </button>
        </div>

        <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 md:p-6 max-w-2xl mx-auto mb-4">
          <div className="flex gap-3 md:gap-4">
            <AlertCircle className="h-5 w-5 md:h-6 md:w-6 text-festival-yellow flex-shrink-0" />
            <div>
              <h3 className="text-white font-bold mb-2 text-sm md:text-base">
                {alreadyDownloaded 
                  ? (isCodeRedeem ? '⚠️ Code déjà utilisé' : '⚠️ Ticket déjà téléchargé')
                  : (isCodeRedeem ? '📱 Téléchargez votre badge/ticket' : '📱 Téléchargez votre ticket')}
              </h3>
              <p className="text-gray-300 text-xs md:text-sm mb-3 md:mb-4">
                {alreadyDownloaded 
                  ? (isCodeRedeem 
                      ? 'Si vous n\'avez pas téléchargé ce badge/ticket, contactez l\'organisateur immédiatement.'
                      : 'Si vous n\'avez pas téléchargé ce ticket, contactez l\'organisateur immédiatement.')
                  : (isCodeRedeem
                      ? 'Téléchargez votre badge/ticket pour l\'avoir sur votre téléphone.'
                      : 'Téléchargez votre ticket pour l\'avoir sur votre téléphone.')}
              </p>
              <div className="flex items-center gap-2 text-xs md:text-sm">
                <Phone className="h-4 w-4 text-festival-yellow" />
                <span className="text-gray-400">
                  Contact organisateur : {contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01 765 372'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4 md:p-6 max-w-2xl mx-auto">
          <div className="flex gap-3 md:gap-4">
            <AlertCircle className="h-5 w-5 md:h-6 md:w-6 text-festival-red flex-shrink-0" />
            <div>
              <h3 className="text-white font-bold mb-2 text-sm md:text-base">Important : Ticket à usage unique</h3>
              <p className="text-gray-300 text-xs md:text-sm">
                Ce QR code est unique et sera scanné à l'entrée. 
                <span className="text-festival-red font-bold"> Ne le partagez pas !</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-3 sm:gap-4 mt-6">
          <button
            onClick={contacterWhatsApp}
            className="flex items-center justify-center gap-2 bg-green-500/20 text-green-500 px-4 md:px-6 py-3 rounded-lg hover:bg-green-500/30 transition"
            style={{ minHeight: device.isMobile ? 48 : 44 }}
          >
            <MessageCircle className="h-5 w-5" />
            WhatsApp
          </button>
          <button
            onClick={contacterOrganisateur}
            className="flex items-center justify-center gap-2 bg-festival-yellow/20 text-festival-yellow px-4 md:px-6 py-3 rounded-lg hover:bg-festival-yellow/30 transition"
            style={{ minHeight: device.isMobile ? 48 : 44 }}
          >
            <Phone className="h-5 w-5" />
            Appeler
          </button>
        </div>
      </div>
    </div>
  );
}