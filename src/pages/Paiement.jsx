import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getConfigPaiement, getPlansForPaiement } from '../lib/supabase';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { Loader, CheckCircle, AlertCircle, Phone, Crown, ArrowLeft, Check, X, Eye, User, Mail, Smartphone, CreditCard, Lock, Calendar, Clock, Gift, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Paiement() {
  const navigate = useNavigate();
  
  const [plans, setPlans] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [step, setStep] = useState(1);
  const [success, setSuccess] = useState(null);
  const [expandedPlans, setExpandedPlans] = useState({});
  const [selectedPlanForDetail, setSelectedPlanForDetail] = useState(null);
  const [paiementValide, setPaiementValide] = useState(false);
  const [transactionInfo, setTransactionInfo] = useState(null);
  
  const [verificationData, setVerificationData] = useState({
    transaction_id: '',
    numero_depot: ''
  });
  const [verificationError, setVerificationError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  
  const [formData, setFormData] = useState({
    email: '',
    nom_structure: '',
    telephone: '',
    numero_paiement: '',
    nom_paiement: '',
    password: '',
    confirmPassword: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [creatingAccount, setCreatingAccount] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [plansData, configData] = await Promise.all([
        getPlansForPaiement(),
        getConfigPaiement()
      ]);
      setPlans(plansData);
      setConfig(configData);
      if (plansData.length > 0) setSelectedPlanId(plansData[0].id);
    } catch (error) {
      console.error('Erreur chargement:', error);
      toast.error('Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'nom_paiement') {
      setFormData(prev => ({ ...prev, [name]: value.toUpperCase() }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    if (formErrors[name]) setFormErrors(prev => ({ ...prev, [name]: '' }));
  };

  const handleVerificationChange = (e) => {
    const { name, value } = e.target;
    setVerificationData(prev => ({ ...prev, [name]: value }));
    setVerificationError(null);
  };

  const toggleExpand = (planId) => {
    setExpandedPlans(prev => ({ ...prev, [planId]: !prev[planId] }));
  };

  const openPlanDetails = (plan) => setSelectedPlanForDetail(plan);
  const closePlanDetails = () => setSelectedPlanForDetail(null);
  const selectPlan = (planId) => { 
    setSelectedPlanId(planId);
    closePlanDetails();
  };

  const getSelectedPlan = () => plans.find(p => p.id === selectedPlanId);
  const getMontantFinal = () => getSelectedPlan()?.prix || 0;

  const getAllAdvantages = (plan) => {
    const advantages = [];
    if (plan.evenements_max === -1 || plan.evenements_max >= 999999) advantages.push('📅 Événements illimités');
    else advantages.push(`📅 ${plan.evenements_max} événements maximum`);
    if (plan.agents_max === -1 || plan.agents_max >= 999999) advantages.push('👥 Agents illimités');
    else advantages.push(`👥 ${plan.agents_max} agents maximum`);
    if (plan.codes_max === -1 || plan.codes_max >= 999999) advantages.push('🎫 Codes illimités');
    else advantages.push(`🎫 ${plan.codes_max} codes maximum`);
    const ticketTypes = [];
    if (plan.type_simple) ticketTypes.push('Simple');
    if (plan.type_vip) ticketTypes.push('VIP');
    if (plan.type_vvip) ticketTypes.push('VVIP');
    if (plan.type_stand) ticketTypes.push('Stand');
    if (plan.type_salon) ticketTypes.push('Salon');
    if (plan.type_personnalise) ticketTypes.push('Personnalisé');
    if (ticketTypes.length > 0) advantages.push(`🎟️ Types de tickets : ${ticketTypes.join(', ')}`);
    if (plan.visible_a_la_une) advantages.push('⭐ Visibilité à la une');
    if (plan.visible_a_la_boutique) advantages.push('🛒 Visibilité dans la boutique');
    if (plan.peut_creer_code_promo) advantages.push('🏷️ Codes promo illimités');
    if (plan.peut_modifier_evenement) advantages.push('✏️ Modification des événements');
    if (plan.statistiques_avancees) advantages.push('📊 Statistiques avancées');
    if (plan.export_avance) advantages.push('📎 Export Excel / PDF');
    if (plan.gps_bus) advantages.push('📍 GPS / Bus');
    if (plan.communication_interne) advantages.push('💬 Communication interne');
    if (plan.marketing) advantages.push('📢 Outils marketing');
    if (plan.avantages_personnalises && plan.avantages_personnalises.length > 0) advantages.push(...plan.avantages_personnalises);
    return advantages;
  };

  // =====================================================
  // VÉRIFICATION DU PAIEMENT - VERSION CORRIGÉE
  // =====================================================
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
    
    setVerifying(true);
    setVerificationError(null);
    
    try {
      const montantFinal = getMontantFinal();
      const selectedPlan = getSelectedPlan();
      
      console.log('🔍 Vérification paiement:', {
        transaction_id: verificationData.transaction_id,
        numero_depot: verificationData.numero_depot,
        montant_attendu: montantFinal,
        plan: selectedPlan?.nom
      });
      
      // Recherche directe
      const { data: paiement, error: rechercheError } = await supabase
        .from('paiements_organisateurs')
        .select('*')
        .eq('transaction_id', verificationData.transaction_id)
        .maybeSingle();
      
      console.log('📊 Résultat recherche:', paiement);
      
      if (rechercheError) {
        console.error('Erreur recherche:', rechercheError);
        setVerificationError('Erreur lors de la vérification: ' + rechercheError.message);
        setVerifying(false);
        return;
      }
      
      if (!paiement) {
        setVerificationError('Transaction non trouvée. Vérifiez l\'ID et réessayez.');
        setVerifying(false);
        return;
      }
      
      console.log('📊 Statut du paiement:', paiement.statut);
      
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
      
      // Mettre à jour le statut
      const { error: updateError } = await supabase
        .from('paiements_organisateurs')
        .update({ 
          statut: 'valide', 
          valide_le: new Date().toISOString(),
          tarif_id: selectedPlan.id
        })
        .eq('id', paiement.id);
      
      if (updateError) {
        console.error('Erreur mise à jour:', updateError);
        setVerificationError('Erreur lors de la validation du paiement');
        setVerifying(false);
        return;
      }
      
      setTransactionInfo({ ...paiement, ...selectedPlan });
      setPaiementValide(true);
      setStep(3);
      toast.success('Paiement vérifié !');
      
    } catch (error) {
      console.error('Erreur vérification:', error);
      setVerificationError('Erreur lors de la vérification: ' + error.message);
    } finally {
      setVerifying(false);
    }
  };

  // Création nouveau compte
  const handleSubmitFormulaire = async (e) => {
    e.preventDefault();
    
    const errors = {};
    if (!formData.email) errors.email = 'Email requis';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Email invalide';
    if (!formData.nom_structure) errors.nom_structure = 'Nom de la structure requis';
    if (!formData.telephone) errors.telephone = 'Téléphone requis';
    if (!formData.numero_paiement) errors.numero_paiement = 'Numéro Orange Money requis';
    if (!formData.nom_paiement) errors.nom_paiement = 'Nom associé requis';
    if (!formData.password) errors.password = 'Mot de passe requis';
    else if (formData.password.length < 6) errors.password = '6 caractères minimum';
    if (formData.password !== formData.confirmPassword) errors.confirmPassword = 'Les mots de passe ne correspondent pas';
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    
    setCreatingAccount(true);
    
    try {
      const selectedPlan = getSelectedPlan();
      const dateExpiration = new Date();
      dateExpiration.setDate(dateExpiration.getDate() + selectedPlan.duree_jours);
      const now = new Date();
      
      // Créer l'utilisateur
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: formData.email.trim(),
        password: formData.password,
        email_confirm: true,
        user_metadata: { role: 'organisateur', nom_structure: formData.nom_structure }
      });
      
      if (authError) throw authError;
      if (!authData?.user) throw new Error('Erreur création compte');
      
      // Mettre à jour le profil
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          nom_structure: formData.nom_structure,
          telephone: formData.telephone,
          num_orange: formData.numero_paiement,
          nom_paiement: formData.nom_paiement,
          plan_id: selectedPlan.id,
          date_expiration: dateExpiration.toISOString(),
          est_actif: true,
          updated_at: now.toISOString(),
          created_at: now.toISOString()
        })
        .eq('id', authData.user.id);
      
      if (profileError) throw profileError;
      
      // Lier le paiement à l'utilisateur
      await supabase
        .from('paiements_organisateurs')
        .update({ organisateur_id: authData.user.id })
        .eq('id', transactionInfo.id);
      
      // Ajouter à l'historique
      await supabase
        .from('abonnements_organisateurs')
        .insert({
          organisateur_id: authData.user.id,
          plan: selectedPlan.nom.toLowerCase(),
          date_debut: now.toISOString(),
          date_fin: dateExpiration.toISOString(),
          montant_paye: transactionInfo.montant,
          statut: 'actif'
        });
      
      // Créer le partenaire
      await supabase
        .from('partenaires')
        .insert({
          organisateur_id: authData.user.id,
          nom_structure: formData.nom_structure,
          nombre_evenements: 0,
          premier_evenement: null,
          dernier_evenement: null,
          created_at: now.toISOString()
        });
      
      const avantagesListe = getAllAdvantages(selectedPlan);
      
      setSuccess({
        message: 'Votre compte a été créé avec succès !',
        date_creation: now,
        date_expiration: dateExpiration,
        email: formData.email,
        password: formData.password,
        plan_nom: selectedPlan.nom,
        plan_prix: selectedPlan.prix,
        plan_duree: selectedPlan.duree_jours,
        avantages: avantagesListe
      });
      setStep(4);
      toast.success('Compte créé avec succès !');
      
    } catch (error) {
      console.error('Erreur création compte:', error);
      toast.error(error.message || 'Erreur lors de la création du compte');
    } finally {
      setCreatingAccount(false);
    }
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

  const handleWhatsAppPrincipal = () => {
    window.open('https://wa.me/22607396519', '_blank');
  };

  const handleWhatsAppSecondaire = () => {
    window.open('https://wa.me/22601765372', '_blank');
  };

  const handleEmailContact = () => {
    window.location.href = 'mailto:fasoticket@yahoo.com';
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
      <div className="container mx-auto px-4 max-w-4xl">
        
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <img src={config?.logo_url || '/logo.png'} alt="FASO TICKET" className="h-20 w-auto" onError={(e) => { e.target.src = '/logo.png'; }} />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-festival-yellow mb-2">
            {config?.titre || 'BIENVENUE SUR FASOTICKET'}
          </h1>
          <p className="text-gray-400 italic text-lg">
            {config?.slogan || 'La meilleure plateforme de billetterie en ligne'}
          </p>
          <p className="text-gray-500 text-sm mt-2">
            🔒 0% de frais • Paiement sécurisé • Activation immédiate
          </p>
        </div>

        <div className="flex justify-center gap-6 mb-8 text-sm flex-wrap">
          <Link to="/partenaires" className="text-festival-yellow hover:underline">📋 Voir nos partenaires</Link>
          <a href="/#sponsors" className="text-festival-yellow hover:underline">⭐ Voir nos sponsors</a>
          <Link to="/login" className="text-gray-400 hover:text-festival-yellow transition">🔐 Déjà organisateur ? Se connecter</Link>
        </div>

        {/* Progress steps */}
        {step !== 4 && (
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
        )}

        {/* ÉTAPE 1 : Choix du plan */}
        {step === 1 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-2xl font-bold text-white mb-6 text-center">Choisissez votre <span className="text-festival-yellow">forfait</span></h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              {plans.map((plan) => {
                const advantages = getAllAdvantages(plan);
                const isExpanded = expandedPlans[plan.id];
                const visibleAdvantages = isExpanded ? advantages : advantages.slice(0, 5);
                const hasMoreAdvantages = advantages.length > 5;
                const isSelected = selectedPlanId === plan.id;
                
                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl p-6 border-2 transition relative cursor-pointer ${
                      isSelected
                        ? 'border-festival-yellow bg-festival-yellow/10'
                        : 'border-festival-gray bg-festival-black hover:border-festival-yellow/50'
                    }`}
                    onClick={() => selectPlan(plan.id)}
                  >
                    {plan.nom === 'Premium' && (
                      <div className="absolute -top-3 right-4 bg-festival-yellow text-festival-black px-3 py-1 rounded-full text-xs font-bold z-10">
                        Recommandé
                      </div>
                    )}
                    <h3 className="text-xl font-bold text-white">{plan.nom}</h3>
                    <p className="text-3xl font-bold text-festival-yellow mt-2">
                      {plan.prix.toLocaleString()} FCFA
                    </p>
                    <p className="text-sm text-gray-400 mt-1">
                      {plan.duree_jours >= 365 ? `${Math.floor(plan.duree_jours / 365)} an${Math.floor(plan.duree_jours / 365) > 1 ? 's' : ''}` : `${Math.floor(plan.duree_jours / 30)} mois`}
                    </p>
                    
                    <div className="mt-4 relative">
                      <div className="space-y-2">
                        {visibleAdvantages.map((adv, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-sm text-gray-300">
                            <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                            <span>{adv}</span>
                          </div>
                        ))}
                      </div>
                      
                      {hasMoreAdvantages && !isExpanded && (
                        <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-festival-black to-transparent pointer-events-none"></div>
                      )}
                      
                      <button
                        onClick={(e) => { e.stopPropagation(); openPlanDetails(plan); }}
                        className="w-full mt-3 text-festival-yellow text-sm hover:underline flex items-center justify-center gap-1 border border-festival-yellow/30 rounded-lg py-2"
                      >
                        <Eye className="h-3 w-3" /> Voir tous les avantages
                      </button>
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
              onClick={() => setStep(2)}
              disabled={!selectedPlanId}
              className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 text-lg"
            >
              Continuer - {getMontantFinal().toLocaleString()} FCFA
            </button>
          </div>
        )}

        {/* ÉTAPE 2 : Vérification du paiement */}
        {step === 2 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Vérifiez votre <span className="text-festival-yellow">paiement</span></h2>
            <p className="text-gray-400 text-center mb-6">Entrez les informations reçues par SMS après votre transfert</p>
            
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-gray-400">Forfait choisi :</span>
                <span className="text-festival-yellow font-bold">{getSelectedPlan()?.nom}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">Montant :</span>
                <span className="text-festival-yellow font-bold text-xl">{getMontantFinal().toLocaleString()} FCFA</span>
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
                <p className="text-xs text-gray-500 mt-1">Le numéro que vous avez utilisé pour envoyer l'argent</p>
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
                  {verifying ? <><Loader className="h-5 w-5 animate-spin" /> Vérification...</> : 'Vérifier mon paiement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ÉTAPE 3 : Formulaire complet organisateur */}
        {step === 3 && paiementValide && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Créez votre <span className="text-festival-yellow">compte organisateur</span></h2>
            <p className="text-gray-400 text-center mb-6">Complétez vos informations pour activer votre espace</p>
            
            <form onSubmit={handleSubmitFormulaire} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-gray-300 mb-2">Email *</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${formErrors.email ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                      placeholder="contact@mastructure.com"
                      required
                    />
                  </div>
                  {formErrors.email && <p className="text-festival-red text-xs mt-1">{formErrors.email}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Nom de la structure *</label>
                  <input
                    type="text"
                    name="nom_structure"
                    value={formData.nom_structure}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.nom_structure ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none uppercase`}
                    placeholder="MA STRUCTURE SARL"
                    required
                  />
                  {formErrors.nom_structure && <p className="text-festival-red text-xs mt-1">{formErrors.nom_structure}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Téléphone *</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                    <input
                      type="tel"
                      name="telephone"
                      value={formData.telephone}
                      onChange={handleInputChange}
                      className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${formErrors.telephone ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                      placeholder="70 12 34 56"
                      required
                    />
                  </div>
                  {formErrors.telephone && <p className="text-festival-red text-xs mt-1">{formErrors.telephone}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Numéro Orange Money *</label>
                  <div className="relative">
                    <Smartphone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                    <input
                      type="tel"
                      name="numero_paiement"
                      value={formData.numero_paiement}
                      onChange={handleInputChange}
                      className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${formErrors.numero_paiement ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                      placeholder="70 12 34 56"
                      required
                    />
                  </div>
                  {formErrors.numero_paiement && <p className="text-festival-red text-xs mt-1">{formErrors.numero_paiement}</p>}
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-gray-300 mb-2">
                    Nom associé au compte Orange Money *
                  </label>
                  <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3 mb-3">
                    <p className="text-sm text-gray-300">
                      ⚠️ <span className="font-bold text-festival-yellow">ATTENTION :</span> Veuillez inverser votre nom et prénom
                    </p>
                    <p className="text-xs text-gray-400">
                      Exemple : Si votre nom est <span className="text-festival-yellow font-bold">KABORE MOHAMED</span>, vous devez écrire <span className="text-festival-yellow font-bold">MOHAMED KABORE</span>
                    </p>
                  </div>
                  <div className="relative">
                    <CreditCard className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                    <input
                      type="text"
                      name="nom_paiement"
                      value={formData.nom_paiement}
                      onChange={handleInputChange}
                      className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${formErrors.nom_paiement ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none text-center font-bold tracking-wider uppercase`}
                      placeholder="MOHAMED KABORE"
                      required
                    />
                  </div>
                  {formErrors.nom_paiement && <p className="text-festival-red text-xs mt-1">{formErrors.nom_paiement}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Mot de passe *</label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.password ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="••••••••"
                    required
                  />
                  {formErrors.password && <p className="text-festival-red text-xs mt-1">{formErrors.password}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Confirmer le mot de passe *</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.confirmPassword ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="••••••••"
                    required
                  />
                  {formErrors.confirmPassword && <p className="text-festival-red text-xs mt-1">{formErrors.confirmPassword}</p>}
                </div>
              </div>
              
              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
                <p className="text-sm text-gray-300">
                  <span className="font-bold text-festival-yellow">Récapitulatif :</span> Forfait {getSelectedPlan()?.nom} - {getSelectedPlan()?.prix.toLocaleString()} FCFA
                </p>
              </div>
              
              <div className="flex gap-4 pt-4">
                <button
                  type="button"
                  onClick={() => { setStep(2); setPaiementValide(false); }}
                  className="flex-1 border border-festival-gray text-gray-300 py-3 rounded-lg hover:bg-festival-gray transition"
                >
                  Retour
                </button>
                <button
                  type="submit"
                  disabled={creatingAccount}
                  className="flex-1 bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {creatingAccount ? <><Loader className="h-5 w-5 animate-spin" /> Création...</> : 'Créer mon compte'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ÉTAPE 4 : Succès */}
        {step === 4 && success && (
          <div className="bg-festival-dark rounded-xl p-8 border border-green-500/30">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-10 w-10 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Compte créé avec succès !</h2>
              <p className="text-gray-400">{success.message}</p>
            </div>

            <div className="bg-festival-black rounded-xl p-6 mb-6">
              <h3 className="text-lg font-bold text-festival-yellow mb-4 flex items-center gap-2">
                <User className="h-5 w-5" />
                Récapitulatif de votre compte
              </h3>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Email de connexion</span>
                  <span className="text-white font-medium">{success.email}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Date de création</span>
                  <span className="text-white">{formatDate(success.date_creation)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Date d'expiration</span>
                  <span className="text-festival-yellow font-bold">{formatDate(success.date_expiration)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Plan souscrit</span>
                  <span className="text-festival-yellow font-bold">{success.plan_nom}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Montant payé</span>
                  <span className="text-festival-yellow font-bold">{success.plan_prix.toLocaleString()} FCFA</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Durée</span>
                  <span className="text-white">{success.plan_duree} jours</span>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-festival-gray">
                <p className="text-festival-yellow font-bold mb-3 flex items-center gap-2">
                  <Gift className="h-4 w-4" />
                  Avantages inclus dans votre plan {success.plan_nom}
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {success.avantages.map((avantage, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm text-gray-300">
                      <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                      <span>{avantage}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-xl p-6 mb-6">
              <div className="flex items-center gap-3 mb-4">
                <AlertCircle className="h-6 w-6 text-festival-yellow" />
                <h3 className="text-white font-bold">Besoin de modifier votre forfait ?</h3>
              </div>
              <p className="text-gray-300 text-sm mb-4">
                Pour changer de plan ou réactiver votre compte ultérieurement, veuillez contacter l'administrateur :
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  onClick={handleWhatsAppPrincipal}
                  className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold transition"
                >
                  <MessageCircle className="h-5 w-5" />
                  WhatsApp (07 396 519)
                </button>
                <button
                  onClick={handleWhatsAppSecondaire}
                  className="flex items-center justify-center gap-2 bg-green-600/70 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold transition"
                >
                  <MessageCircle className="h-5 w-5" />
                  WhatsApp (01 765 372)
                </button>
                <button
                  onClick={handleEmailContact}
                  className="flex items-center justify-center gap-2 bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
                >
                  <Mail className="h-5 w-5" />
                  fasoticket@yahoo.com
                </button>
              </div>
            </div>

            <Link
              to="/login"
              className="block w-full bg-festival-yellow text-festival-black text-center font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-lg"
            >
              Se connecter à mon espace
            </Link>
          </div>
        )}

        {/* Modal détails plan */}
        {selectedPlanForDetail && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Crown className="h-5 w-5 text-festival-yellow" />
                  {selectedPlanForDetail.nom} - Détails
                </h3>
                <button onClick={closePlanDetails} className="text-gray-400 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
              
              <div className="space-y-3">
                <div className="bg-festival-black rounded-lg p-3">
                  <p className="text-gray-400 text-sm">Prix</p>
                  <p className="text-2xl font-bold text-festival-yellow">{selectedPlanForDetail.prix.toLocaleString()} FCFA</p>
                  <p className="text-xs text-gray-500">
                    {selectedPlanForDetail.duree_jours >= 365 
                      ? `${Math.floor(selectedPlanForDetail.duree_jours / 365)} an${Math.floor(selectedPlanForDetail.duree_jours / 365) > 1 ? 's' : ''}`
                      : `${Math.floor(selectedPlanForDetail.duree_jours / 30)} mois`}
                  </p>
                </div>
                
                <div className="bg-festival-black rounded-lg p-3">
                  <p className="text-festival-yellow font-bold mb-2">📋 Tous les avantages</p>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {getAllAdvantages(selectedPlanForDetail).map((adv, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm text-gray-300">
                        <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
                        <span>{adv}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    selectPlan(selectedPlanForDetail.id);
                    closePlanDetails();
                  }}
                  className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
                >
                  Choisir ce forfait
                </button>
                <button
                  onClick={closePlanDetails}
                  className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
                >
                  Retour
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="mt-8 text-center">
          <p className="text-gray-500 text-sm">
            Une question ? Un problème ? 
            <button onClick={() => window.location.href = 'https://wa.me/22601765372'} className="text-festival-yellow hover:underline ml-1">
              Contactez l'administrateur
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}