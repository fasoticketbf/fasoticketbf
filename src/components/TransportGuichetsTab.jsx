import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, RefreshCw, Loader, AlertCircle, Plus, Edit, Trash2, 
  Eye, MapPin, Phone, User, Calendar, Shield, Key, X, Check,
  Building2, Ticket, Lock, Crown
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportGuichetsTab() {
  const [loading, setLoading] = useState(true);
  const [guichets, setGuichets] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSociete, setFilterSociete] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [editingGuichet, setEditingGuichet] = useState(null);
  const [selectedGuichet, setSelectedGuichet] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [limits, setLimits] = useState({});
  
  const [formData, setFormData] = useState({
    societe_id: '',
    nom: '',
    ville_gare: '',
    telephone: '',
    responsable: '',
    pin: '',
    confirmPin: ''
  });
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchSocietes();
    fetchGuichets();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchSocietes = async () => {
    try {
      const { data, error } = await supabase
        .from('transport_societes')
        .select('id, nom')
        .eq('est_actif', true)
        .order('nom', { ascending: true });
      
      if (error) throw error;
      if (mountedRef.current) setSocietes(data || []);
    } catch (error) {
      console.error('Erreur chargement sociétés:', error);
    }
  };

  const fetchGuichets = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('transport_guichets')
        .select(`
          *,
          societe:transport_societes(nom, plan)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setGuichets(data || []);
      }
      
      // Calculer les limites par société
      const limitsMap = {};
      for (const g of data || []) {
        if (g.societe_id && !limitsMap[g.societe_id]) {
          const { data: limitData } = await supabase
            .rpc('verifier_limites_plan_societe', { p_societe_id: g.societe_id });
          if (limitData) {
            limitsMap[g.societe_id] = limitData;
          }
        }
      }
      setLimits(limitsMap);
      
    } catch (error) {
      console.error('Erreur chargement guichets:', error);
      toast.error('Erreur lors du chargement des guichets');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingGuichet(null);
    setFormData({
      societe_id: societes[0]?.id || '',
      nom: '',
      ville_gare: '',
      telephone: '',
      responsable: '',
      pin: '',
      confirmPin: ''
    });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (guichet) => {
    setEditingGuichet(guichet);
    setFormData({
      societe_id: guichet.societe_id,
      nom: guichet.nom,
      ville_gare: guichet.ville_gare,
      telephone: guichet.telephone || '',
      responsable: guichet.responsable || '',
      pin: '',
      confirmPin: ''
    });
    setShowAddModal(true);
  };

  const handleSaveGuichet = async () => {
    if (!formData.societe_id) {
      toast.error('Veuillez sélectionner une société');
      return;
    }
    
    if (!formData.nom.trim()) {
      toast.error('Le nom du guichet est requis');
      return;
    }
    
    if (!formData.ville_gare.trim()) {
      toast.error('La ville est requise');
      return;
    }
    
    if (!formData.telephone.trim()) {
      toast.error('Le téléphone est requis');
      return;
    }
    
    if (!editingGuichet && !formData.pin) {
      toast.error('Le code PIN est requis');
      return;
    }
    
    if (!editingGuichet && formData.pin !== formData.confirmPin) {
      toast.error('Les codes PIN ne correspondent pas');
      return;
    }
    
    if (!editingGuichet && formData.pin.length !== 4) {
      toast.error('Le code PIN doit contenir 4 chiffres');
      return;
    }
    
    // Vérifier les limites
    const societeLimits = limits[formData.societe_id];
    if (societeLimits && !editingGuichet) {
      if (!societeLimits.guichets_peut_ajouter) {
        toast.error(`Limite de guichets atteinte (${societeLimits.guichets_actuel}/${societeLimits.guichets_limite})`);
        return;
      }
    }
    
    setSaving(true);
    
    try {
      const guichetData = {
        societe_id: formData.societe_id,
        nom: formData.nom.trim(),
        ville_gare: formData.ville_gare.trim(),
        telephone: formData.telephone.trim(),
        responsable: formData.responsable?.trim() || null
      };
      
      if (!editingGuichet) {
        guichetData.code_pin = formData.pin;
      }
      
      let result;
      if (editingGuichet) {
        result = await supabase
          .from('transport_guichets')
          .update(guichetData)
          .eq('id', editingGuichet.id);
      } else {
        result = await supabase
          .from('transport_guichets')
          .insert(guichetData);
      }
      
      if (result.error) {
        if (result.error.code === '23505') {
          toast.error('Ce téléphone est déjà utilisé');
        } else {
          throw result.error;
        }
        return;
      }
      
      toast.success(editingGuichet ? 'Guichet modifié avec succès' : 'Guichet ajouté avec succès');
      setShowAddModal(false);
      fetchGuichets();
      
    } catch (error) {
      console.error('Erreur sauvegarde guichet:', error);
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteGuichet = async (guichet) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer le guichet "${guichet.nom}" ?`)) {
      return;
    }
    
    setDeleting(guichet.id);
    
    try {
      const { error } = await supabase
        .from('transport_guichets')
        .delete()
        .eq('id', guichet.id);
      
      if (error) throw error;
      
      toast.success('Guichet supprimé avec succès');
      fetchGuichets();
    } catch (error) {
      console.error('Erreur suppression guichet:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleting(null);
    }
  };

  const handleToggleStatus = async (guichet) => {
    try {
      const { error } = await supabase
        .from('transport_guichets')
        .update({ est_actif: !guichet.est_actif })
        .eq('id', guichet.id);
      
      if (error) throw error;
      
      toast.success(`Guichet ${!guichet.est_actif ? 'activé' : 'désactivé'}`);
      fetchGuichets();
    } catch (error) {
      console.error('Erreur changement statut:', error);
      toast.error('Erreur lors du changement de statut');
    }
  };

  const handleOpenPinModal = (guichet) => {
    setSelectedGuichet(guichet);
    setNewPin('');
    setShowPinModal(true);
  };

  const handleResetPin = async () => {
    if (!newPin || newPin.length !== 4) {
      toast.error('Le code PIN doit contenir 4 chiffres');
      return;
    }
    
    setResetting(true);
    
    try {
      const { error } = await supabase
        .from('transport_guichets')
        .update({ code_pin: newPin })
        .eq('id', selectedGuichet.id);
      
      if (error) throw error;
      
      toast.success('Code PIN réinitialisé avec succès');
      setShowPinModal(false);
      setSelectedGuichet(null);
      setNewPin('');
    } catch (error) {
      console.error('Erreur reset PIN:', error);
      toast.error('Erreur lors de la réinitialisation');
    } finally {
      setResetting(false);
    }
  };

  const filteredGuichets = guichets.filter(g => {
    const matchesSearch = g.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         g.ville_gare?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         g.telephone?.includes(searchTerm) ||
                         g.responsable?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSociete = filterSociete === 'all' || g.societe_id === filterSociete;
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'actif' && g.est_actif) ||
                         (filterStatus === 'inactif' && !g.est_actif);
    return matchesSearch && matchesSociete && matchesStatus;
  });

  const stats = {
    total: guichets.length,
    actifs: guichets.filter(g => g.est_actif).length,
    parSociete: societes.map(s => ({
      nom: s.nom,
      count: guichets.filter(g => g.societe_id === s.id).length,
      limite: limits[s.id]?.guichets_limite || (s.plan === 'premium' ? 30 : 15)
    }))
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Message d'information */}
      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">🚧 Module en cours de développement</p>
            <p className="text-xs">
              L'interface de gestion des guichets est prête. 
              Les fonctionnalités complètes seront disponibles prochainement.
            </p>
          </div>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Ticket className="h-6 w-6 text-festival-yellow mb-2" />
          <p className="text-2xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total guichets</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Check className="h-6 w-6 text-green-500 mb-2" />
          <p className="text-2xl font-bold text-white">{stats.actifs}</p>
          <p className="text-xs text-gray-400">Actifs</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Building2 className="h-6 w-6 text-blue-400 mb-2" />
          <p className="text-2xl font-bold text-white">{societes.length}</p>
          <p className="text-xs text-gray-400">Sociétés</p>
        </div>
      </div>

      {/* Limites par société */}
      {stats.parSociete.length > 0 && (
        <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray">
          <h4 className="text-white font-bold mb-3">Utilisation par société</h4>
          <div className="space-y-2">
            {stats.parSociete.map((s, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="text-gray-300 text-sm">{s.nom}</span>
                <div className="flex items-center gap-3">
                  <span className="text-white text-sm">{s.count}/{s.limite}</span>
                  <div className="w-32 bg-festival-gray rounded-full h-2">
                    <div 
                      className={`h-2 rounded-full ${s.count >= s.limite ? 'bg-festival-red' : 'bg-festival-yellow'}`}
                      style={{ width: `${Math.min(100, (s.count / s.limite) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Rechercher par nom, ville, téléphone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-festival-dark text-white pl-10 pr-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterSociete}
            onChange={(e) => setFilterSociete(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Toutes les sociétés</option>
            {societes.map(s => (
              <option key={s.id} value={s.id}>{s.nom}</option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les statuts</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </select>
          <button
            onClick={fetchGuichets}
            className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
            title="Rafraîchir"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={handleOpenAddModal}
            disabled={societes.length === 0}
            className={`px-4 py-2 rounded-lg font-bold transition flex items-center gap-2 ${
              societes.length === 0
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
            }`}
          >
            <Plus className="h-4 w-4" />
            Ajouter un guichet
          </button>
        </div>
      </div>

      {/* Liste des guichets */}
      {filteredGuichets.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <Ticket className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">
            {guichets.length === 0 
              ? 'Aucun guichet' 
              : 'Aucun guichet ne correspond à votre recherche'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGuichets.map((g) => (
            <div
              key={g.id}
              className="bg-festival-dark rounded-xl p-5 border border-festival-gray hover:border-festival-yellow/50 transition"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-festival-yellow/20 flex items-center justify-center">
                    <Ticket className="h-6 w-6 text-festival-yellow" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{g.nom}</h3>
                    <p className="text-xs text-gray-400">{g.societe?.nom || '-'}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  g.est_actif 
                    ? 'bg-green-500/20 text-green-500' 
                    : 'bg-gray-500/20 text-gray-400'
                }`}>
                  {g.est_actif ? 'Actif' : 'Inactif'}
                </span>
              </div>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <MapPin className="h-4 w-4" />
                  <span>{g.ville_gare}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <Phone className="h-4 w-4" />
                  <span>{g.telephone}</span>
                </div>
                {g.responsable && (
                  <div className="flex items-center gap-2 text-gray-400 text-sm">
                    <User className="h-4 w-4" />
                    <span>{g.responsable}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <Ticket className="h-4 w-4 text-festival-yellow" />
                  <span>{g.total_ventes || 0} ventes</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <Calendar className="h-4 w-4" />
                  <span>Créé le {new Date(g.created_at).toLocaleDateString('fr-FR')}</span>
                </div>
              </div>
              
              <div className="flex gap-2 pt-3 border-t border-festival-gray">
                <button
                  onClick={() => handleOpenEditModal(g)}
                  className="flex-1 py-2 rounded-lg font-bold text-sm bg-festival-gray/50 text-gray-400 hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                >
                  <Edit className="h-4 w-4 inline mr-1" />
                  Modifier
                </button>
                <button
                  onClick={() => handleOpenPinModal(g)}
                  className="flex-1 py-2 rounded-lg font-bold text-sm bg-blue-500/20 text-blue-500 hover:bg-blue-500/30 transition"
                >
                  <Key className="h-4 w-4 inline mr-1" />
                  Reset PIN
                </button>
                <button
                  onClick={() => handleToggleStatus(g)}
                  className={`p-2 rounded-lg transition ${
                    g.est_actif
                      ? 'bg-festival-red/20 text-festival-red hover:bg-festival-red/30'
                      : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
                  }`}
                  title={g.est_actif ? 'Désactiver' : 'Activer'}
                >
                  {g.est_actif ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => handleDeleteGuichet(g)}
                  disabled={deleting === g.id}
                  className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                  title="Supprimer"
                >
                  {deleting === g.id ? (
                    <Loader className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Ajout/Modification */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-md border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {editingGuichet ? 'Modifier le guichet' : 'Ajouter un guichet'}
              </h3>
              <button 
                onClick={() => setShowAddModal(false)} 
                className="text-gray-400 hover:text-white"
                disabled={saving}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-gray-300 mb-1">Société *</label>
                <select
                  value={formData.societe_id}
                  onChange={(e) => setFormData({...formData, societe_id: e.target.value})}
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
                >
                  <option value="">Sélectionner une société</option>
                  {societes.map(s => (
                    <option key={s.id} value={s.id}>{s.nom}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Nom du guichet *</label>
                <input
                  type="text"
                  value={formData.nom}
                  onChange={(e) => setFormData({...formData, nom: e.target.value})}
                  placeholder="Ex: Guichet Gare Centrale"
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Ville *</label>
                <input
                  type="text"
                  value={formData.ville_gare}
                  onChange={(e) => setFormData({...formData, ville_gare: e.target.value})}
                  placeholder="Ex: Ouagadougou"
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Téléphone *</label>
                <input
                  type="tel"
                  value={formData.telephone}
                  onChange={(e) => setFormData({...formData, telephone: e.target.value})}
                  placeholder="Ex: 70 12 34 56"
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Responsable</label>
                <input
                  type="text"
                  value={formData.responsable}
                  onChange={(e) => setFormData({...formData, responsable: e.target.value})}
                  placeholder="Nom du responsable"
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                />
              </div>

              {!editingGuichet && (
                <>
                  <div>
                    <label className="block text-gray-300 mb-1">Code PIN (4 chiffres) *</label>
                    <input
                      type="password"
                      value={formData.pin}
                      onChange={(e) => setFormData({...formData, pin: e.target.value})}
                      maxLength={4}
                      className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-gray-300 mb-1">Confirmer le PIN *</label>
                    <input
                      type="password"
                      value={formData.confirmPin}
                      onChange={(e) => setFormData({...formData, confirmPin: e.target.value})}
                      maxLength={4}
                      className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      required
                    />
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveGuichet}
                disabled={saving}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <><Loader className="h-4 w-4 animate-spin" /> Enregistrement...</>
                ) : (
                  <>{editingGuichet ? 'Modifier' : 'Ajouter'}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reset PIN */}
      {showPinModal && selectedGuichet && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-md border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                Réinitialiser le code PIN
              </h3>
              <button 
                onClick={() => setShowPinModal(false)} 
                className="text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-4">
              <p className="text-gray-400 mb-2">
                Guichet : <span className="text-white">{selectedGuichet.nom}</span>
              </p>
              <p className="text-gray-400 mb-4">
                Téléphone : <span className="text-white">{selectedGuichet.telephone}</span>
              </p>
            </div>
            
            <div>
              <label className="block text-gray-300 mb-1">Nouveau code PIN (4 chiffres)</label>
              <input
                type="password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                maxLength={4}
                className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
              />
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowPinModal(false)}
                className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
              >
                Annuler
              </button>
              <button
                onClick={handleResetPin}
                disabled={resetting}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {resetting ? (
                  <><Loader className="h-4 w-4 animate-spin" /> Réinitialisation...</>
                ) : (
                  'Confirmer'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}