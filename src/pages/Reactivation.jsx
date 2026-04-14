import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { supabase, calculerProrataUpgrade, reactiverCompteOrganisateur, getPlansForPaiement } from '../lib/supabase';
import { Loader, CheckCircle, AlertCircle, Phone, Crown, ArrowLeft, Lock, Calendar, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Reactivation() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const emailParam = searchParams.get('email') || '';
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [step, setStep] = useState(1);
  const [prorataInfo, setProrataInfo] = useState(null);
  const [success, setSuccess] = useState(null);
  const [userEmail, setUserEmail] = useState(emailParam);
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [emailError, setEmailError] = useState(null);
  const [emailValidated, setEmailValidated] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  
  const [formData, setFormData] = useState({
    transaction_id: '',
    numero_depot: ''
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const plansData = await getPlansForPaiement();
      setPlans(plansData);
      if (plansData.length > 0) {
        setSelectedPlanId(plansData[0].id);
      }
    } catch (error) {
      console.error('Erreur chargement plans:', error);
      toast.error('Erreur lors du chargement des plans');
    } finally {
      setLoading(false);
    }
  };

  const handleValidateEmail = async () => {
    if (!userEmail.trim()) {
      setEmailError('Veuillez entrer votre email');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userEmail.trim())) {
      setEmailError('Email invalide');
      return;
    }
    
    setCheckingEmail(true);
    setEmailError(null);
    
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, nom_structure, date_expiration, plan_id, est_actif')
        .eq('email', userEmail.trim())
        .maybeSingle();
      
      if (error) throw error;
      
      if (!data) {
        setEmailError('Aucun compte trouvé avec cet email');
        setCheckingEmail(false);
        return;
      }
      
      setUserProfile(data);
      setEmailValidated(true);
      toast.success('Email vérifié !');
      
      // Passer à l'étape suivante automatiquement
      setStep(2);
      
    } catch (error) {
      console.error('Erreur vérification email:', error);
      setEmailError('Erreur lors de la vérification');
    } finally {
      setCheckingEmail(false);
    }
  };

  const handlePlanSelect = async (planId) => {
    setSelectedPlanId(planId);
    
    if (userProfile) {
      try {
        const result = await calculerProrataUpgrade(userProfile.id, planId);
        
        if (result.success) {
          setProrataInfo(result);
          toast.info(result.message);
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        console.error('Erreur calcul prorata:', error);
      }
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.transaction_id) {
      toast.error('Veuillez entrer l\'ID de transaction');
      return;
    }
    
    if (!formData.numero_depot) {
      toast.error('Veuillez entrer le numéro utilisé pour le dépôt');
      return;
    }
    
    if (!selectedPlanId) {
      toast.error('Veuillez sélectionner un plan');
      return;
    }
    
    setSubmitting(true);
    
    try {
      const selectedPlan = plans.find(p => p.id === selectedPlanId);
      const montantAPayer = prorataInfo?.montant || selectedPlan?.prix || 0;
      
      // Vérifier le paiement (appel à une edge function ou RPC)
      const { data: verification, error: verificationError } = await supabase
        .from('paiements_organisateurs')
        .select('id, statut')
        .eq('transaction_id', formData.transaction_id)
        .eq('numero_depot', formData.numero_depot)
        .eq('montant', montantAPayer)
        .maybeSingle();
      
      if (verificationError) throw verificationError;
      
      if (!verification) {
        toast.error('Transaction non trouvée. Vérifiez vos informations.');
        setSubmitting(false);
        return;
      }
      
      if (verification.statut !== 'en_attente') {
        toast.error('Cette transaction a déjà été utilisée');
        setSubmitting(false);
        return;
      }
      
      // Procéder à la réactivation/upgrade
      const result = await reactiverCompteOrganisateur(
        userEmail,
        selectedPlanId,
        formData.transaction_id,
        montantAPayer
      );
      
      if (result.success) {
        setSuccess({
          message: result.message,
          date_expiration: result.date_expiration,
          plan_nom: result.plan_nom
        });
        setStep(4);
        toast.success('Compte réactivé avec succès !');
        
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      } else {
        toast.error(result.error || 'Erreur lors de la réactivation');
      }
      
    } catch (error) {
      console.error('Erreur:', error);
      toast.error(error.message || 'Erreur lors de la réactivation');
    } finally {
      setSubmitting(false);
    }
  };

  const getMontantAPayer = () => {
    if (prorataInfo?.montant) return prorataInfo.montant;
    const selectedPlan = plans.find(p => p.id === selectedPlanId);
    return selectedPlan?.prix || 0;
  };

  const formatDate = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-16 w-16 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-festival-black to-festival-dark py-12">
      <div className="container mx-auto px-4 max-w-2xl">
        
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-festival-yellow mb-2">
            Réactivation de votre compte
          </h1>
          <p className="text-gray-400">
            {step === 1 && "Vérifions d'abord votre identité"}
            {step === 2 && "Choisissez votre nouveau forfait"}
            {step === 3 && "Confirmez votre paiement"}
            {step === 4 && "Compte réactivé !"}
          </p>
        </div>

        {/* Progress steps */}
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-4">
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 1 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>1</div>
            <div className={`w-16 h-1 ${step >= 2 ? 'bg-festival-yellow' : 'bg-festival-gray'}`}></div>
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 2 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>2</div>
            <div className={`w-16 h-1 ${step >= 3 ? 'bg-festival-yellow' : 'bg-festival-gray'}`}></div>
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 3 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>3</div>
            <div className={`w-16 h-1 ${step >= 4 ? 'bg-festival-yellow' : 'bg-festival-gray'}`}></div>
            <div className={`flex items-center justify-center w-10 h-10 rounded-full font-bold ${step >= 4 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'}`}>4</div>
          </div>
        </div>

        {/* Étape 1 : Vérification email */}
        {step === 1 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-6 text-center">
              Vérifions votre <span className="text-festival-yellow">identité</span>
            </h2>
            
            <div className="mb-6">
              <label className="block text-gray-300 mb-2">Email de votre compte *</label>
              <input
                type="email"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                placeholder="votre@email.com"
                className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                disabled={checkingEmail}
              />
              {emailError && (
                <p className="text-festival-red text-sm mt-1">{emailError}</p>
              )}
            </div>
            
            <button
              onClick={handleValidateEmail}
              disabled={checkingEmail || !userEmail.trim()}
              className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {checkingEmail ? (
                <><Loader className="h-5 w-5 animate-spin" /> Vérification...</>
              ) : (
                'Continuer'
              )}
            </button>
          </div>
        )}

        {/* Étape 2 : Choix du plan */}
        {step === 2 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-6 text-center">
              Choisissez votre <span className="text-festival-yellow">nouveau forfait</span>
            </h2>
            
            {userProfile && userProfile.date_expiration && new Date(userProfile.date_expiration) > new Date() && (
              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-festival-yellow" />
                  <div>
                    <p className="text-white text-sm font-medium">Votre compte actuel</p>
                    <p className="text-gray-400 text-xs">
                      Expire le {formatDate(userProfile.date_expiration)}
                    </p>
                  </div>
                </div>
              </div>
            )}
            
            <div className="space-y-4 mb-6">
              {plans.map((plan) => {
                const isSelected = selectedPlanId === plan.id;
                const isHigherPrice = userProfile?.plan_id && plan.prix > (plans.find(p => p.id === userProfile.plan_id)?.prix || 0);
                
                if (userProfile?.plan_id && plan.id === userProfile.plan_id) {
                  return null;
                }
                
                return (
                  <div
                    key={plan.id}
                    onClick={() => handlePlanSelect(plan.id)}
                    className={`cursor-pointer rounded-xl p-4 border-2 transition ${
                      isSelected
                        ? 'border-festival-yellow bg-festival-yellow/10'
                        : 'border-festival-gray bg-festival-black hover:border-festival-yellow/50'
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <div>
                        <h3 className="font-bold text-white">{plan.nom}</h3>
                        <p className="text-2xl font-bold text-festival-yellow">
                          {plan.prix.toLocaleString()} FCFA
                        </p>
                        <p className="text-xs text-gray-400">
                          {plan.duree_jours} jours
                        </p>
                      </div>
                      {isHigherPrice && prorataInfo && prorataInfo.montant > 0 && (
                        <div className="text-right">
                          <p className="text-xs text-gray-400">Montant à payer</p>
                          <p className="text-lg font-bold text-festival-yellow">
                            {prorataInfo.montant.toLocaleString()} FCFA
                          </p>
                          <p className="text-xs text-green-500">
                            (Prorata)
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
              <div className="flex gap-3">
                <Phone className="h-5 w-5 text-festival-yellow flex-shrink-0" />
                <div className="text-sm text-gray-300">
                  <p className="font-bold text-festival-yellow">📱 Effectuez le paiement sur :</p>
                  <p className="text-xl font-bold mt-1">66 987 175</p>
                  <p className="text-xs mt-1">Orange Money • Transfert direct</p>
                </div>
              </div>
            </div>
            
            <button
              onClick={() => setStep(3)}
              disabled={!selectedPlanId}
              className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 text-lg"
            >
              Continuer - {getMontantAPayer().toLocaleString()} FCFA
            </button>
          </div>
        )}

        {/* Étape 3 : Confirmation paiement */}
        {step === 3 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-6 text-center">
              Confirmez votre <span className="text-festival-yellow">paiement</span>
            </h2>
            
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-gray-400">Email :</span>
                <span className="text-white font-bold">{userEmail}</span>
              </div>
              <div className="flex justify-between items-center mb-3">
                <span className="text-gray-400">Forfait :</span>
                <span className="text-festival-yellow font-bold">
                  {plans.find(p => p.id === selectedPlanId)?.nom}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Montant :</span>
                <span className="text-festival-yellow font-bold text-xl">
                  {getMontantAPayer().toLocaleString()} FCFA
                </span>
              </div>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-gray-300 mb-2">ID Transaction *</label>
                <input
                  type="text"
                  name="transaction_id"
                  value={formData.transaction_id}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none font-mono"
                  placeholder="Ex: PP123456.7890.12345678"
                  required
                />
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Numéro utilisé pour le dépôt *</label>
                <input
                  type="tel"
                  name="numero_depot"
                  value={formData.numero_depot}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="70 12 34 56"
                  required
                />
              </div>
              
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="flex-1 border border-festival-gray text-gray-300 py-3 rounded-lg hover:bg-festival-gray transition"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <><Loader className="h-5 w-5 animate-spin" /> Vérification...</>
                  ) : (
                    'Réactiver mon compte'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Étape 4 : Succès */}
        {step === 4 && success && (
          <div className="bg-festival-dark rounded-xl p-8 border border-green-500/30 text-center">
            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-10 w-10 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Compte réactivé !</h2>
            <p className="text-gray-400 mb-6">{success.message}</p>
            
            <div className="bg-festival-black rounded-lg p-4 mb-6 max-w-md mx-auto">
              <p className="text-gray-400 text-sm">Votre compte {success.plan_nom} est actif jusqu'au :</p>
              <p className="text-2xl font-bold text-festival-yellow">{formatDate(success.date_expiration)}</p>
            </div>
            
            <Link
              to="/login"
              className="inline-block bg-festival-yellow text-festival-black px-8 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Se connecter à mon espace
            </Link>
          </div>
        )}

        <div className="mt-8 text-center">
          <p className="text-gray-500 text-sm">
            Besoin d'aide ? 
            <button onClick={() => window.location.href = 'https://wa.me/22601765372'} className="text-festival-yellow hover:underline ml-1">
              Contacter le support
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}