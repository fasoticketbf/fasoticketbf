import React, { useState, useRef, useEffect } from 'react';
import { X, Loader, CheckCircle, AlertCircle, Download, Ticket, Award, Phone, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import TicketDisplay from './TicketDisplay';

export default function CodeRedeemModal({ isOpen, onClose, onSuccess }) {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [redeemedData, setRedeemedData] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState(false);
  const [eventData, setEventData] = useState(null);
  const [organisateurData, setOrganisateurData] = useState(null);
  const [alreadyDownloaded, setAlreadyDownloaded] = useState(false);
  const [alreadyScanned, setAlreadyScanned] = useState(false);
  const [qrReady, setQrReady] = useState(false);
  const [ticketId, setTicketId] = useState(null);
  
  const modalRef = useRef(null);
  const ticketRef = useRef(null);
  const downloadMarked = useRef(false);
  const redeemInProgress = useRef(false);
  const qrCheckInterval = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target) && isOpen && !loading && !downloading) {
        handleClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, loading, downloading]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!redeemSuccess) return;
    
    setQrReady(false);
    
    qrCheckInterval.current = setInterval(() => {
      if (ticketRef.current) {
        const qrSvg = ticketRef.current.querySelector('svg');
        if (qrSvg && qrSvg.getBoundingClientRect().width > 0) {
          setQrReady(true);
          clearInterval(qrCheckInterval.current);
        }
      }
    }, 200);
    
    return () => {
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [redeemSuccess]);

  const handleClose = () => {
    if (!loading && !downloading) {
      setCode('');
      setRedeemedData(null);
      setError(null);
      setRedeemSuccess(false);
      setEventData(null);
      setOrganisateurData(null);
      setAlreadyDownloaded(false);
      setAlreadyScanned(false);
      setQrReady(false);
      setTicketId(null);
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
      onClose();
    }
  };

  const fetchEventAndOrganisateur = async (evenementId, organisateurId) => {
    try {
      if (evenementId) {
        const { data: eventInfo, error: eventError } = await supabase
          .from('evenements')
          .select('*')
          .eq('id', evenementId)
          .single();
        
        if (eventError) throw eventError;
        
        if (eventInfo) {
          setEventData(eventInfo);
          
          if (eventInfo.organisateur_id) {
            const { data: orgInfo, error: orgError } = await supabase
              .from('profiles')
              .select('nom_structure, telephone, num_orange, nom_paiement')
              .eq('id', eventInfo.organisateur_id)
              .single();
            if (!orgError && orgInfo) setOrganisateurData(orgInfo);
          }
        }
      } else if (organisateurId) {
        const { data: orgInfo, error: orgError } = await supabase
          .from('profiles')
          .select('nom_structure, telephone, num_orange, nom_paiement')
          .eq('id', organisateurId)
          .single();
        if (!orgError && orgInfo) setOrganisateurData(orgInfo);
      }
    } catch (error) {
      console.error('Erreur chargement événement/organisateur:', error);
    }
  };

  const handleRedeem = async (e) => {
    e.preventDefault();

    if (!code.trim()) {
      toast.error('Veuillez entrer un code');
      return;
    }

    if (code.trim().length !== 24) {
      toast.error('Le code doit contenir 24 caractères');
      return;
    }

    if (redeemInProgress.current) {
      toast.info('Vérification en cours, veuillez patienter...');
      return;
    }

    redeemInProgress.current = true;
    setLoading(true);
    setError(null);

    try {
      // APPEL DIRECT À LA FONCTION RPC - SANS VÉRIFICATION PRÉALABLE BLOQUANTE
      const { data, error: rpcError } = await supabase
        .rpc('redeem_code', { p_code: code.trim().toUpperCase() });

      if (rpcError) throw rpcError;

      console.log('✅ [Modal] Résultat redeem_code:', data);

      if (data && data.success) {
        setRedeemedData(data);
        setRedeemSuccess(true);
        setTicketId(data.ticket_id);
        
        const isDownloaded = data.est_telecharge === true;
        const isScanned = data.is_scanned === true;
        
        setAlreadyDownloaded(isDownloaded);
        setAlreadyScanned(isScanned);
        
        if (isScanned) {
          toast.info('Ce code a déjà été scanné à l\'entrée');
        } else if (isDownloaded) {
          toast.info('Ce code a déjà été téléchargé');
        } else {
          toast.success('Code valide ! Ticket créé avec succès');
        }
        
        if (data.evenement_id) {
          await fetchEventAndOrganisateur(data.evenement_id, data.organisateur_id);
        }
        
        if (onSuccess) onSuccess(data);
      } else {
        throw new Error(data?.error || 'Code invalide');
      }

    } catch (err) {
      console.error('❌ [Modal] Erreur redemption:', err);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
      setTimeout(() => {
        redeemInProgress.current = false;
      }, 1000);
    }
  };

  const handleDownload = async () => {
    console.log('🔍 [Modal] handleDownload appelé');
    
    if (!ticketRef.current || downloadMarked.current) return;
    if (alreadyScanned) {
      toast.error('Ce ticket a déjà été scanné à l\'entrée');
      return;
    }
    if (alreadyDownloaded) {
      toast.error('Ce ticket a déjà été téléchargé');
      return;
    }
    if (!qrReady) {
      toast.info('Le QR code est en cours de génération, veuillez patienter...');
      return;
    }
    
    downloadMarked.current = true;
    setDownloading(true);

    let downloadSuccess = false;

    try {
      console.log('📸 [Modal] Capture du ticket...');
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

      console.log('✅ [Modal] Capture réussie');
      
      const link = document.createElement('a');
      const fileName = redeemedData?.type === 'badge' 
        ? `badge-${redeemedData.code}.png`
        : `ticket-${redeemedData.code}.png`;
      link.download = fileName;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      downloadSuccess = true;
      
    } catch (error) {
      console.error('❌ [Modal] Erreur capture/téléchargement:', error);
    }

    if (downloadSuccess) {
      toast.success('Téléchargement réussi !');
      
      if (ticketId && !alreadyDownloaded && !alreadyScanned) {
        try {
          const { error: updateError } = await supabase
            .rpc('mark_ticket_downloaded', { p_ticket_id: ticketId });
          
          if (updateError) {
            console.error('Erreur mise à jour ticket:', updateError);
          } else {
            console.log('✅ [Modal] Ticket marqué comme téléchargé:', ticketId);
            setAlreadyDownloaded(true);
          }
        } catch (err) {
          console.error('Erreur mise à jour ticket:', err);
        }
      }
    } else {
      toast.error('Erreur lors du téléchargement');
    }
    
    setDownloading(false);
    setTimeout(() => {
      downloadMarked.current = false;
    }, 2000);
  };

  const displayQrValue = redeemedData?.code
    ? `${window.location.origin}/verify/${redeemedData.code}`
    : '';

  const contacterOrganisateur = () => {
    const tel = organisateurData?.telephone || organisateurData?.num_orange || '01765372';
    window.location.href = `tel:${tel}`;
  };

  const contacterWhatsApp = () => {
    const tel = organisateurData?.telephone || organisateurData?.num_orange || '01765372';
    const message = encodeURIComponent(`Bonjour, j'ai récupéré un badge/ticket via le code ${redeemedData?.code} mais je n'arrive pas à le télécharger. Pouvez-vous m'aider ?`);
    window.open(`https://wa.me/${tel}?text=${message}`, '_blank');
  };

  if (!isOpen) return null;

  const isTicketDisabled = alreadyScanned || alreadyDownloaded;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div 
        ref={modalRef}
        className="bg-festival-dark rounded-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto border border-festival-gray"
      >
        <div className="flex justify-between items-center p-6 border-b border-festival-gray sticky top-0 bg-festival-dark z-10">
          <div className="flex items-center gap-2">
            {redeemSuccess ? (
              <Award className="h-6 w-6 text-festival-yellow" />
            ) : (
              <Ticket className="h-6 w-6 text-festival-yellow" />
            )}
            <h2 className="text-xl font-bold text-white">
              {redeemSuccess ? 'Votre badge/ticket' : 'Récupérer votre badge/ticket'}
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={loading || downloading}
            className="text-gray-400 hover:text-white transition disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-6">
          {!redeemSuccess ? (
            <form onSubmit={handleRedeem} className="space-y-6 max-w-md mx-auto">
              <div>
                <label className="block text-gray-300 mb-2">
                  Code à 24 caractères <span className="text-festival-red">*</span>
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Ex: ABC123DEF456GHI789JKL012"
                  maxLength={24}
                  className="w-full bg-festival-black text-white px-4 py-4 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none font-mono text-center text-lg tracking-wider"
                  disabled={loading}
                  autoFocus
                />
                <p className="text-xs text-gray-500 mt-2">
                  {code.length}/24 caractères
                </p>
              </div>

              {error && (
                <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4 flex items-start gap-3">
                  <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm text-gray-300">{error}</p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || code.length !== 24}
                className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader className="h-5 w-5 animate-spin" />
                    Vérification...
                  </>
                ) : (
                  'Valider mon code'
                )}
              </button>

              <p className="text-center text-xs text-gray-500">
                Ce code vous a été fourni par l'organisateur de l'événement.
              </p>
            </form>
          ) : (
            <div className="space-y-6">
              <div ref={ticketRef}>
                <TicketDisplay
                  imageUrl={redeemedData.image_url}
                  nom={redeemedData.nom}
                  categorie={redeemedData.type === 'badge' ? 'badge' : (redeemedData.categorie || 'simple')}
                  badgeCouleur={redeemedData.badge_couleur || '#FFD700'}
                  code={redeemedData.code}
                  qrValue={displayQrValue}
                  evenementNom={eventData?.nom || redeemedData.evenement_nom}
                  evenementDate={eventData?.date_event || redeemedData.evenement_date}
                  evenementLieu={eventData?.lieu || redeemedData.evenement_lieu}
                  evenementInfos={eventData?.infos_supplementaires}
                  beneficiaireNom={redeemedData.utilisateur_nom || redeemedData.nom_acheteur}
                  role={redeemedData.role}
                  photoIdentiteUrl={redeemedData.photo_identite_url}
                  avantages={redeemedData.avantages || []}
                  utilisationsRestantes={redeemedData.utilisations_restantes}
                  utilisationsMax={redeemedData.utilisations_max}
                  estUtilise={alreadyScanned || alreadyDownloaded}
                  estTelecharge={alreadyDownloaded}
                  estScanne={alreadyScanned}
                  expiresAt={redeemedData.expires_at}
                  afficheUrl={eventData?.affiche_url || redeemedData.affiche_url}
                />
              </div>

              <div className="flex justify-center">
                <button
                  onClick={handleDownload}
                  disabled={downloading || isTicketDisabled || !qrReady}
                  className={`px-8 py-4 rounded-lg font-bold flex items-center gap-2 transition ${
                    downloading || isTicketDisabled || !qrReady
                      ? 'bg-gray-600 text-gray-300 cursor-not-allowed'
                      : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
                  }`}
                >
                  {downloading ? (
                    <>
                      <Loader className="h-5 w-5 animate-spin" />
                      Génération...
                    </>
                  ) : alreadyScanned ? (
                    <>
                      <AlertCircle className="h-5 w-5" />
                      Déjà scanné à l'entrée
                    </>
                  ) : alreadyDownloaded ? (
                    <>
                      <CheckCircle className="h-5 w-5" />
                      Déjà téléchargé
                    </>
                  ) : !qrReady ? (
                    <>
                      <Loader className="h-5 w-5 animate-spin" />
                      Préparation du QR code...
                    </>
                  ) : (
                    <>
                      <Download className="h-5 w-5" />
                      Télécharger mon {redeemedData.type === 'badge' ? 'badge' : 'ticket'}
                    </>
                  )}
                </button>
              </div>

              {!qrReady && !isTicketDisabled && (
                <p className="text-xs text-festival-yellow text-center animate-pulse">
                  Génération du QR code en cours, veuillez patienter...
                </p>
              )}

              {organisateurData && (
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 max-w-md mx-auto">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <h3 className="text-white font-bold text-sm">Organisateur</h3>
                      <p className="text-gray-300 text-sm">{organisateurData.nom_structure}</p>
                      {organisateurData.telephone && (
                        <a href={`tel:${organisateurData.telephone}`} className="text-festival-yellow text-sm hover:underline">
                          {organisateurData.telephone}
                        </a>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={contacterWhatsApp}
                        className="p-2 bg-green-500/20 text-green-500 rounded-lg hover:bg-green-500/30 transition"
                        title="WhatsApp"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                      <button
                        onClick={contacterOrganisateur}
                        className="p-2 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition"
                        title="Appeler"
                      >
                        <Phone className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-center text-xs text-gray-500">
                Ce {redeemedData.type === 'badge' ? 'badge' : 'ticket'} est unique.
              </p>

              <button
                onClick={handleClose}
                className="w-full border border-festival-gray text-gray-400 py-3 rounded-lg hover:text-festival-yellow transition"
              >
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}