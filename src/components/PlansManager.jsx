import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Loader, CheckCircle, XCircle, Crown, Calendar, DollarSign, Users, Ticket, Code, Star, Gift, ArrowUp, ArrowDown, PlusCircle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function PlansManager() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [customAdvantages, setCustomAdvantages] = useState([]);
  const [newAdvantage, setNewAdvantage] = useState('');
  
  const [formData, setFormData] = useState({
    nom: '',
    prix: '',
    duree_jours: '',
    ordre: 0,
    est_actif: true,
    est_visible_paiement: true,
    visible_a_la_une: false,
    visible_a_la_boutique: true,
    evenements_max: 2,
    agents_max: 2,
    codes_max: 5,
    type_simple: true,
    type_vip: true,
    type_vvip: false,
    type_stand: false,
    type_salon: false,
    type_personnalise: false,
    peut_creer_code_promo: false,
    peut_modifier_evenement: false,
    statistiques_avancees: false,
    export_avance: false,
    gps_bus: false,
    communication_interne: false,
    marketing: false,
    avantages_personnalises: []
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .order('ordre', { ascending: true });
      
      if (error) throw error;
      setPlans(data || []);
    } catch (error) {
      console.error('Erreur chargement plans:', error);
      toast.error('Erreur lors du chargement des plans');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (plan = null) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        nom: plan.nom,
        prix: plan.prix,
        duree_jours: plan.duree_jours,
        ordre: plan.ordre,
        est_actif: plan.est_actif,
        est_visible_paiement: plan.est_visible_paiement !== undefined ? plan.est_visible_paiement : true,
        visible_a_la_une: plan.visible_a_la_une || false,
        visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
        evenements_max: plan.evenements_max,
        agents_max: plan.agents_max,
        codes_max: plan.codes_max,
        type_simple: plan.type_simple,
        type_vip: plan.type_vip,
        type_vvip: plan.type_vvip,
        type_stand: plan.type_stand,
        type_salon: plan.type_salon,
        type_personnalise: plan.type_personnalise,
        peut_creer_code_promo: plan.peut_creer_code_promo,
        peut_modifier_evenement: plan.peut_modifier_evenement,
        statistiques_avancees: plan.statistiques_avancees,
        export_avance: plan.export_avance,
        gps_bus: plan.gps_bus,
        communication_interne: plan.communication_interne,
        marketing: plan.marketing,
        avantages_personnalises: plan.avantages_personnalises || []
      });
      setCustomAdvantages(plan.avantages_personnalises || []);
    } else {
      setEditingPlan(null);
      setFormData({
        nom: '',
        prix: '',
        duree_jours: '',
        ordre: plans.length,
        est_actif: true,
        est_visible_paiement: true,
        visible_a_la_une: false,
        visible_a_la_boutique: true,
        evenements_max: 2,
        agents_max: 2,
        codes_max: 5,
        type_simple: true,
        type_vip: true,
        type_vvip: false,
        type_stand: false,
        type_salon: false,
        type_personnalise: false,
        peut_creer_code_promo: false,
        peut_modifier_evenement: false,
        statistiques_avancees: false,
        export_avance: false,
        gps_bus: false,
        communication_interne: false,
        marketing: false,
        avantages_personnalises: []
      });
      setCustomAdvantages([]);
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingPlan(null);
    setCustomAdvantages([]);
    setNewAdvantage('');
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const addCustomAdvantage = () => {
    if (!newAdvantage.trim()) {
      toast.error('Veuillez entrer un avantage');
      return;
    }
    setCustomAdvantages([...customAdvantages, newAdvantage.trim()]);
    setNewAdvantage('');
  };

  const removeCustomAdvantage = (index) => {
    setCustomAdvantages(customAdvantages.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.nom.trim()) {
      toast.error('Veuillez entrer un nom pour le plan');
      return;
    }
    
    if (!formData.prix || parseInt(formData.prix) <= 0) {
      toast.error('Veuillez entrer un prix valide');
      return;
    }
    
    if (!formData.duree_jours || parseInt(formData.duree_jours) <= 0) {
      toast.error('Veuillez entrer une durée valide (en jours)');
      return;
    }
    
    setSubmitting(true);
    
    try {
      const planData = {
        nom: formData.nom.trim(),
        prix: parseInt(formData.prix),
        duree_jours: parseInt(formData.duree_jours),
        ordre: parseInt(formData.ordre) || 0,
        est_actif: formData.est_actif,
        est_visible_paiement: formData.est_visible_paiement,
        visible_a_la_une: formData.visible_a_la_une,
        visible_a_la_boutique: formData.visible_a_la_boutique,
        evenements_max: formData.evenements_max === -1 ? 999999 : formData.evenements_max,
        agents_max: formData.agents_max === -1 ? 999999 : formData.agents_max,
        codes_max: formData.codes_max === -1 ? 999999 : formData.codes_max,
        type_simple: formData.type_simple,
        type_vip: formData.type_vip,
        type_vvip: formData.type_vvip,
        type_stand: formData.type_stand,
        type_salon: formData.type_salon,
        type_personnalise: formData.type_personnalise,
        peut_creer_code_promo: formData.peut_creer_code_promo,
        peut_modifier_evenement: formData.peut_modifier_evenement,
        statistiques_avancees: formData.statistiques_avancees,
        export_avance: formData.export_avance,
        gps_bus: formData.gps_bus,
        communication_interne: formData.communication_interne,
        marketing: formData.marketing,
        avantages_personnalises: customAdvantages
      };
      
      let result;
      if (editingPlan) {
        const { error } = await supabase
          .from('plans')
          .update(planData)
          .eq('id', editingPlan.id);
        
        if (error) throw error;
        toast.success('Plan modifié avec succès');
      } else {
        const { error } = await supabase
          .from('plans')
          .insert(planData);
        
        if (error) throw error;
        toast.success('Plan ajouté avec succès');
      }
      
      handleCloseModal();
      fetchPlans();
      
    } catch (error) {
      console.error('Erreur:', error);
      toast.error(error.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (plan) => {
    if (!window.confirm(`Supprimer le plan "${plan.nom}" ? Cette action est irréversible.`)) {
      return;
    }
    
    try {
      const { error } = await supabase
        .from('plans')
        .delete()
        .eq('id', plan.id);
      
      if (error) throw error;
      
      toast.success('Plan supprimé avec succès');
      fetchPlans();
    } catch (error) {
      console.error('Erreur suppression:', error);
      toast.error('Erreur lors de la suppression');
    }
  };

  const handleMoveUp = async (plan, index) => {
    if (index === 0) return;
    
    const prevPlan = plans[index - 1];
    try {
      await supabase
        .from('plans')
        .update({ ordre: prevPlan.ordre })
        .eq('id', plan.id);
      
      await supabase
        .from('plans')
        .update({ ordre: plan.ordre })
        .eq('id', prevPlan.id);
      
      fetchPlans();
    } catch (error) {
      console.error('Erreur réorganisation:', error);
    }
  };

  const handleMoveDown = async (plan, index) => {
    if (index === plans.length - 1) return;
    
    const nextPlan = plans[index + 1];
    try {
      await supabase
        .from('plans')
        .update({ ordre: nextPlan.ordre })
        .eq('id', plan.id);
      
      await supabase
        .from('plans')
        .update({ ordre: plan.ordre })
        .eq('id', nextPlan.id);
      
      fetchPlans();
    } catch (error) {
      console.error('Erreur réorganisation:', error);
    }
  };

  const formatPrix = (prix) => {
    return prix.toLocaleString() + ' FCFA';
  };

  const formatDuree = (jours) => {
    if (jours >= 365) return `${Math.floor(jours / 365)} an${Math.floor(jours / 365) > 1 ? 's' : ''}`;
    if (jours >= 30) return `${Math.floor(jours / 30)} mois`;
    return `${jours} jours`;
  };

  const formatLimite = (value) => {
    if (value >= 999999) return 'Illimité';
    return value;
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Plans d'abonnement</h2>
          <p className="text-gray-400 text-sm mt-1">Gérez les forfaits disponibles pour les organisateurs</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Ajouter un plan
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="text-center py-12 bg-festival-black rounded-xl border border-festival-gray">
          <Crown className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">Aucun plan pour le moment</p>
          <button
            onClick={() => handleOpenModal()}
            className="mt-3 text-festival-yellow text-sm hover:underline"
          >
            Créer le premier plan
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan, index) => (
            <div
              key={plan.id}
              className={`bg-festival-dark rounded-xl p-5 border transition ${
                plan.est_actif
                  ? 'border-festival-gray hover:border-festival-yellow/50'
                  : 'border-gray-500/30 opacity-60'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <Crown className={`h-6 w-6 ${plan.est_actif ? 'text-festival-yellow' : 'text-gray-500'}`} />
                    <h3 className="text-xl font-bold text-white">{plan.nom}</h3>
                    {plan.est_actif ? (
                      <span className="px-2 py-0.5 bg-green-500/20 text-green-500 rounded-full text-xs font-medium">Actif</span>
                    ) : (
                      <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 rounded-full text-xs font-medium">Inactif</span>
                    )}
                    {plan.est_visible_paiement && (
                      <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 rounded-full text-xs font-medium">Visible paiement</span>
                    )}
                    {plan.visible_a_la_une && (
                      <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full text-xs font-medium">⭐ À la une</span>
                    )}
                    {plan.visible_a_la_boutique && (
                      <span className="px-2 py-0.5 bg-green-500/20 text-green-400 rounded-full text-xs font-medium">🛒 Boutique</span>
                    )}
                  </div>
                  
                  <div className="flex flex-wrap gap-4 mb-3">
                    <div className="flex items-center gap-1 text-gray-300">
                      <DollarSign className="h-4 w-4 text-festival-yellow" />
                      <span className="font-bold text-festival-yellow">{formatPrix(plan.prix)}</span>
                    </div>
                    <div className="flex items-center gap-1 text-gray-300">
                      <Calendar className="h-4 w-4 text-festival-yellow" />
                      <span>{formatDuree(plan.duree_jours)}</span>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                    <div className="flex items-center gap-1">
                      <Users className="h-3 w-3 text-gray-500" />
                      <span className="text-gray-400">Événements: <span className="text-white">{formatLimite(plan.evenements_max)}</span></span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Users className="h-3 w-3 text-gray-500" />
                      <span className="text-gray-400">Agents: <span className="text-white">{formatLimite(plan.agents_max)}</span></span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Code className="h-3 w-3 text-gray-500" />
                      <span className="text-gray-400">Codes: <span className="text-white">{formatLimite(plan.codes_max)}</span></span>
                    </div>
                  </div>
                  
                  {plan.avantages_personnalises && plan.avantages_personnalises.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {plan.avantages_personnalises.map((avantage, idx) => (
                        <span key={idx} className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full">
                          ✨ {avantage}
                        </span>
                      ))}
                    </div>
                  )}
                  
                  <div className="flex flex-wrap gap-3 mt-2">
                    {plan.peut_creer_code_promo && <span className="text-xs bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full">Codes promo</span>}
                    {plan.peut_modifier_evenement && <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">Modification</span>}
                    {plan.statistiques_avancees && <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full">Stats avancées</span>}
                    {plan.export_avance && <span className="text-xs bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full">Export</span>}
                    {plan.gps_bus && <span className="text-xs bg-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full">GPS/Bus</span>}
                    {plan.communication_interne && <span className="text-xs bg-pink-500/20 text-pink-400 px-2 py-0.5 rounded-full">Communication</span>}
                    {plan.marketing && <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">Marketing</span>}
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleMoveUp(plan, index)}
                    disabled={index === 0}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition disabled:opacity-50"
                    title="Monter"
                  >
                    <ArrowUp className="h-4 w-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => handleMoveDown(plan, index)}
                    disabled={index === plans.length - 1}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition disabled:opacity-50"
                    title="Descendre"
                  >
                    <ArrowDown className="h-4 w-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => handleOpenModal(plan)}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition"
                    title="Modifier"
                  >
                    <Edit className="h-4 w-4 text-gray-400 hover:text-festival-yellow" />
                  </button>
                  <button
                    onClick={() => handleDelete(plan)}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-red/20 transition"
                    title="Supprimer"
                  >
                    <Trash2 className="h-4 w-4 text-gray-400 hover:text-festival-red" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal d'ajout/modification */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {editingPlan ? 'Modifier le plan' : 'Ajouter un plan'}
              </h3>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Informations générales */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Informations générales</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-gray-300 mb-2">Nom du plan *</label>
                    <input
                      type="text"
                      name="nom"
                      value={formData.nom}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 mb-2">Prix (FCFA) *</label>
                    <input
                      type="number"
                      name="prix"
                      value={formData.prix}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      min="0"
                      step="100"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 mb-2">Durée (jours) *</label>
                    <input
                      type="number"
                      name="duree_jours"
                      value={formData.duree_jours}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      min="1"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 mb-2">Ordre d'affichage</label>
                    <input
                      type="number"
                      name="ordre"
                      value={formData.ordre}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="est_actif"
                      checked={formData.est_actif}
                      onChange={handleInputChange}
                      className="w-4 h-4"
                    />
                    <label className="text-gray-300">Actif (visible par les organisateurs)</label>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="est_visible_paiement"
                      checked={formData.est_visible_paiement}
                      onChange={handleInputChange}
                      className="w-4 h-4"
                    />
                    <label className="text-gray-300">Visible sur la page paiement</label>
                  </div>
                </div>
              </div>

              {/* Visibilité (NOUVEAU) */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Visibilité des événements</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="visible_a_la_une"
                      checked={formData.visible_a_la_une}
                      onChange={handleInputChange}
                      className="w-4 h-4"
                    />
                    <label className="text-gray-300">⭐ Visible à la une (page d'accueil)</label>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      name="visible_a_la_boutique"
                      checked={formData.visible_a_la_boutique}
                      onChange={handleInputChange}
                      className="w-4 h-4"
                    />
                    <label className="text-gray-300">🛒 Visible dans la boutique</label>
                  </div>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  Les événements des organisateurs avec ce plan apparaîtront selon ces paramètres
                </p>
              </div>

              {/* Limites */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Limites</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-gray-300 mb-2">Événements maximum</label>
                    <select
                      name="evenements_max"
                      value={formData.evenements_max}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    >
                      <option value={2}>2 événements</option>
                      <option value={5}>5 événements</option>
                      <option value={10}>10 événements</option>
                      <option value={20}>20 événements</option>
                      <option value={-1}>Illimité</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-300 mb-2">Agents maximum</label>
                    <select
                      name="agents_max"
                      value={formData.agents_max}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    >
                      <option value={2}>2 agents</option>
                      <option value={5}>5 agents</option>
                      <option value={10}>10 agents</option>
                      <option value={20}>20 agents</option>
                      <option value={-1}>Illimité</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-gray-300 mb-2">Codes maximum</label>
                    <select
                      name="codes_max"
                      value={formData.codes_max}
                      onChange={handleInputChange}
                      className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    >
                      <option value={5}>5 codes</option>
                      <option value={15}>15 codes</option>
                      <option value={30}>30 codes</option>
                      <option value={50}>50 codes</option>
                      <option value={-1}>Illimité</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Types de tickets */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Types de tickets</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_simple" checked={formData.type_simple} onChange={handleInputChange} />
                    Simple
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_vip" checked={formData.type_vip} onChange={handleInputChange} />
                    VIP
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_vvip" checked={formData.type_vvip} onChange={handleInputChange} />
                    VVIP
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_stand" checked={formData.type_stand} onChange={handleInputChange} />
                    Stand
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_salon" checked={formData.type_salon} onChange={handleInputChange} />
                    Salon
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="type_personnalise" checked={formData.type_personnalise} onChange={handleInputChange} />
                    Personnalisé
                  </label>
                </div>
              </div>

              {/* Fonctionnalités spéciales */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Fonctionnalités spéciales</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="peut_creer_code_promo" checked={formData.peut_creer_code_promo} onChange={handleInputChange} />
                    Codes promo illimités
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="peut_modifier_evenement" checked={formData.peut_modifier_evenement} onChange={handleInputChange} />
                    Modification d'événements
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="statistiques_avancees" checked={formData.statistiques_avancees} onChange={handleInputChange} />
                    Statistiques avancées
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="export_avance" checked={formData.export_avance} onChange={handleInputChange} />
                    Export Excel / PDF
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="gps_bus" checked={formData.gps_bus} onChange={handleInputChange} />
                    GPS / Bus
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="communication_interne" checked={formData.communication_interne} onChange={handleInputChange} />
                    Communication interne
                  </label>
                  <label className="flex items-center gap-2 text-gray-300">
                    <input type="checkbox" name="marketing" checked={formData.marketing} onChange={handleInputChange} />
                    Outils marketing
                  </label>
                </div>
              </div>

              {/* Avantages personnalisés */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-3">Avantages personnalisés</h4>
                <div className="mb-3">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newAdvantage}
                      onChange={(e) => setNewAdvantage(e.target.value)}
                      placeholder="Ex: Accès VIP, Cadeau offert, etc."
                      className="flex-1 bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCustomAdvantage}
                      className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
                    >
                      <PlusCircle className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Ajoutez des avantages spécifiques à ce plan</p>
                </div>
                
                {customAdvantages.length > 0 && (
                  <div className="space-y-2">
                    {customAdvantages.map((adv, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-festival-dark p-2 rounded-lg">
                        <span className="text-sm text-gray-300 flex items-center gap-2">
                          <Gift className="h-4 w-4 text-festival-yellow" />
                          {adv}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCustomAdvantage(idx)}
                          className="text-festival-red hover:text-red-400"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <><Loader className="h-4 w-4 animate-spin" /> Enregistrement...</>
                  ) : (
                    editingPlan ? 'Modifier' : 'Ajouter'
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}