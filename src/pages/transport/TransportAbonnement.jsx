import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Bus, ArrowLeft, Check, X, Crown, Ticket, Users, Store, 
  Route, Clock, Headphones, BarChart, MessageCircle, FileSpreadsheet, 
  FileText, TrendingUp, MapPin, Smartphone, Percent, Award, Zap, 
  GraduationCap, Code, Bell, History, WifiOff, QrCode, RotateCcw,
  Loader, AlertCircle, Phone, Mail, CheckCircle, Shield, Lock,
  ChevronDown, ChevronUp, Star, Sparkles, DollarSign, Eye, EyeOff,
  Power, PowerOff, Edit, Save, RefreshCw
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getTransportConfig } from '../../lib/supabase';
import { supabaseAdmin } from '../../lib/supabaseAdmin';
import toast from 'react-hot-toast';

// Icônes pour les avantages
const AVANTAGES_ICONES = {
  staff: Users,
  guichets: Store,
  trajets_illimites: Route,
  horaires_illimites: Clock,
  ventes_illimitees: Ticket,
  support_24_7: Headphones,
  tableau_bord_temps_reel: BarChart,
  gestion_avis: MessageCircle,
  export_csv: FileSpreadsheet,
  export_excel: FileSpreadsheet,
  export_pdf: FileText,
  statistiques_avancees: TrendingUp,
  gps_bus: MapPin,
  communication_interne: MessageCircle,
  marketing_sms: Smartphone,
  marketing_email: MessageCircle,
  personnalisation_ticket: Ticket,
  multi_villes: MapPin,
  paiement_orange: Smartphone,
  paiement_moov: Smartphone,
  commission_reduite: Percent,
  badge_premium: Award,
  priorite_support: Zap,
  formation_gratuite: GraduationCap,
  api_acces: Code,
  rapports_personnalises: FileText,
  alerte_stock: Bell,
  historique_illimite: History,
  mode_hors_ligne: WifiOff,
  scan_qr_rapide: QrCode,
  annulation_gratuite: RotateCcw,
  remboursement_automatique: RotateCcw
};

