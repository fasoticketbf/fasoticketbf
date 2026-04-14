import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Bus, ArrowLeft, AlertCircle, Loader, CheckCircle, Phone, Mail, MessageCircle,
  CreditCard, Smartphone, Shield, Lock, Calendar, MapPin, Clock, Ticket, User,
  Check, X, Eye, EyeOff
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getTransportConfig } from '../../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportPaiement() {
  const { reservationId } = useParams();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [societe, setSociete] = useState(null);
  const [trajet, setTrajet] = useState(null);
  const [horaire, setHoraire] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [paiementValide, setPaiementValide] = useState(false);
  const [transactionInfo, setTransactionInfo] = useState(null);
  const [verificationError, setVerificationError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [success, setSuccess] = useState(null);
  const [numeroOrange, setNumeroOrange] = useState('66987175');
  
  const [verificationData, setVerificationData] = useState({
    transaction_id: '',
    numero_depot: ''
  });
  
  const [formData, setFormData] = useState({
    nom_client: '',
    telephone_client: '',
    email_client: ''
  });

  const mountedRef = useRef(true);
  const submitInProgress = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    fetchConfig();
    fetchNumeroOrange();
    
    if (reservationId) {
      fetchReservation();
    } else {
      setError('Aucune réservation trouvée');
      setLoading(false);
    }
    
    return () => {
      mountedRef.current = false;
    };
  }, [reservationId]);

  const fetchNumeroOrange = async () => {
    try {
      const { data, error } = await supabase
        .from('config_paiement')
        .select('numero_orange')
        .eq('id', 1)
        .single();
      
      if (data && mountedRef.current) {
        setNumeroOrange(data.numero_orange);
      }
    } catch (error) {
      console.error('Erreur chargement numéro Orange:', error);
    }
  };

  const fetchConfig = async () => {
    try {
      const data = await getTransportConfig();
      if (mountedRef.current) setConfig(data);
    } catch (error) {
      console.error('Erreur chargement config:', error);
    }
  };

  const fetchReservation = async () => {
    try {
      setLoading(true);
      
      const { data: reservationData, error: reservationError } = await supabase
        .from('transport_reservations')
        .select(`
          *,
          societe:transport_societes(*),
          trajet:transport_trajets(*),
          horaire:transport_horaires(*)
        `)
        .eq('id', reservationId)
        .single();
      
      if (reservationError) throw reservationError;
      
      if (!reservationData) {
        setError('Réservation non trouvée');
        setLoading(false);
        return;
      }
      
      if (reservationData.statut === 'payee') {
        setError('Cette réservation a déjà été payée');
        setLoading(false);
        return;
      }
      
      if (reservationData.statut === 'expiree') {
        setError('Cette réservation a expiré');
        setLoading(false);
        return;
      }
      
      if (reservationData.statut === 'annulee') {
        setError('Cette réservation a été annulée');
        setLoading(false);
        return;
      }
      
      if (mountedRef.current) {
        setReservation(reservationData);
        setSociete(reservationData.societe);
        setTrajet(reservationData.trajet);
        setHoraire(reservationData.horaire);
        
        setFormData({
          nom_client: reservationData.nom_client || '',
          telephone_client: reservationData.telephone_client || '',
          email_client: reservationData.email_client || ''
        });
      }
      
    } catch (error) {
      console.error('Erreur chargement réservation:', error);
      if (mountedRef.current) setError('Erreur lors du chargement de la réservation');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleVerificationChange = (e) => {
    const { name, value } = e.target;
    setVerificationData(prev => ({ ...prev, [name]: value }));
    setVerificationError(null);
  };

  const handleContinue = () => {
    if (!formData.nom_client.trim()) {
      toast.error('Veuillez entrer votre nom complet');
      return;
    }
    if (!formData.telephone_client.trim()) {
      toast.error('Veuillez entrer votre numéro de téléphone');
      return;
    }
    setStep(2);
  };

  const handleVerifierPaiement = async (e) => {
    e.preventDefault();
    
    if (!verificationData.transaction_id) {
      setVerificationError('Veuillez entrer l\'ID de transaction');
      return;
    }
    
    if (!verificationData.numero_depot) {
      setVerificationError('Veuillez entrer le numéro utilisé pour le dépôt');
      return;
    }
    
    if (submitInProgress.current) {
      toast.info('Vérification en cours, veuillez patienter...');
      return;
    }
    
    submitInProgress.current = true;
    setVerifying(true);
    setVerificationError(null);
    
    try {
      const montantFinal = reservation.montant_total;
      
      const { data: paiement, error: rechercheError } = await supabase
        .from('paiements_transport')
        .select('*')
        .eq('transaction_id', verificationData.transaction_id)
        .maybeSingle();
      
      if (rechercheError) {
        setVerificationError('Erreur lors de la vérification');
        setVerifying(false);
        return;
      }
      
      if (!paiement) {
        setVerificationError('Transaction non trouvée. Vérifiez l\'ID et réessayez.');
        setVerifying(false);
        return;
      }
      
      if (paiement.statut === 'valide') {
        setVerificationError('Cette transaction a déjà été utilisée');
        setVerifying(false);
        return;
      }
      
      if (paiement.numero_depot !== verificationData.numero_depot) {
        setVerificationError('Le numéro de téléphone ne correspond pas à la transaction');
        setVerifying(false);
        return;
      }
      
      if (paiement.montant !== montantFinal) {
        setVerificationError(`Montant incorrect. Attendu: ${montantFinal.toLocaleString()} FCFA, Trouvé: ${paiement.montant.toLocaleString()} FCFA`);
        setVerifying(false);
        return;
      }
      
      // Valider le paiement et créer le billet
      const { data: result, error: validationError } = await supabase
        .rpc('valider_paiement_transport', {
          p_reservation_id: reservationId,
          p_transaction_id: verificationData.transaction_id,
          p_nom_client: formData.nom_client,
          p_telephone_client: formData.telephone_client,
          p_email_client: formData.email_client || null
        });
      
      if (validationError) throw validationError;
      
      if (result?.success) {
        if (mountedRef.current) {
          setTransactionInfo(paiement);
          setPaiementValide(true);
          setSuccess({
            message: 'Paiement validé avec succès !',
            billet_id: result.billet_id,
            billet_qr: result.billet_qr
          });
          setStep(3);
          toast.success('Paiement validé !');
        }
      } else {
        throw new Error(result?.error || 'Erreur lors de la validation');
      }
      
    } catch (error) {
      console.error('Erreur vérification:', error);
      if (mountedRef.current) setVerificationError(error.message || 'Erreur lors de la vérification');
    } finally {
      if (mountedRef.current) setVerifying(false);
      setTimeout(() => { submitInProgress.current = false; }, 1000);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return new Date(date).toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return '';
    }
  };

  const formatTime = (time) => {
    if (!time) return '';
    return time.slice(0, 5);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Erreur</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <Link to="/transport" className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">
              Retour aux sociétés
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-festival-black to-festival-dark py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="text-center mb-8">
          <div className="inline-block bg-festival-yellow/20 p-4 rounded-full mb-4">
            <Bus className="h-10 w-10 text-festival-yellow" />
          </div>
          <h1 className="text-4xl font-bold text-festival-yellow mb-2">
            Paiement du billet
          </h1>
          <p className="text-gray-400 text-lg">
            {societe?.nom} - {trajet?.ville_depart} → {trajet?.ville_arrivee}
          </p>
        </div>

        {/* Progress steps */}
        {step !== 3 && (
          <div className="flex justify-center mb-8">
            <div className="flex items-center gap-4">
              <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 1 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>1</div>
              <div className={`w-16 h-1 ${step >= 2 ? 'bg-festival-yellow' : 'bg-festival-gray'}`}></div>
              <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 2 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>2</div>
              <div className={`w-16 h-1 ${step >= 3 ? 'bg-festival-yellow' : 'bg-festival-gray'}`}></div>
              <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 3 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>3</div>
            </div>
          </div>
        )}

        {/* ÉTAPE 1 : Informations client */}
        {step === 1 && reservation && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-2xl font-bold text-white mb-6 text-center">Vos informations</h2>
            
            {/* Récapitulatif */}
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <h3 className="text-festival-yellow font-bold mb-3">Récapitulatif de votre réservation</h3>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-400">
                  <Bus className="h-4 w-4" />
                  <span>{societe?.nom}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <MapPin className="h-4 w-4" />
                  <span>{trajet?.ville_depart} → {trajet?.ville_arrivee}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <Calendar className="h-4 w-4" />
                  <span>{formatDate(reservation.date_voyage)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <Clock className="h-4 w-4" />
                  <span>{formatTime(horaire?.heure_depart)}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400">
                  <Ticket className="h-4 w-4" />
                  <span>{reservation.nombre_places} place{reservation.nombre_places > 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-festival-gray mt-3">
                  <span className="text-gray-400">Montant total :</span>
                  <span className="text-festival-yellow font-bold text-xl">{reservation.montant_total.toLocaleString()} FCFA</span>
                </div>
              </div>
            </div>
            
            <form onSubmit={(e) => { e.preventDefault(); handleContinue(); }} className="space-y-5">
              <div>
                <label className="block text-gray-300 mb-2">Nom complet *</label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    type="text"
                    name="nom_client"
                    value={formData.nom_client}
                    onChange={handleInputChange}
                    className="w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="Votre nom complet"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Téléphone *</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    type="tel"
                    name="telephone_client"
                    value={formData.telephone_client}
                    onChange={handleInputChange}
                    className="w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="70 12 34 56"
                    required
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Email (optionnel)</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                  <input
                    type="email"
                    name="email_client"
                    value={formData.email_client}
                    onChange={handleInputChange}
                    className="w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="votre@email.com"
                  />
                </div>
              </div>
              
              <button
                type="submit"
                className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-lg"
              >
                Continuer vers le paiement
              </button>
            </form>
          </div>
        )}

        {/* ÉTAPE 2 : Paiement */}
        {step === 2 && reservation && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Effectuez le <span className="text-festival-yellow">paiement</span></h2>
            <p className="text-gray-400 text-center mb-6">Transférez le montant par Orange Money puis validez</p>
            
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-gray-400">Montant à payer :</span>
                <span className="text-festival-yellow font-bold text-xl">{reservation.montant_total.toLocaleString()} FCFA</span>
              </div>
            </div>

            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
              <div className="flex gap-3">
                <Phone className="h-5 w-5 text-festival-yellow flex-shrink-0" />
                <div className="text-sm text-gray-300">
                  <p className="font-bold text-festival-yellow">📱 Effectuez le paiement sur :</p>
                  <p className="text-xl font-bold mt-1">{numeroOrange}</p>
                  <p className="text-xs mt-1">Orange Money • Transfert direct</p>
                </div>
              </div>
            </div>
            
            {verificationError && (
              <div className="mb-6 p-4 bg-festival-red/10 border border-festival-red/30 rounded-lg">
                <p className="text-sm text-festival-red">{verificationError}</p>
              </div>
            )}
            
            <form onSubmit={handleVerifierPaiement} className="space-y-5">
              <div>
                <label className="block text-gray-300 mb-2">ID Transaction *</label>
                <input
                  type="text"
                  name="transaction_id"
                  value={verificationData.transaction_id}
                  onChange={handleVerificationChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none font-mono"
                  placeholder="PP123456.7890.12345678"
                  required
                />
                <p className="text-xs text-gray-500 mt-1">L'ID reçu par SMS après votre paiement</p>
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Numéro utilisé pour le dépôt *</label>
                <input
                  type="tel"
                  name="numero_depot"
                  value={verificationData.numero_depot}
                  onChange={handleVerificationChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="70 12 34 56"
                  required
                />
              </div>
              
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex-1 border border-festival-gray text-gray-300 py-3 rounded-lg hover:bg-festival-gray transition"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={verifying}
                  className="flex-1 bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {verifying ? <><Loader className="h-5 w-5 animate-spin" /> Vérification...</> : 'Valider mon paiement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ÉTAPE 3 : Succès */}
        {step === 3 && success && (
          <div className="bg-festival-dark rounded-xl p-8 border border-green-500/30">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-10 w-10 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Paiement validé !</h2>
              <p className="text-gray-400">{success.message}</p>
            </div>

            <div className="bg-festival-black rounded-xl p-6 mb-6">
              <h3 className="text-lg font-bold text-festival-yellow mb-4">Récapitulatif de votre billet</h3>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Société</span>
                  <span className="text-white">{societe?.nom}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Trajet</span>
                  <span className="text-white">{trajet?.ville_depart} → {trajet?.ville_arrivee}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Date</span>
                  <span className="text-white">{formatDate(reservation.date_voyage)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Heure</span>
                  <span className="text-white">{formatTime(horaire?.heure_depart)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Places</span>
                  <span className="text-white">{reservation.nombre_places}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Montant</span>
                  <span className="text-festival-yellow font-bold">{reservation.montant_total.toLocaleString()} FCFA</span>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <Link
                to={`/transport/billet/${success.billet_id}`}
                className="flex-1 bg-festival-yellow text-festival-black text-center font-bold py-4 rounded-lg hover:bg-yellow-400 transition"
              >
                Voir mon billet
              </Link>
              <Link
                to="/transport"
                className="flex-1 border border-festival-yellow text-festival-yellow text-center font-bold py-4 rounded-lg hover:bg-festival-yellow/10 transition"
              >
                Accueil Transport
              </Link>
            </div>
          </div>
        )}

        {/* Contact */}
        <div className="mt-8 text-center">
          <p className="text-gray-500 text-sm">
            Une question ? Un problème ? 
            <button onClick={() => window.location.href = 'https://wa.me/22607396519'} className="text-festival-yellow hover:underline ml-1">
              Contactez-nous
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}