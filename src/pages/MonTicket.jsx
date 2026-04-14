import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Download, AlertCircle, Phone, ArrowLeft, Loader, 
  MessageCircle, CheckCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import TicketDisplay from '../components/TicketDisplay';
import TicketDisplayAchat from '../components/TicketDisplayAchat';
import { useAuth } from '../context/AuthContext';

// Fonction pour détecter si une chaîne est un UUID
const isUUID = (str) => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
};

// Fonction pour détecter si une chaîne est un code à 24 caractères
const is24CharCode = (str) => {
  const codeRegex = /^[A-Z0-9]{24}$/i;
  return codeRegex.test(str);
};

export default function MonTicket() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { initialized, loading: authLoading } = useAuth();
  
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
  
  const ticketRef = useRef(null);
  const downloadMarked = useRef(false);
  const redirectTimeoutRef = useRef(null);
  const qrCheckInterval = useRef(null);

  console.log('🔍 MonTicket - ID reçu:', id);
  console.log('🔍 MonTicket - initialized:', initialized);
  console.log('🔍 MonTicket - authLoading:', authLoading);

  useEffect(() => {
    if (initialized && !authLoading) {
      setPageReady(true);
    }
  }, [initialized, authLoading]);

  useEffect(() => {
    if (!pageReady) return;
    
    if (id) {
      fetchTicket();
    } else {
      const lastId = localStorage.getItem('lastTicketId');
      if (lastId) {
        console.log('🔄 Redirection vers le dernier ticket:', lastId);
        navigate(`/verify/${lastId}`, { replace: true });
      } else {
        setError('Ticket non trouvé');
        setLoading(false);
      }
    }
    
    return () => {
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [id, pageReady]);

  // Surveiller l'apparition du QR code dans le DOM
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
          console.log('✅ QR Code détecté dans le DOM');
          setQrReady(true);
          clearInterval(qrCheckInterval.current);
        }
      }
    }, 200);
    
    return () => {
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [vente, codeData, ticketType, qrValue, pageReady]);

  const fetchTicket = async (attempt = 0) => {
    try {
      setLoading(true);
      setError(null);

      if (!id) {
        throw new Error('Aucun ID fourni');
      }

      // Vérifier si c'est un code à 24 chiffres
      if (is24CharCode(id)) {
        console.log('🔍 Code à 24 chiffres détecté, récupération via le code...');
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
        
        // Générer la valeur du QR code pour le code
        const generatedQrValue = `${window.location.origin}/verify/${codeInfo.code}`;
        setQrValue(generatedQrValue);
        console.log('🔍 QR Code valeur (code):', generatedQrValue);
        
        setLoading(false);
        return;
      }

      // Sinon, c'est un UUID → récupération normale dans ventes
      console.log('🔍 UUID détecté, récupération dans la table ventes...');
      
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
          return;
        }
        setError('Ticket non trouvé');
        setLoading(false);
        return;
      }

      console.log('✅ Vente trouvée:', venteData.id);
      setVente(venteData);
      setAlreadyDownloaded(venteData.est_telecharge || false);
      console.log('📊 État initial est_telecharge:', venteData.est_telecharge);

      if (venteData.evenement_id) {
        const { data: eventData } = await supabase
          .from('evenements')
          .select('*')
          .eq('id', venteData.evenement_id)
          .maybeSingle();
        if (eventData) {
          console.log('✅ Événement trouvé:', eventData.nom);
          setEvent(eventData);
        }
      }

      if (venteData.ticket_type_id) {
        const { data: typeData } = await supabase
          .from('ticket_types')
          .select('*')
          .eq('id', venteData.ticket_type_id)
          .maybeSingle();
        if (typeData) {
          console.log('✅ Type de ticket trouvé:', typeData.nom);
          setTicketType(typeData);
        }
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

      // Générer la valeur du QR code pour le ticket acheté
      const generatedQrValue = `${window.location.origin}/verify/${venteData.id}`;
      setQrValue(generatedQrValue);
      console.log('🔍 QR Code valeur (achat):', generatedQrValue);
      console.log('🔍 venteData.id:', venteData.id);

      setLoading(false);

    } catch (error) {
      console.error('Erreur fetchTicket:', error);
      
      if (attempt < 2) {
        console.log(`🔄 Tentative ${attempt + 1}/2, rechargement dans 1s...`);
        setTimeout(() => fetchTicket(attempt + 1), 1000);
        return;
      }
      
      const lastId = localStorage.getItem('lastTicketId');
      if (lastId === id) {
        setContactInfo({
          telephone: localStorage.getItem('lastTicketOrganisateurTel') || '01765372',
          message: 'Votre ticket a bien été créé mais ne peut pas être chargé pour le moment.'
        });
        setError('TICKET_CREATED_BUT_NOT_FOUND');
      } else {
        setError('Ticket non trouvé');
      }
      setLoading(false);
    }
  };

  const markAsDownloaded = async () => {
    console.log('🔍 markAsDownloaded appelé');
    if (downloadMarked.current) return;
    if (alreadyDownloaded) return;
    
    downloadMarked.current = true;
    
    try {
      if (isCodeRedeem && codeData?.id) {
        console.log('📡 Mise à jour du code (utilisations_restantes)');
        const { error } = await supabase
          .from('codes')
          .update({ 
            utilisations_restantes: codeData.utilisations_restantes - 1,
            updated_at: new Date().toISOString()
          })
          .eq('id', codeData.id);
        
        if (error) throw error;
        setAlreadyDownloaded(true);
        console.log('✅ Code marqué comme utilisé');
        return true;
        
      } else if (vente?.id) {
        console.log('📡 Mise à jour de la vente (est_telecharge)');
        const { error } = await supabase
          .from('ventes')
          .update({ est_telecharge: true })
          .eq('id', vente.id);
        
        if (error) throw error;
        setAlreadyDownloaded(true);
        console.log('✅ Vente marquée comme téléchargée');
        return true;
      }
      
      console.log('❌ Aucune condition remplie pour le marquage');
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

  const handleDownload = async () => {
    console.log('📸 handleDownload appelé');
    console.log('  - ticketRef.current:', !!ticketRef.current);
    console.log('  - alreadyDownloaded:', alreadyDownloaded);
    console.log('  - qrReady:', qrReady);
    console.log('  - downloading:', downloading);
    console.log('  - qrValue:', qrValue);
    
    if (!ticketRef.current) {
      toast.error('Ticket non prêt');
      return;
    }
    if (alreadyDownloaded) {
      toast.info('Ticket déjà téléchargé');
      return;
    }
    if (!qrReady) {
      toast.info('Génération du QR code en cours, veuillez patienter...');
      return;
    }
    if (downloading) {
      toast.info('Téléchargement en cours...');
      return;
    }

    setDownloading(true);
    
    try {
      toast.loading('Génération de l\'image...', { id: 'download' });
      
      console.log('📸 Capture du ticket...');
      
      // Attendre un peu pour que tout soit bien chargé
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const canvas = await html2canvas(ticketRef.current, {
        scale: 2,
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
      console.log('💾 Fichier téléchargé:', fileName);
      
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

  const contacterOrganisateur = () => {
    const tel = contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01765372';
    window.location.href = `tel:${tel}`;
  };

  const contacterWhatsApp = () => {
    const tel = contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01765372';
    const message = encodeURIComponent(`Bonjour, j'ai acheté un ticket pour l'événement "${event?.nom}" mais je n'arrive pas à le télécharger. Mon numéro WhatsApp est ${vente?.whatsapp_acheteur}. Merci de m'aider.`);
    window.open(`https://wa.me/${tel}?text=${message}`, '_blank');
  };

  const handleRetry = () => {
    setRetryCount(prev => prev + 1);
    fetchTicket();
  };

  // Attendre que l'auth soit prête
  if (!pageReady) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement de l'application...</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement de votre ticket...</p>
        </div>
      </div>
    );
  }

  if (error === 'TICKET_CREATED_BUT_NOT_FOUND') {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-yellow-500/30 text-center">
            <AlertCircle className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Ticket en attente de chargement</h2>
            <p className="text-gray-400 mb-4">
              {contactInfo?.message || 'Votre paiement a bien été validé mais le ticket ne peut pas être chargé pour le moment.'}
            </p>
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
              <p className="text-sm text-gray-300 mb-2">
                <span className="font-bold text-festival-yellow">Contactez l'organisateur :</span>
              </p>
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
            </div>
            <div className="flex gap-3 justify-center">
              <button
                onClick={handleRetry}
                className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
              >
                Réessayer
              </button>
              <button
                onClick={() => navigate('/boutique')}
                className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition"
              >
                Retour à la boutique
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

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

  // Valeur finale du QR code (déjà calculée dans fetchTicket)
  const finalQrValue = qrValue;
  const displayName = isCodeRedeem
    ? (codeData?.utilisateur_nom || 'Bénéficiaire')
    : vente?.nom_acheteur;

  const isUsed = isCodeRedeem
    ? (codeData?.utilisations_restantes === 0)
    : (vente?.is_scanned || false);

  // Choisir le bon composant d'affichage
  const TicketComponent = isCodeRedeem ? TicketDisplay : TicketDisplayAchat;

  console.log('🎫 Rendu du ticket - qrValue:', finalQrValue);
  console.log('🎫 Rendu du ticket - qrReady:', qrReady);

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <button
          onClick={() => navigate('/boutique')}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-8"
        >
          <ArrowLeft className="h-5 w-5" />
          Retour à la boutique
        </button>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Merci {displayName} ! 🎉
          </h1>
          <p className="text-gray-400">
            Voici votre {isCodeRedeem ? (codeData?.type === 'badge' ? 'badge' : 'ticket') : 'ticket'} pour {event?.nom || 'l\'événement'}
          </p>
          {alreadyDownloaded && (
            <div className="mt-3 inline-flex items-center gap-2 bg-yellow-500/20 text-yellow-500 px-4 py-2 rounded-full text-sm">
              <AlertCircle className="h-4 w-4" />
              {isCodeRedeem ? 'Code déjà utilisé' : 'Ticket déjà téléchargé'}
            </div>
          )}
          {!qrReady && !alreadyDownloaded && (
            <div className="mt-3 inline-flex items-center gap-2 bg-festival-yellow/20 text-festival-yellow px-4 py-2 rounded-full text-sm animate-pulse">
              <Loader className="h-4 w-4 animate-spin" />
              Préparation du QR code...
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

        <div className="flex justify-center mt-8 mb-8">
          <button
            onClick={handleDownload}
            disabled={alreadyDownloaded || downloading || !qrReady}
            className={`px-8 py-4 rounded-lg font-bold flex items-center gap-2 transition ${
              alreadyDownloaded || downloading || !qrReady
                ? 'bg-gray-600 text-gray-300 cursor-not-allowed' 
                : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
            }`}
          >
            {downloading ? (
              <><Loader className="h-5 w-5 animate-spin" /> Génération...</>
            ) : (
              <><Download className="h-5 w-5" />
              {alreadyDownloaded 
                ? (isCodeRedeem ? 'Code déjà utilisé' : 'Ticket déjà téléchargé') 
                : (isCodeRedeem ? 'Télécharger mon badge/ticket' : 'Télécharger le ticket')}
              </>
            )}
          </button>
        </div>

        <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-6 max-w-2xl mx-auto mb-4">
          <div className="flex gap-4">
            <AlertCircle className="h-6 w-6 text-festival-yellow flex-shrink-0" />
            <div>
              <h3 className="text-white font-bold mb-2">
                {alreadyDownloaded 
                  ? (isCodeRedeem ? '⚠️ Code déjà utilisé' : '⚠️ Ticket déjà téléchargé')
                  : (isCodeRedeem ? '📱 Téléchargez votre badge/ticket' : '📱 Téléchargez votre ticket')}
              </h3>
              <p className="text-gray-300 text-sm mb-4">
                {alreadyDownloaded 
                  ? (isCodeRedeem 
                      ? 'Si vous n\'avez pas téléchargé ce badge/ticket, contactez l\'organisateur immédiatement.'
                      : 'Si vous n\'avez pas téléchargé ce ticket, contactez l\'organisateur immédiatement.')
                  : (isCodeRedeem
                      ? 'Téléchargez votre badge/ticket pour l\'avoir sur votre téléphone.'
                      : 'Téléchargez votre ticket pour l\'avoir sur votre téléphone.')}
              </p>
              <div className="flex items-center gap-2 text-sm">
                <Phone className="h-4 w-4 text-festival-yellow" />
                <span className="text-gray-400">
                  Contact organisateur : {contactInfo?.telephone || organisateur?.num_orange || organisateur?.telephone || '01 765 372'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-6 max-w-2xl mx-auto">
          <div className="flex gap-4">
            <AlertCircle className="h-6 w-6 text-festival-red flex-shrink-0" />
            <div>
              <h3 className="text-white font-bold mb-2">Important : Ticket à usage unique</h3>
              <p className="text-gray-300 text-sm">
                Ce QR code est unique et sera scanné à l'entrée. 
                <span className="text-festival-red font-bold"> Ne le partagez pas !</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex justify-center gap-4 mt-6">
          <button
            onClick={contacterWhatsApp}
            className="flex items-center gap-2 bg-green-500/20 text-green-500 px-6 py-3 rounded-lg hover:bg-green-500/30 transition"
          >
            <MessageCircle className="h-5 w-5" />
            Contacter par WhatsApp
          </button>
          <button
            onClick={contacterOrganisateur}
            className="flex items-center gap-2 bg-festival-yellow/20 text-festival-yellow px-6 py-3 rounded-lg hover:bg-festival-yellow/30 transition"
          >
            <Phone className="h-5 w-5" />
            Appeler l'organisateur
          </button>
        </div>
      </div>
    </div>
  );
}