import React, { useState, useEffect, useRef } from 'react';
import { X, Loader, AlertCircle, Percent, Tag, Star, Calendar, Clock, CheckCircle, Plus, Trash2, Lock, Crown, Shield } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function PromotionManager({ isOpen, onClose, event, organisateurId, onPromotionCreated }) {
  const { plan, upgradeToPremium, isFeatureAvailable } = useAuth();
  const [loading, setLoading] = useState(false);
  const [existingPromotions, setExistingPromotions] = useState([]);
  const [loadingPromos, setLoadingPromos] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [formData, setFormData] = useState({
    type: 'percentage',
    valeur: '',
    quantite_max: '',
    code_promo: '',
    date_debut: '',
    date_fin: '',
    description: '',
    ticket_type_id: ''
  });
  const [ticketTypes, setTicketTypes] = useState([]);
  const [deletingId, setDeletingId] = useState(null);
  
  const modalRef = useRef(null);
  const mountedRef = useRef(true);
  const createInProgress = useRef(false);

  // Vérifier si l'utilisateur a accès aux promotions
  const peutCreerPromo = isFeatureAvailable('creer_code_promo');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen && event) {
      const now = new Date();
      const nextWeek = new Date();
      nextWeek.setDate(now.getDate() + 7);
      
      setFormData({
        type: 'percentage',
        valeur: '',
        quantite_max: '',
        code_promo: '',
        date_debut: now.toISOString().slice(0, 16),
        date_fin: nextWeek.toISOString().slice(0, 16),
        description: '',
        ticket_type_id: ''
      });
      setValidationErrors({});
      
      if (peutCreerPromo) {
        fetchTicketTypes();
        fetchExistingPromotions();
      }
    }
  }, [isOpen, event, peutCreerPromo]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target) && isOpen && !loading && !createInProgress.current) {
        handleClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, loading]);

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

  const fetchTicketTypes = async () => {
    if (!event?.id) return;
    
    try {
      const { data, error } = await supabase
        .from('ticket_types')
        .select('id, nom, prix')
        .eq('evenement_id', event.id)
        .order('prix', { ascending: true });

      if (error) throw error;
      setTicketTypes(data || []);
    } catch (error) {
      console.error('Erreur chargement types de tickets:', error);
    }
  };

  const fetchExistingPromotions = async () => {
    if (!event?.id) return;
    
    try {
      setLoadingPromos(true);
      const { data, error } = await supabase
        .from('promotions')
        .select(`
          *,
          ticket_types:ticket_type_id (nom)
        `)
        .eq('evenement_id', event.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setExistingPromotions(data || []);
    } catch (error) {
      console.error('Erreur chargement promotions existantes:', error);
    } finally {
      setLoadingPromos(false);
    }
  };

  const handleClose = () => {
    if (!loading && !createInProgress.current) {
      onClose();
    }
  };

  const handleUpgradeClick = () => {
    setShowUpgradeModal(false);
    upgradeToPremium();
  };

  const validateForm = () => {
    const errors = {};
    
    if (!formData.code_promo.trim()) {
      errors.code_promo = 'Le code promo est obligatoire';
    } else if (formData.code_promo.trim().length < 3) {
      errors.code_promo = 'Le code promo doit contenir au moins 3 caractères';
    }
    
    if (!formData.valeur) {
      errors.valeur = 'Veuillez entrer une valeur';
    } else {
      const valeurNum = parseFloat(formData.valeur);
      if (isNaN(valeurNum)) {
        errors.valeur = 'Valeur invalide';
      } else if (formData.type === 'percentage' && (valeurNum < 0 || valeurNum > 100)) {
        errors.valeur = 'Le pourcentage doit être entre 0 et 100';
      } else if (formData.type === 'fixed' && valeurNum < 0) {
        errors.valeur = 'Le montant doit être positif';
      }
    }
    
    if (formData.quantite_max && parseInt(formData.quantite_max) < 1) {
      errors.quantite_max = 'La quantité maximale doit être au moins 1';
    }
    
    if (!formData.date_debut || !formData.date_fin) {
      errors.date_fin = 'Veuillez définir une période de validité';
    } else {
      const dateDebut = new Date(formData.date_debut);
      const dateFin = new Date(formData.date_fin);
      
      if (dateFin <= dateDebut) {
        errors.date_fin = 'La date de fin doit être postérieure à la date de début';
      }
      
      if (dateDebut < new Date()) {
        errors.date_debut = 'La date de début ne peut pas être dans le passé';
      }
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!peutCreerPromo) {
      setShowUpgradeModal(true);
      return;
    }

    if (!validateForm()) {
      const firstError = Object.values(validationErrors)[0];
      toast.error(firstError);
      return;
    }

    const valeurNum = parseFloat(formData.valeur);

    if (createInProgress.current) {
      toast.info('Création en cours, veuillez patienter...');
      return;
    }

    createInProgress.current = true;
    setLoading(true);

    try {
      const { data, error } = await supabase
        .rpc('create_promotion', {
          p_evenement_id: event.id,
          p_organisateur_id: organisateurId,
          p_type: formData.type,
          p_valeur: valeurNum,
          p_date_debut: formData.date_debut,
          p_date_fin: formData.date_fin,
          p_quantite_max: formData.quantite_max ? parseInt(formData.quantite_max) : null,
          p_code_promo: formData.code_promo.trim().toUpperCase(),
          p_description: formData.description?.trim() || null,
          p_ticket_type_id: formData.ticket_type_id || null
        });

      if (error) throw error;

      if (data && data.success) {
        toast.success('Promotion créée avec succès !');
        if (onPromotionCreated) onPromotionCreated();
        await fetchExistingPromotions();
        
        const now = new Date();
        const nextWeek = new Date();
        nextWeek.setDate(now.getDate() + 7);
        
        setFormData({
          type: 'percentage',
          valeur: '',
          quantite_max: '',
          code_promo: '',
          date_debut: now.toISOString().slice(0, 16),
          date_fin: nextWeek.toISOString().slice(0, 16),
          description: '',
          ticket_type_id: ''
        });
        setValidationErrors({});
      } else {
        throw new Error(data?.error || 'Erreur lors de la création');
      }
    } catch (error) {
      console.error('Erreur création promotion:', error);
      toast.error(error.message || 'Erreur lors de la création de la promotion');
    } finally {
      setLoading(false);
      setTimeout(() => {
        createInProgress.current = false;
      }, 1000);
    }
  };

  const handleDeletePromotion = async (promotionId) => {
    if (!peutCreerPromo) {
      setShowUpgradeModal(true);
      return;
    }

    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cette promotion ? Cette action est irréversible.')) {
      return;
    }

    setDeletingId(promotionId);

    try {
      const { error } = await supabase
        .from('promotions')
        .delete()
        .eq('id', promotionId);

      if (error) throw error;

      toast.success('Promotion supprimée');
      await fetchExistingPromotions();
      if (onPromotionCreated) onPromotionCreated();
    } catch (error) {
      console.error('Erreur suppression promotion:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeletingId(null);
    }
  };

  const getTypeLabel = (type, valeur) => {
    switch (type) {
      case 'percentage':
        return `${valeur}% de réduction`;
      case 'fixed':
        return `${valeur.toLocaleString()} FCFA de réduction`;
      default:
        return '';
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return new Date(date).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      });
    } catch {
      return '';
    }
  };

  if (!isOpen || !event) return null;

  // Si l'utilisateur n'a pas accès aux promotions
  if (!peutCreerPromo) {
    return (
      <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray text-center">
          <Lock className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Fonctionnalité non disponible</h3>
          <p className="text-gray-400 mb-6">
            Les promotions ne sont pas incluses dans votre plan actuel.
          </p>
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
            <p className="text-festival-yellow font-bold">✨ Détails de votre plan</p>
            <p className="text-sm text-gray-300 mt-1">Plan : {plan?.nom || 'Basique'}</p>
            <p className="text-sm text-gray-300">Codes promo : {plan?.peut_creer_code_promo ? 'Inclus' : 'Non inclus'}</p>
          </div>
          <div className="flex gap-3">
            <button onClick={handleUpgradeClick} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition">
              Voir les plans
            </button>
            <button onClick={handleClose} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div 
        ref={modalRef}
        className="bg-festival-dark rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-festival-gray"
      >
        <div className="flex justify-between items-center p-6 border-b border-festival-gray sticky top-0 bg-festival-dark z-10">
          <div className="flex items-center gap-2">
            <Percent className="h-6 w-6 text-festival-yellow" />
            <h2 className="text-xl font-bold text-white">
              Gérer les promotions - {event.nom}
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="text-gray-400 hover:text-white transition disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="p-6 space-y-8">
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3">
            <p className="text-sm text-gray-300 flex items-center gap-2">
              <Shield className="h-4 w-4 text-festival-yellow" />
              Plan: {plan?.nom || 'Basique'} - Codes promo: {plan?.peut_creer_code_promo ? '✅ Inclus' : '❌ Non inclus'}
            </p>
          </div>

          <div>
            <h3 className="text-lg font-bold text-festival-yellow mb-4">Créer une nouvelle promotion</h3>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-gray-300 mb-2">Type de promotion *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, type: 'percentage'})}
                    className={`py-3 rounded-lg border transition flex flex-col items-center gap-1 ${
                      formData.type === 'percentage'
                        ? 'border-festival-yellow bg-festival-yellow/10 text-festival-yellow'
                        : 'border-festival-gray text-gray-400 hover:text-white'
                    }`}
                  >
                    <Percent className="h-5 w-5" />
                    <span className="text-sm">Pourcentage</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, type: 'fixed'})}
                    className={`py-3 rounded-lg border transition flex flex-col items-center gap-1 ${
                      formData.type === 'fixed'
                        ? 'border-festival-yellow bg-festival-yellow/10 text-festival-yellow'
                        : 'border-festival-gray text-gray-400 hover:text-white'
                    }`}
                  >
                    <Tag className="h-5 w-5" />
                    <span className="text-sm">Montant fixe</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-gray-300 mb-2">
                  Code promo <span className="text-festival-red">*</span>
                </label>
                <input
                  type="text"
                  value={formData.code_promo}
                  onChange={(e) => setFormData({...formData, code_promo: e.target.value.toUpperCase()})}
                  placeholder="Ex: PROMO2024"
                  maxLength={20}
                  className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.code_promo ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none uppercase`}
                  required
                />
                {validationErrors.code_promo && (
                  <p className="text-festival-red text-xs mt-1">{validationErrors.code_promo}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Le code que les clients devront saisir pour bénéficier de la réduction
                </p>
              </div>

              <div>
                <label className="block text-gray-300 mb-2">
                  {formData.type === 'percentage' ? 'Pourcentage de réduction *' : 'Montant de la réduction (FCFA) *'}
                </label>
                <input
                  type="number"
                  value={formData.valeur}
                  onChange={(e) => setFormData({...formData, valeur: e.target.value})}
                  step={formData.type === 'percentage' ? '1' : '100'}
                  min="0"
                  max={formData.type === 'percentage' ? '100' : ''}
                  placeholder={formData.type === 'percentage' ? 'Ex: 20' : 'Ex: 1500'}
                  className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.valeur ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                  required
                />
                {validationErrors.valeur && (
                  <p className="text-festival-red text-xs mt-1">{validationErrors.valeur}</p>
                )}
              </div>

              {ticketTypes.length > 0 && (
                <div>
                  <label className="block text-gray-300 mb-2">
                    Applicable à (optionnel)
                  </label>
                  <select
                    value={formData.ticket_type_id}
                    onChange={(e) => setFormData({...formData, ticket_type_id: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  >
                    <option value="">Tous les types de tickets</option>
                    {ticketTypes.map(type => (
                      <option key={type.id} value={type.id}>
                        {type.nom} ({type.prix.toLocaleString()} FCFA)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-gray-300 mb-2">
                  Quantité maximale (optionnel)
                </label>
                <input
                  type="number"
                  value={formData.quantite_max}
                  onChange={(e) => setFormData({...formData, quantite_max: e.target.value})}
                  min="1"
                  placeholder="Illimité"
                  className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.quantite_max ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                />
                {validationErrors.quantite_max && (
                  <p className="text-festival-red text-xs mt-1">{validationErrors.quantite_max}</p>
                )}
                <p className="text-xs text-gray-500 mt-1">
                  Laissez vide pour une promotion sans limite de quantité
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 mb-2">Date de début *</label>
                  <input
                    type="datetime-local"
                    value={formData.date_debut}
                    onChange={(e) => setFormData({...formData, date_debut: e.target.value})}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.date_debut ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                  />
                  {validationErrors.date_debut && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.date_debut}</p>
                  )}
                </div>
                <div>
                  <label className="block text-gray-300 mb-2">Date de fin *</label>
                  <input
                    type="datetime-local"
                    value={formData.date_fin}
                    onChange={(e) => setFormData({...formData, date_fin: e.target.value})}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.date_fin ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                  />
                  {validationErrors.date_fin && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.date_fin}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-gray-300 mb-2">
                  Description (optionnel)
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Ex: Offre spéciale pour les 100 premiers acheteurs"
                  rows="2"
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader className="h-5 w-5 animate-spin" />
                    Création en cours...
                  </>
                ) : (
                  <>
                    <Plus className="h-5 w-5" />
                    Créer la promotion
                  </>
                )}
              </button>
            </form>
          </div>

          <div>
            <h3 className="text-lg font-bold text-festival-yellow mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Promotions existantes
            </h3>
            
            {loadingPromos ? (
              <div className="text-center py-8">
                <Loader className="h-8 w-8 text-festival-yellow animate-spin mx-auto" />
                <p className="text-gray-400 mt-2">Chargement...</p>
              </div>
            ) : existingPromotions.length === 0 ? (
              <div className="text-center py-8 bg-festival-black rounded-lg border border-festival-gray">
                <Percent className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">Aucune promotion pour cet événement</p>
                <p className="text-sm text-gray-500 mt-1">Créez votre première promotion ci-dessus</p>
              </div>
            ) : (
              <div className="space-y-3">
                {existingPromotions.map((promo) => {
                  const isActive = promo.est_actif && new Date(promo.date_fin) > new Date();
                  const utilisations = promo.quantite_utilisee || 0;
                  const restantes = promo.quantite_max ? promo.quantite_max - utilisations : null;
                  
                  return (
                    <div 
                      key={promo.id} 
                      className={`bg-festival-black rounded-lg p-4 border transition ${
                        isActive 
                          ? 'border-green-500/30' 
                          : 'border-gray-500/30 opacity-60'
                      }`}
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2 flex-wrap">
                            {promo.type === 'percentage' ? (
                              <Percent className="h-4 w-4 text-green-500" />
                            ) : (
                              <Tag className="h-4 w-4 text-green-500" />
                            )}
                            <span className="font-bold text-white">
                              {getTypeLabel(promo.type, promo.valeur)}
                            </span>
                            {promo.ticket_types?.nom && (
                              <span className="text-xs text-gray-400">
                                sur {promo.ticket_types.nom}
                              </span>
                            )}
                            {isActive ? (
                              <span className="px-2 py-0.5 bg-green-500/20 text-green-500 rounded-full text-xs font-medium">
                                Active
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 rounded-full text-xs font-medium">
                                Expirée
                              </span>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-xs text-gray-400">Code promo:</span>
                            <code className="text-xs bg-festival-dark px-2 py-1 rounded text-festival-yellow font-mono">
                              {promo.code_promo}
                            </code>
                          </div>
                          
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              Du {formatDate(promo.date_debut)} au {formatDate(promo.date_fin)}
                            </span>
                            {restantes !== null && (
                              <span className={restantes <= 5 ? 'text-yellow-500' : ''}>
                                Plus que {restantes} utilisation{restantes > 1 ? 's' : ''}
                              </span>
                            )}
                            {utilisations > 0 && (
                              <span>
                                {utilisations} utilisation{utilisations > 1 ? 's' : ''} effectuée{utilisations > 1 ? 's' : ''}
                              </span>
                            )}
                          </div>
                          
                          {promo.description && (
                            <p className="text-gray-500 text-xs mt-2">
                              {promo.description}
                            </p>
                          )}
                        </div>
                        
                        <button
                          onClick={() => handleDeletePromotion(promo.id)}
                          disabled={deletingId === promo.id}
                          className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50 self-start"
                          title="Supprimer"
                        >
                          {deletingId === promo.id ? (
                            <Loader className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
              <div className="text-sm text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">Informations importantes :</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Le code promo est obligatoire et doit être saisi par le client</li>
                  <li>Deux types de promotion : pourcentage ou montant fixe</li>
                  <li>Les promotions peuvent être limitées en quantité (premiers arrivés)</li>
                  <li>La promotion s'applique uniquement si la date de début est atteinte</li>
                  <li>Les promotions expirées sont automatiquement désactivées</li>
                  <li>Une promotion ne peut pas commencer dans le passé</li>
                  <li>Les promotions sont disponibles selon votre plan</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}