export default function TransportAbonnement() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [config, setConfig] = useState(null);
  const [avantages, setAvantages] = useState({ basique: [], premium: [] });
  const [prixPlans, setPrixPlans] = useState({ basique: 100000, premium: 175000 });
  const [selectedPlan, setSelectedPlan] = useState('premium');
  const [expandedBasic, setExpandedBasic] = useState(true);
  const [expandedPremium, setExpandedPremium] = useState(true);
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [paiementValide, setPaiementValide] = useState(false);
  const [transactionInfo, setTransactionInfo] = useState(null);
  const [verificationError, setVerificationError] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [success, setSuccess] = useState(null);
  const [numeroOrange, setNumeroOrange] = useState('66987175');
  
  const [verificationData, setVerificationData] = useState({
    transaction_id: '',
    numero_depot: ''
  });
  
  const [formData, setFormData] = useState({
    nom: '',
    responsable: '',
    telephone: '',
    email: '',
    adresse: '',
    password: '',
    confirmPassword: ''
  });
  
  const [formErrors, setFormErrors] = useState({});

  const plans = {
    basique: {
      nom: 'Basique',
      prix: prixPlans.basique,
      description: 'Idéal pour démarrer votre activité de transport',
      couleur: 'blue'
    },
    premium: {
      nom: 'Premium',
      prix: prixPlans.premium,
      description: 'Pour les sociétés qui veulent aller plus loin',
      couleur: 'purple'
    }
  };

  const mountedRef = useRef(true);
  const createInProgress = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    fetchConfig();
    fetchAvantages();
    fetchPrixPlans();
    fetchNumeroOrange();
    
    return () => {
      mountedRef.current = false;
    };
  }, []);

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

  const fetchPrixPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('transport_prix_plans')
        .select('*')
        .maybeSingle();
      
      if (data && mountedRef.current) {
        setPrixPlans({
          basique: data.prix_basique || 100000,
          premium: data.prix_premium || 175000
        });
      }
    } catch (error) {
      console.error('Erreur chargement prix:', error);
    }
  };

  const fetchAvantages = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('transport_avantages_plans')
        .select('*')
        .order('ordre', { ascending: true });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        const basique = (data || []).filter(a => a.plan_type === 'basique' && a.est_actif);
        const premium = (data || []).filter(a => a.plan_type === 'premium' && a.est_actif);
        setAvantages({ basique, premium });
      }
    } catch (error) {
      console.error('Erreur chargement avantages:', error);
      // Avantages par défaut
      setAvantages({
        basique: [
          { avantage_key: 'staff', avantage_nom: '35 Agents de bord', avantage_description: 'Maximum 35 agents' },
          { avantage_key: 'guichets', avantage_nom: '15 Guichets', avantage_description: 'Maximum 15 points de vente' },
          { avantage_key: 'trajets_illimites', avantage_nom: 'Trajets illimités', avantage_description: 'Créez autant de trajets que vous voulez' },
          { avantage_key: 'support_24_7', avantage_nom: 'Support client 24/7', avantage_description: 'Assistance par WhatsApp et téléphone' },
          { avantage_key: 'export_csv', avantage_nom: 'Export CSV', avantage_description: 'Exportez vos données au format CSV' },
        ],
        premium: [
          { avantage_key: 'staff', avantage_nom: '50 Agents de bord', avantage_description: 'Maximum 50 agents' },
          { avantage_key: 'guichets', avantage_nom: '30 Guichets', avantage_description: 'Maximum 30 points de vente' },
          { avantage_key: 'trajets_illimites', avantage_nom: 'Trajets illimités', avantage_description: 'Créez autant de trajets que vous voulez' },
          { avantage_key: 'support_24_7', avantage_nom: 'Support client 24/7', avantage_description: 'Assistance par WhatsApp et téléphone' },
          { avantage_key: 'export_excel', avantage_nom: 'Export Excel', avantage_description: 'Exportez vos données au format Excel' },
          { avantage_key: 'export_pdf', avantage_nom: 'Export PDF', avantage_description: 'Rapports PDF professionnels' },
          { avantage_key: 'statistiques_avancees', avantage_nom: 'Statistiques avancées', avantage_description: 'Analyses détaillées de vos ventes' },
          { avantage_key: 'gps_bus', avantage_nom: 'GPS des bus', avantage_description: 'Suivez vos bus en temps réel' },
          { avantage_key: 'commission_reduite', avantage_nom: 'Commission réduite (3%)', avantage_description: 'Au lieu de 5%' },
        ]
      });
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
  };

  const handleContinue = () => {
    setStep(2);
  };

  const handleVerificationChange = (e) => {
    const { name, value } = e.target;
    setVerificationData(prev => ({ ...prev, [name]: value }));
    setVerificationError(null);
  };

  const getMontantFinal = () => {
    return plans[selectedPlan].prix;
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
    
    setVerifying(true);
    setVerificationError(null);
    
    try {
      const montantFinal = getMontantFinal();
      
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
      
      const { error: updateError } = await supabase
        .from('paiements_transport')
        .update({ 
          statut: 'valide', 
          valide_le: new Date().toISOString()
        })
        .eq('id', paiement.id);
      
      if (updateError) {
        setVerificationError('Erreur lors de la validation du paiement');
        setVerifying(false);
        return;
      }
      
      if (mountedRef.current) {
        setTransactionInfo(paiement);
        setPaiementValide(true);
        setStep(3);
        toast.success('Paiement vérifié !');
      }
      
    } catch (error) {
      console.error('Erreur vérification:', error);
      if (mountedRef.current) setVerificationError('Erreur lors de la vérification');
    } finally {
      if (mountedRef.current) setVerifying(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validatePassword = (password) => {
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    return password.length >= 12 && hasUpperCase && hasLowerCase && hasSpecial;
  };

  const handleSubmitFormulaire = async (e) => {
    e.preventDefault();
    
    if (createInProgress.current) {
      toast.info('Création en cours, veuillez patienter...');
      return;
    }
    
    const errors = {};
    if (!formData.nom) errors.nom = 'Nom de la société requis';
    if (!formData.responsable) errors.responsable = 'Nom du responsable requis';
    if (!formData.telephone) errors.telephone = 'Téléphone requis';
    if (!formData.email) errors.email = 'Email requis';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) errors.email = 'Email invalide';
    if (!formData.adresse) errors.adresse = 'Adresse requise';
    if (!formData.password) errors.password = 'Mot de passe requis';
    else if (!validatePassword(formData.password)) {
      errors.password = '12 caractères minimum avec 2 majuscules, 2 minuscules et 2 caractères spéciaux';
    }
    if (formData.password !== formData.confirmPassword) errors.confirmPassword = 'Les mots de passe ne correspondent pas';
    
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    
    createInProgress.current = true;
    setCreatingAccount(true);
    
    try {
      const dateExpiration = new Date();
      dateExpiration.setDate(dateExpiration.getDate() + 30);
      
      const slug = formData.nom.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      
      // Créer l'utilisateur auth
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: formData.email.trim(),
        password: formData.password,
        email_confirm: true,
        user_metadata: { 
          role: 'societe_transport',
          nom_societe: formData.nom
        }
      });
      
      if (authError) throw authError;
      
      // Créer la société
      const { error: societeError } = await supabase
        .from('transport_societes')
        .insert({
          id: authData.user.id,
          nom: formData.nom.trim(),
          slug: slug,
          responsable: formData.responsable.trim(),
          telephone: formData.telephone.trim(),
          email: formData.email.trim(),
          adresse: formData.adresse.trim(),
          plan: selectedPlan,
          date_expiration: dateExpiration.toISOString(),
          est_actif: true,
          created_at: new Date().toISOString()
        });
      
      if (societeError) throw societeError;
      
      // Créer l'abonnement
      await supabase
        .from('transport_abonnements')
        .insert({
          societe_id: authData.user.id,
          plan: selectedPlan,
          montant_paye: plans[selectedPlan].prix,
          date_debut: new Date().toISOString(),
          date_fin: dateExpiration.toISOString(),
          statut: 'actif',
          transaction_id: transactionInfo.id
        });
      
      if (mountedRef.current) {
        setSuccess({
          message: 'Votre compte a été créé avec succès !',
          email: formData.email,
          societe: formData.nom,
          plan: plans[selectedPlan].nom
        });
        setStep(4);
        toast.success('Compte créé avec succès !');
      }
      
    } catch (error) {
      console.error('Erreur création compte:', error);
      if (mountedRef.current) toast.error(error.message || 'Erreur lors de la création du compte');
    } finally {
      if (mountedRef.current) setCreatingAccount(false);
      setTimeout(() => { createInProgress.current = false; }, 1000);
    }
  };

  const renderAvantage = (avantage, planType) => {
    const IconComponent = AVANTAGES_ICONES[avantage.avantage_key] || Check;
    const isPremium = planType === 'premium';
    const isAvailableInBasic = avantages.basique.some(a => a.avantage_key === avantage.avantage_key);
    
    if (planType === 'premium' && !isAvailableInBasic) {
      return (
        <div key={avantage.avantage_key} className="flex items-start gap-3 py-2">
          <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 flex-shrink-0">
            <IconComponent className="h-4 w-4" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-gray-200 text-sm font-medium">{avantage.avantage_nom}</span>
              <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="h-3 w-3" />
                Exclusif
              </span>
            </div>
            {avantage.avantage_description && (
              <p className="text-xs text-gray-500 mt-0.5">{avantage.avantage_description}</p>
            )}
          </div>
        </div>
      );
    }
    
    return (
      <div key={avantage.avantage_key} className="flex items-start gap-3 py-2">
        <div className={`p-2 rounded-lg flex-shrink-0 ${
          isPremium ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'
        }`}>
          <IconComponent className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <span className="text-gray-200 text-sm font-medium">{avantage.avantage_nom}</span>
          {avantage.avantage_description && (
            <p className="text-xs text-gray-500 mt-0.5">{avantage.avantage_description}</p>
          )}
        </div>
        <Check className="h-4 w-4 text-green-500 flex-shrink-0" />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-festival-black to-festival-dark py-12">
      <div className="container mx-auto px-4 max-w-7xl">
        
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="text-center mb-8">
          <div className="inline-block bg-festival-yellow/20 p-4 rounded-full mb-4">
            <Bus className="h-10 w-10 text-festival-yellow" />
          </div>
          <h1 className="text-4xl font-bold text-festival-yellow mb-2">
            Devenir partenaire transport
          </h1>
          <p className="text-gray-400 text-lg">
            Choisissez votre formule et commencez à vendre vos billets en ligne
          </p>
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
            <h2 className="text-2xl font-bold text-white mb-6 text-center">Choisissez votre <span className="text-festival-yellow">formule</span></h2>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-6xl mx-auto mb-8">
              {/* Plan Basique */}
              <div 
                className={`relative bg-festival-black rounded-2xl overflow-hidden border-2 transition cursor-pointer ${
                  selectedPlan === 'basique' 
                    ? 'border-blue-500 shadow-lg shadow-blue-500/20 scale-[1.02]' 
                    : 'border-festival-gray hover:border-blue-500/50'
                }`}
                onClick={() => handleSelectPlan('basique')}
              >
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold text-white">Basique</h2>
                    <div className={`w-6 h-6 rounded-full border-2 ${
                      selectedPlan === 'basique' 
                        ? 'border-blue-500 bg-blue-500' 
                        : 'border-gray-500'
                    }`}>
                      {selectedPlan === 'basique' && <Check className="h-4 w-4 text-white m-0.5" />}
                    </div>
                  </div>
                  
                  <p className="text-gray-400 text-sm mb-4">
                    Idéal pour démarrer votre activité de transport
                  </p>
                  
                  <div className="mb-4">
                    <span className="text-4xl font-bold text-blue-400">{prixPlans.basique.toLocaleString()}</span>
                    <span className="text-gray-400 ml-2">FCFA / mois</span>
                  </div>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setExpandedBasic(!expandedBasic); }}
                    className="w-full flex items-center justify-between text-gray-400 hover:text-white transition mb-3"
                  >
                    <span className="text-sm font-medium">Avantages inclus ({avantages.basique.length})</span>
                    {expandedBasic ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  
                  {expandedBasic && (
                    <div className="space-y-1 max-h-96 overflow-y-auto pr-2">
                      {avantages.basique.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-4">Chargement des avantages...</p>
                      ) : (
                        avantages.basique.map(avantage => renderAvantage(avantage, 'basique'))
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Plan Premium */}
              <div 
                className={`relative bg-festival-black rounded-2xl overflow-hidden border-2 transition cursor-pointer ${
                  selectedPlan === 'premium' 
                    ? 'border-purple-500 shadow-lg shadow-purple-500/20 scale-[1.02]' 
                    : 'border-festival-gray hover:border-purple-500/50'
                }`}
                onClick={() => handleSelectPlan('premium')}
              >
                {/* Badge Recommandé - BIEN VISIBLE */}
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-1.5 rounded-full text-sm font-bold z-10 shadow-lg flex items-center gap-2 whitespace-nowrap">
                  <Star className="h-4 w-4 fill-white" />
                  RECOMMANDÉ
                  <Star className="h-4 w-4 fill-white" />
                </div>
                
                <div className="p-6 pt-8">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-bold text-white">Premium</h2>
                      <Crown className="h-5 w-5 text-purple-400" />
                    </div>
                    <div className={`w-6 h-6 rounded-full border-2 ${
                      selectedPlan === 'premium' 
                        ? 'border-purple-500 bg-purple-500' 
                        : 'border-gray-500'
                    }`}>
                      {selectedPlan === 'premium' && <Check className="h-4 w-4 text-white m-0.5" />}
                    </div>
                  </div>
                  
                  <p className="text-gray-400 text-sm mb-4">
                    Pour les sociétés qui veulent aller plus loin
                  </p>
                  
                  <div className="mb-4">
                    <span className="text-4xl font-bold text-purple-400">{prixPlans.premium.toLocaleString()}</span>
                    <span className="text-gray-400 ml-2">FCFA / mois</span>
                  </div>

                  <button 
                    onClick={(e) => { e.stopPropagation(); setExpandedPremium(!expandedPremium); }}
                    className="w-full flex items-center justify-between text-gray-400 hover:text-white transition mb-3"
                  >
                    <span className="text-sm font-medium">Avantages inclus ({avantages.premium.length})</span>
                    {expandedPremium ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  
                  {expandedPremium && (
                    <div className="space-y-1 max-h-96 overflow-y-auto pr-2">
                      {avantages.premium.length === 0 ? (
                        <p className="text-gray-500 text-sm text-center py-4">Chargement des avantages...</p>
                      ) : (
                        avantages.premium.map(avantage => renderAvantage(avantage, 'premium'))
                      )}
                    </div>
                  )}
                </div>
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
            
            <button
              onClick={handleContinue}
              className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-lg"
            >
              Continuer - {getMontantFinal().toLocaleString()} FCFA
            </button>
          </div>
        )}

        {/* ÉTAPE 2 : Vérification du paiement */}
        {step === 2 && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Vérifiez votre <span className="text-festival-yellow">paiement</span></h2>
            <p className="text-gray-400 text-center mb-6">Entrez les informations reçues par SMS après votre transfert</p>
            
            <div className="bg-festival-black rounded-lg p-4 mb-6">
              <div className="flex justify-between items-center mb-3">
                <span className="text-gray-400">Formule choisie :</span>
                <span className="text-festival-yellow font-bold">{plans[selectedPlan].nom}</span>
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
                  {verifying ? <><Loader className="h-5 w-5 animate-spin" /> Vérification...</> : 'Vérifier mon paiement'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ÉTAPE 3 : Formulaire société */}
        {step === 3 && paiementValide && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Créez votre <span className="text-festival-yellow">compte société</span></h2>
            <p className="text-gray-400 text-center mb-6">Complétez vos informations pour activer votre espace</p>
            
            <form onSubmit={handleSubmitFormulaire} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-gray-300 mb-2">Nom de la société *</label>
                  <input
                    type="text"
                    name="nom"
                    value={formData.nom}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.nom ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none uppercase`}
                    placeholder="MA SOCIÉTÉ DE TRANSPORT"
                    required
                  />
                  {formErrors.nom && <p className="text-festival-red text-xs mt-1">{formErrors.nom}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Nom du responsable *</label>
                  <input
                    type="text"
                    name="responsable"
                    value={formData.responsable}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.responsable ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="KABORE MOHAMED"
                    required
                  />
                  {formErrors.responsable && <p className="text-festival-red text-xs mt-1">{formErrors.responsable}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Téléphone *</label>
                  <input
                    type="tel"
                    name="telephone"
                    value={formData.telephone}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.telephone ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="70 12 34 56"
                    required
                  />
                  {formErrors.telephone && <p className="text-festival-red text-xs mt-1">{formErrors.telephone}</p>}
                </div>
                
                <div>
                  <label className="block text-gray-300 mb-2">Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.email ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="contact@masociete.com"
                    required
                  />
                  {formErrors.email && <p className="text-festival-red text-xs mt-1">{formErrors.email}</p>}
                </div>
                
                <div className="md:col-span-2">
                  <label className="block text-gray-300 mb-2">Adresse *</label>
                  <input
                    type="text"
                    name="adresse"
                    value={formData.adresse}
                    onChange={handleInputChange}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${formErrors.adresse ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    placeholder="Ouagadougou, Burkina Faso"
                    required
                  />
                  {formErrors.adresse && <p className="text-festival-red text-xs mt-1">{formErrors.adresse}</p>}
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
                  <p className="text-xs text-gray-500 mt-1">
                    12 caractères minimum avec 2 majuscules, 2 minuscules et 2 caractères spéciaux
                  </p>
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
                  <span className="font-bold text-festival-yellow">Récapitulatif :</span> Formule {plans[selectedPlan].nom} - {getMontantFinal().toLocaleString()} FCFA / mois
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
          <div className="bg-festival-dark rounded-xl p-8 border border-green-500/30 max-w-2xl mx-auto">
            <div className="text-center mb-6">
              <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="h-10 w-10 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Compte créé avec succès !</h2>
              <p className="text-gray-400">{success.message}</p>
            </div>

            <div className="bg-festival-black rounded-xl p-6 mb-6">
              <h3 className="text-lg font-bold text-festival-yellow mb-4">Récapitulatif de votre compte</h3>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Société</span>
                  <span className="text-white font-medium">{success.societe}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Email de connexion</span>
                  <span className="text-white font-medium">{success.email}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-festival-gray">
                  <span className="text-gray-400">Formule souscrite</span>
                  <span className="text-festival-yellow font-bold">{success.plan}</span>
                </div>
              </div>
            </div>

            <Link
              to="/transport/login"
              className="block w-full bg-festival-yellow text-festival-black text-center font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-lg"
            >
              Accéder à mon espace
            </Link>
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