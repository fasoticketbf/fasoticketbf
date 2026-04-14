import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { Download, AlertCircle, ArrowLeft, Loader, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import TicketDisplay from '../components/TicketDisplay';

export default function VerifyCode() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [event, setEvent] = useState(null);
  const [alreadyDownloaded, setAlreadyDownloaded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [qrReady, setQrReady] = useState(false);
  
  const ticketRef = useRef(null);
  const qrCheckInterval = useRef(null);

  useEffect(() => {
    if (id) {
      fetchTicket();
    }
    
    return () => {
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [id]);

  // Vérifier que le QR code est prêt
  useEffect(() => {
    if (!ticketRef.current || !ticket) return;
    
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
    }, 200);
    
    return () => {
      if (qrCheckInterval.current) clearInterval(qrCheckInterval.current);
    };
  }, [ticket]);

  const fetchTicket = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('tickets_codes')
        .select('*, evenements:evenement_id(*)')
        .eq('id', id)
        .single();
      
      if (error) throw error;
      
      setTicket(data);
      setEvent(data.evenements);
      setAlreadyDownloaded(data.est_telecharge);
      
    } catch (error) {
      console.error('Erreur chargement ticket:', error);
      setError('Ticket non trouvé');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!ticketRef.current || alreadyDownloaded) {
      if (alreadyDownloaded) toast.error('Déjà téléchargé');
      return;
    }
    if (!qrReady) {
      toast.info('Génération du QR code en cours, veuillez patienter...');
      return;
    }
    
    setDownloading(true);
    
    try {
      toast.loading('Génération de l\'image...', { id: 'download' });
      
      const canvas = await html2canvas(ticketRef.current, {
        scale: 2,
        backgroundColor: '#000000',
        logging: false,
        useCORS: true,
        windowWidth: ticketRef.current.scrollWidth,
        windowHeight: ticketRef.current.scrollHeight
      });
      
      const link = document.createElement('a');
      link.download = `ticket-${ticket.code_value}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      await supabase
        .from('tickets_codes')
        .update({ est_telecharge: true })
        .eq('id', id);
      
      setAlreadyDownloaded(true);
      toast.success('Ticket téléchargé !', { id: 'download' });
      
    } catch (error) {
      console.error('Erreur téléchargement:', error);
      toast.error('Erreur lors du téléchargement', { id: 'download' });
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-16 w-16 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Ticket non trouvé</h2>
          <button
            onClick={() => navigate('/')}
            className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  const qrValue = `${window.location.origin}/scan/${ticket.id}`;

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-8"
        >
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Votre {ticket.type === 'badge' ? 'badge' : 'ticket'}
          </h1>
          <p className="text-gray-400">
            Pour {event?.nom || 'l\'événement'}
          </p>
          {alreadyDownloaded && (
            <div className="mt-3 inline-flex items-center gap-2 bg-yellow-500/20 text-yellow-500 px-4 py-2 rounded-full text-sm">
              <AlertCircle className="h-4 w-4" />
              Déjà téléchargé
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
          <TicketDisplay
            imageUrl={ticket.image_url}
            nom={ticket.nom || 'Ticket'}
            categorie={ticket.type === 'badge' ? 'badge' : 'code'}
            badgeCouleur={ticket.badge_couleur || '#FFD700'}
            code={ticket.code_value}
            qrValue={qrValue}
            evenementNom={event?.nom}
            evenementDate={event?.date_event}
            evenementLieu={event?.lieu}
            beneficiaireNom={ticket.nom_acheteur}
            role={ticket.role}
            photoIdentiteUrl={ticket.photo_identite_url}
            avantages={ticket.avantages || []}
            estUtilise={ticket.is_scanned}
            expiresAt={ticket.expires_at}
            afficheUrl={event?.affiche_url}
          />
        </div>

        <div className="text-center mt-8">
          <button
            onClick={handleDownload}
            disabled={alreadyDownloaded || downloading || !qrReady}
            className={`px-8 py-4 rounded-lg font-bold flex items-center justify-center gap-2 mx-auto ${
              alreadyDownloaded || downloading || !qrReady
                ? 'bg-gray-600 cursor-not-allowed'
                : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
            }`}
          >
            {downloading ? (
              <><Loader className="h-5 w-5 animate-spin" /> Génération...</>
            ) : (
              <><Download className="h-5 w-5" /> {alreadyDownloaded ? 'Déjà téléchargé' : 'Télécharger mon ticket'}</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}