import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Loader, CheckCircle, AlertCircle, Download, Ticket, Award, ArrowLeft, Phone, MessageCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import TicketDisplay from '../components/TicketDisplay';

export default function Redeem() {
  const [searchParams] = useSearchParams();
  const codeFromUrl = searchParams.get('code');
  
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [redeemedData, setRedeemedData] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [redeemSuccess, setRedeemSuccess] = useState(false);
  const [initialCheckDone, setInitialCheckDone] = useState(false);
  const [eventData, setEventData] = useState(null);
  const [organisateurData, setOrganisateurData] = useState(null);
  const [alreadyDownloaded, setAlreadyDownloaded] = useState(false);
  const [alreadyScanned, setAlreadyScanned] = useState(false);
  const [qrReady, setQrReady] = useState(false);
  const [ticketId, setTicketId] = useState(null);
  const [photoIdentiteUrl, setPhotoIdentiteUrl] = useState(null);
  const [codeExpired, setCodeExpired] = useState(false);
  const [codeUsed, setCodeUsed] = useState(false);
  const [codeInactive, setCodeInactive] = useState(false);
  const [expiresAt, setExpiresAt] = useState(null);
  
  const ticketRef = useRef(null);
  const downloadMarked = useRef(false);
  const redeemInProgress = useRef(false);
  const qrCheckInterval = useRef(null);

  useEffect(() => {
    if (codeFromUrl && !initialCheckDone && !redeemSuccess) {
      setCode(codeFromUrl.toUpperCase());
      handleRedeemWithCode(codeFromUrl.toUpperCase());
    }
  }, [codeFromUrl, initialCheckDone]);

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

  const fetchEventAndOrganisateur = async (evenementId, organisateurId) => {
    try {
      if (evenementId) {
        const { data: eventInfo } = await supabase
          .from('evenements')
          .select('*')
          .eq('id', evenementId)
          .single();
        
        if (eventInfo) {
          setEventData(eventInfo);
          if (eventInfo.organisateur_id) {
            const { data: orgInfo } = await supabase
              .from('profiles')
              .select('nom_structure, telephone, num_orange, nom_paiement')
              .eq('id', eventInfo.organisateur_id)
              .single();
            if (orgInfo) setOrganisateurData(orgInfo);
          }
        }
      } else if (organisateurId) {
        const { data: orgInfo } = await supabase
          .from('profiles')
          .select('nom_structure, telephone, num_orange, nom_paiement')
          .eq('id', organisateurId)
          .single();
        if (orgInfo) setOrganisateurData(orgInfo);
      }
    } catch (error) {
      console.error('Erreur chargement événement/organisateur:', error);
    }
  };

  const handleRedeemWithCode = async (codeToRedeem) => {
    if (!codeToRedeem || codeToRedeem.length !== 24) {
      setError('Code invalide');
      setInitialCheckDone(true);
      return;
    }
    if (redeemInProgress.current) return;

    redeemInProgress.current = true;
    setLoading(true);
    setError(null);
    setCodeExpired(false);
    setCodeUsed(false);
    setCodeInactive(false);

    try {
      // D'abord, forcer la désactivation des codes expirés
      await supabase.rpc('disable_expired_codes');
      
      // Vérifier l'état du code dans la base
      const { data: codeCheck, error: checkError } = await supabase
        .from('codes')
        .select('expires_at, utilisations_restantes, est_actif, photo_identite_url')
        .eq('code', codeToRedeem)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (!codeCheck) {
        throw new Error('Code invalide');
      }

      setExpiresAt(codeCheck.expires_at);
      setPhotoIdentiteUrl(codeCheck.photo_identite_url);

      // Vérifier l'expiration
      if (codeCheck.expires_at && new Date(codeCheck.expires_at) < new Date()) {
        // Mettre à jour le code comme inactif dans la base
        await supabase
          .from('codes')
          .update({ est_actif: false, updated_at: new Date().toISOString() })
          .eq('code', codeToRedeem);
        
        setCodeExpired(true);
        throw new Error('Ce code a expiré');
      }

      // Vérifier les utilisations restantes
      if (codeCheck.utilisations_restantes <= 0) {
        setCodeUsed(true);
        throw new Error('Ce code a déjà été utilisé');
      }

      // Vérifier si le code est actif
      if (!codeCheck.est_actif) {
        setCodeInactive(true);
        throw new Error('Ce code n\'est plus actif');
      }

      // Appeler la fonction RPC
      const { data, error: rpcError } = await supabase.rpc('redeem_code', { p_code: codeToRedeem });
      
      if (rpcError) throw rpcError;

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
          toast.success('Code valide ! Téléchargez votre ticket');
        }
        
        if (data.evenement_id) {
          await fetchEventAndOrganisateur(data.evenement_id, data.organisateur_id);
        }
      } else {
        throw new Error(data?.error || 'Code invalide');
      }
    } catch (err) {
      console.error('Erreur redemption:', err);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
      setInitialCheckDone(true);
      setTimeout(() => { redeemInProgress.current = false; }, 1000);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!code.trim() || code.trim().length !== 24) {
      toast.error('Code invalide (24 caractères requis)');
      return;
    }
    await handleRedeemWithCode(code.trim().toUpperCase());
  };

  const markAsDownloaded = async () => {
    if (!ticketId) return false;
    try {
      const { data, error } = await supabase.rpc('mark_ticket_downloaded', { p_ticket_id: ticketId });
      if (error) throw error;
      return data?.success || false;
    } catch (error) {
      console.error('Erreur marquage:', error);
      return false;
    }
  };

  const handleDownload = async () => {
    if (!ticketRef.current || downloadMarked.current || alreadyDownloaded || alreadyScanned || codeExpired || !qrReady) {
      if (alreadyDownloaded) toast.error('Ce code a déjà été utilisé');
      else if (alreadyScanned) toast.error('Ce ticket a déjà été scanné à l\'entrée');
      else if (codeExpired) toast.error('Ce code a expiré');
      else if (!qrReady) toast.info('Génération du QR code en cours, veuillez patienter...');
      return;
    }
    
    downloadMarked.current = true;
    setDownloading(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const canvas = await html2canvas(ticketRef.current, {
        scale: 2,
        backgroundColor: '#000000',
        logging: false,
        useCORS: true,
        windowWidth: ticketRef.current.scrollWidth,
        windowHeight: ticketRef.current.scrollHeight
      });
      
      const link = document.createElement('a');
      link.download = `ticket-${redeemedData?.code || 'ticket'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      const marked = await markAsDownloaded();
      if (marked) {
        toast.success('Téléchargement réussi !');
        setAlreadyDownloaded(true);
      } else {
        toast.warning('Ticket téléchargé mais non enregistré');
      }
    } catch (error) {
      console.error('Erreur téléchargement:', error);
      toast.error('Erreur lors du téléchargement');
    } finally {
      setDownloading(false);
      setTimeout(() => { downloadMarked.current = false; }, 2000);
    }
  };

  const displayQrValue = ticketId ? `${window.location.origin}/scan/${ticketId}` : '';

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const contacterOrganisateur = () => {
    const tel = organisateurData?.telephone || organisateurData?.num_orange || '01765372';
    window.location.href = `tel:${tel}`;
  };

  const contacterWhatsApp = () => {
    const tel = organisateurData?.telephone || organisateurData?.num_orange || '01765372';
    const message = encodeURIComponent(`Bonjour, j'ai un ticket/badge (code: ${redeemedData?.code}) et j'ai besoin d'assistance.`);
    window.open(`https://wa.me/${tel}?text=${message}`, '_blank');
  };

  const isTicketDisabled = codeExpired || codeUsed || codeInactive || alreadyScanned || alreadyDownloaded;

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-5xl">
        <Link to="/" className="inline-flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" /> Retour à l'accueil
        </Link>
        
        <div className="bg-festival-dark rounded-xl border border-festival-gray overflow-hidden">
          <div className="p-6 border-b border-festival-gray">
            <div className="flex items-center gap-3">
              {redeemSuccess ? <Award className="h-8 w-8 text-festival-yellow" /> : <Ticket className="h-8 w-8 text-festival-yellow" />}
              <div>
                <h1 className="text-2xl font-bold text-white">
                  {redeemSuccess ? 'Votre badge/ticket' : 'Récupérer votre badge/ticket'}
                </h1>
                <p className="text-gray-400 text-sm mt-1">
                  {redeemSuccess 
                    ? (isTicketDisabled ? 'Déjà utilisé ou expiré' : 'Téléchargez ci-dessous') 
                    : 'Entrez votre code à 24 caractères'}
                </p>
              </div>
            </div>
          </div>
          
          <div className="p-6">
            {!redeemSuccess ? (
              <form onSubmit={handleSubmit} className="space-y-6 max-w-md mx-auto">
                <div>
                  <label className="block text-gray-300 mb-2">Code à 24 caractères *</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    maxLength={24}
                    className="w-full bg-festival-black text-white px-4 py-4 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none font-mono text-center text-lg tracking-wider"
                    disabled={loading}
                    autoFocus
                  />
                  <p className="text-xs text-gray-500 mt-2">{code.length}/24 caractères</p>
                </div>
                
                {error && (
                  <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm text-gray-300">{error}</p>
                        {(codeExpired || codeUsed || codeInactive) && (
                          <p className="text-xs text-gray-400 mt-1">
                            Contactez l'organisateur si vous pensez que c'est une erreur.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
                
                <button
                  type="submit"
                  disabled={loading || code.length !== 24}
                  className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2 text-lg"
                >
                  {loading ? <><Loader className="h-5 w-5 animate-spin" /> Vérification...</> : 'Valider mon code'}
                </button>
                
                <p className="text-center text-xs text-gray-500">
                  Code unique à usage unique fourni par l'organisateur
                </p>
              </form>
            ) : (
              <div className="space-y-6">
                <div ref={ticketRef}>
                  <TicketDisplay
                    imageUrl={redeemedData?.image_url}
                    nom={redeemedData?.nom}
                    categorie={redeemedData?.type === 'badge' ? 'badge' : 'code'}
                    badgeCouleur={redeemedData?.badge_couleur || '#FFD700'}
                    code={redeemedData?.code || ''}
                    qrValue={displayQrValue}
                    evenementNom={eventData?.nom || redeemedData?.evenement_nom}
                    evenementDate={eventData?.date_event || redeemedData?.evenement_date}
                    evenementLieu={eventData?.lieu || redeemedData?.evenement_lieu}
                    beneficiaireNom={redeemedData?.utilisateur_nom}
                    role={redeemedData?.role}
                    photoIdentiteUrl={photoIdentiteUrl || redeemedData?.photo_identite_url}
                    avantages={redeemedData?.avantages || []}
                    utilisationsRestantes={redeemedData?.utilisations_restantes}
                    utilisationsMax={redeemedData?.utilisations_max}
                    estUtilise={isTicketDisabled}
                    estTelecharge={alreadyDownloaded}
                    estScanne={alreadyScanned}
                    expiresAt={expiresAt || redeemedData?.expires_at}
                    afficheUrl={eventData?.affiche_url || redeemedData?.affiche_url}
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
                      <><Loader className="h-5 w-5 animate-spin" /> Génération...</>
                    ) : alreadyScanned ? (
                      <><AlertCircle className="h-5 w-5" /> Déjà scanné à l'entrée</>
                    ) : alreadyDownloaded ? (
                      <><CheckCircle className="h-5 w-5" /> Déjà téléchargé</>
                    ) : codeExpired ? (
                      <><AlertCircle className="h-5 w-5" /> Code expiré</>
                    ) : codeUsed ? (
                      <><AlertCircle className="h-5 w-5" /> Code déjà utilisé</>
                    ) : !qrReady ? (
                      <><Loader className="h-5 w-5 animate-spin" /> Chargement...</>
                    ) : (
                      <><Download className="h-5 w-5" /> Télécharger mon {redeemedData?.type === 'badge' ? 'badge' : 'ticket'}</>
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
                        <p className="text-white font-bold text-sm">Organisateur</p>
                        <p className="text-gray-300 text-sm">{organisateurData.nom_structure}</p>
                        <a href={`tel:${organisateurData.telephone || organisateurData.num_orange}`} className="text-festival-yellow text-sm hover:underline">
                          {organisateurData.telephone || organisateurData.num_orange}
                        </a>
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
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}