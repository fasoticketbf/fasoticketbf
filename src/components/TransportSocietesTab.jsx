import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, RefreshCw, Loader, AlertCircle, Plus, Edit, Trash2, Eye, 
  Building2, MapPin, Phone, Mail, Globe, Calendar, Star, CheckCircle, 
  XCircle, Crown, X, ChevronDown, ChevronUp,
  Users, Ticket, TrendingUp, Clock, AlertTriangle, Lock
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportSocietesTab() {
  const [loading, setLoading] = useState(true);
  const [societes, setSocietes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPlan, setFilterPlan] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedSociete, setSelectedSociete] = useState(null);
  const [editingSociete, setEditingSociete] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [statsSociete, setStatsSociete] = useState({});
  
  const [formData, setFormData] = useState({
    nom: '',
    responsable: '',
    telephone: '',
    email: '',
    adresse: '',
    site_web: '',
    description: '',
    villes_desservies: [],
    plan: 'basique',
    est_actif: true
  });
  
  const [nouvelleVille, setNouvelleVille] = useState('');
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchSocietes();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchSocietes = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('vue_societes_stats')
        .select('*')
        .order('nom', { ascending: true });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setSocietes(data || []);
      }
    } catch (error) {
      console.error('Erreur chargement sociétés:', error);
      toast.error('Erreur lors du chargement des sociétés');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleAddVille = () => {
    if (!nouvelleVille.trim()) {
      toast.error('Veuillez entrer un nom de ville');
      return;
    }
    
    if (formData.villes_desservies.includes(nouvelleVille.trim())) {
      toast.error('Cette ville est déjà dans la liste');
      return;
    }
    
    setFormData({
      ...formData,
      villes_desservies: [...formData.villes_desservies, nouvelleVille.trim()]
    });
    setNouvelleVille('');
  };

  const handleRemoveVille = (ville) => {
    setFormData({
      ...formData,
      villes_desservies: formData.villes_desservies.filter(v => v !== ville)
    });
  };

  const handleOpenAddModal = () => {
    setEditingSociete(null);
    setFormData({
      nom: '',
      responsable: '',
      telephone: '',
      email: '',
      adresse: '',
      site_web: '',
      description: '',
      villes_desservies: [],
      plan: 'basique',
      est_actif: true
    });
    setNouvelleVille('');
    setShowAddModal(true);
  };

  const handleOpenEditModal = (societe) => {
    setEditingSociete(societe);
    setFormData({
      nom: societe.nom || '',
      responsable: societe.responsable || '',
      telephone: societe.telephone || '',
      email: societe.email || '',
      adresse: societe.adresse || '',
      site_web: societe.site_web || '',
      description: societe.description || '',
      villes_desservies: societe.villes_desservies || [],
      plan: societe.plan || 'basique',
      est_actif: societe.est_actif
    });
    setNouvelleVille('');
    setShowAddModal(true);
  };

  const handleSaveSociete = async () => {
    if (!formData.nom.trim()) {
      toast.error('Le nom de la société est requis');
      return;
    }
    
    if (!formData.email.trim()) {
      toast.error('L\'email est requis');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      toast.error('Format d\'email invalide');
      return;
    }
    
    setSaving(true);
    
    try {
      // Générer le slug à partir du nom
      const slug = formData.nom.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      
      const societeData = {
        nom: formData.nom.trim(),
        slug: slug,
        responsable: formData.responsable?.trim() || null,
        telephone: formData.telephone?.trim() || null,
        email: formData.email.trim(),
        adresse: formData.adresse?.trim() || null,
        site_web: formData.site_web?.trim() || null,
        description: formData.description?.trim() || null,
        villes_desservies: formData.villes_desservies,
        plan: formData.plan,
        est_actif: formData.est_actif
      };
      
      let result;
      if (editingSociete) {
        result = await supabase
          .from('transport_societes')
          .update(societeData)
          .eq('id', editingSociete.id);
      } else {
        // Définir une date d'expiration par défaut (30 jours)
        const dateExpiration = new Date();
        dateExpiration.setDate(dateExpiration.getDate() + 30);
        
        societeData.date_expiration = dateExpiration.toISOString();
        
        result = await supabase
          .from('transport_societes')
          .insert(societeData);
      }
      
      if (result.error) {
        if (result.error.code === '23505') {
          toast.error('Une société avec ce nom existe déjà');
        } else {
          throw result.error;
        }
        return;
      }
      
      toast.success(editingSociete ? 'Société modifiée avec succès' : 'Société ajoutée avec succès');
      setShowAddModal(false);
      fetchSocietes();
      
    } catch (error) {
      console.error('Erreur sauvegarde société:', error);
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSociete = async (societe) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer la société "${societe.nom}" ?\n\nCette action est irréversible et supprimera tous les trajets, horaires, staff, guichets et ventes associés.`)) {
      return;
    }
    
    setDeleting(societe.id);
    
    try {
      const { error } = await supabase
        .from('transport_societes')
        .delete()
        .eq('id', societe.id);
      
      if (error) throw error;
      
      toast.success('Société supprimée avec succès');
      fetchSocietes();
    } catch (error) {
      console.error('Erreur suppression société:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleting(null);
    }
  };

  const handleViewDetails = async (societe) => {
    setSelectedSociete(societe);
    
    try {
      const { data, error } = await supabase
        .rpc('get_stats_societe_transport', { p_societe_id: societe.id });
      
      if (!error) {
        setStatsSociete(prev => ({ ...prev, [societe.id]: data }));
      }
    } catch (error) {
      console.error('Erreur chargement stats:', error);
    }
    
    setShowDetailsModal(true);
  };

  const handleToggleStatus = async (societe) => {
    try {
      const { error } = await supabase
        .from('transport_societes')
        .update({ est_actif: !societe.est_actif })
        .eq('id', societe.id);
      
      if (error) throw error;
      
      toast.success(`Société ${!societe.est_actif ? 'activée' : 'désactivée'}`);
      fetchSocietes();
    } catch (error) {
      console.error('Erreur changement statut:', error);
      toast.error('Erreur lors du changement de statut');
    }
  };

  const filteredSocietes = societes.filter(societe => {
    const matchesSearch = societe.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         societe.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         societe.responsable?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPlan = filterPlan === 'all' || societe.plan === filterPlan;
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'actif' && societe.est_actif) ||
                         (filterStatus === 'inactif' && !societe.est_actif);
    return matchesSearch && matchesPlan && matchesStatus;
  });

  const stats = {
    total: societes.length,
    actives: societes.filter(s => s.est_actif).length,
    basique: societes.filter(s => s.plan === 'basique').length,
    premium: societes.filter(s => s.plan === 'premium').length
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
              L'interface de gestion des sociétés de transport est prête. 
              Les fonctionnalités complètes seront disponibles prochainement.
            </p>
          </div>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Building2 className="h-6 w-6 text-festival-yellow mb-2" />
          <p className="text-2xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total sociétés</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <CheckCircle className="h-6 w-6 text-green-500 mb-2" />
          <p className="text-2xl font-bold text-white">{stats.actives}</p>
          <p className="text-xs text-gray-400">Actives</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Ticket className="h-6 w-6 text-blue-400 mb-2" />
          <p className="text-2xl font-bold text-white">{stats.basique}</p>
          <p className="text-xs text-gray-400">Plan Basique</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Crown className="h-6 w-6 text-purple-400 mb-2" />
          <p className="text-2xl font-bold text-white">{stats.premium}</p>
          <p className="text-xs text-gray-400">Plan Premium</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Rechercher par nom, email, responsable..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-festival-dark text-white pl-10 pr-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterPlan}
            onChange={(e) => setFilterPlan(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les plans</option>
            <option value="basique">Basique</option>
            <option value="premium">Premium</option>
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les statuts</option>
            <option value="actif">Actives</option>
            <option value="inactif">Inactives</option>
          </select>
          <button
            onClick={fetchSocietes}
            className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
            title="Rafraîchir"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={handleOpenAddModal}
            className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Ajouter une société
          </button>
        </div>
      </div>

      {/* Liste des sociétés */}
      {filteredSocietes.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <Building2 className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">
            {societes.length === 0 
              ? 'Aucune société de transport' 
              : 'Aucune société ne correspond à votre recherche'}
          </p>
          {societes.length === 0 && (
            <button
              onClick={handleOpenAddModal}
              className="mt-3 text-festival-yellow text-sm hover:underline"
            >
              Ajouter une société
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSocietes.map((societe) => (
            <div
              key={societe.id}
              className="bg-festival-dark rounded-xl border border-festival-gray overflow-hidden"
            >
              <div className="p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-festival-yellow/10 flex items-center justify-center">
                      <Building2 className="h-8 w-8 text-festival-yellow" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-bold text-white">{societe.nom}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          societe.plan === 'premium' 
                            ? 'bg-purple-500/20 text-purple-400' 
                            : 'bg-blue-500/20 text-blue-400'
                        }`}>
                          {societe.plan === 'premium' ? 'Premium' : 'Basique'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          societe.est_actif 
                            ? 'bg-green-500/20 text-green-500' 
                            : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {societe.est_actif ? 'Actif' : 'Inactif'}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {societe.email}
                        </span>
                        {societe.telephone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {societe.telephone}
                          </span>
                        )}
                      </div>
                      {societe.note_moyenne > 0 && (
                        <div className="flex items-center gap-1 mt-1">
                          <Star className="h-3 w-3 text-festival-yellow fill-festival-yellow" />
                          <span className="text-festival-yellow text-sm">{societe.note_moyenne}</span>
                          <span className="text-gray-500 text-xs">({societe.total_avis} avis)</span>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleViewDetails(societe)}
                      className="p-2 bg-festival-gray/50 text-gray-400 rounded-lg hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                      title="Voir détails"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleOpenEditModal(societe)}
                      className="p-2 bg-festival-gray/50 text-gray-400 rounded-lg hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                      title="Modifier"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleToggleStatus(societe)}
                      className={`p-2 rounded-lg transition ${
                        societe.est_actif
                          ? 'bg-festival-red/20 text-festival-red hover:bg-festival-red/30'
                          : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
                      }`}
                      title={societe.est_actif ? 'Désactiver' : 'Activer'}
                    >
                      {societe.est_actif ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                    </button>
                    <button
                      onClick={() => handleDeleteSociete(societe)}
                      disabled={deleting === societe.id}
                      className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                      title="Supprimer"
                    >
                      {deleting === societe.id ? (
                        <Loader className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                
                {/* Stats rapides */}
                <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-festival-gray">
                  <div className="text-center">
                    <p className="text-lg font-bold text-white">{societe.nb_trajets || 0}</p>
                    <p className="text-xs text-gray-400">Trajets</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-white">{societe.nb_staff || 0}</p>
                    <p className="text-xs text-gray-400">Staff</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-white">{societe.nb_guichets || 0}</p>
                    <p className="text-xs text-gray-400">Guichets</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-festival-yellow">{societe.chiffre_affaires?.toLocaleString() || 0} FCFA</p>
                    <p className="text-xs text-gray-400">CA</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Ajout/Modification */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {editingSociete ? 'Modifier la société' : 'Ajouter une société'}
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
              {/* Informations générales */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 mb-1">Nom *</label>
                  <input
                    type="text"
                    value={formData.nom}
                    onChange={(e) => setFormData({...formData, nom: e.target.value})}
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
                    className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-gray-300 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={formData.telephone}
                    onChange={(e) => setFormData({...formData, telephone: e.target.value})}
                    className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Adresse</label>
                <input
                  type="text"
                  value={formData.adresse}
                  onChange={(e) => setFormData({...formData, adresse: e.target.value})}
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Site web</label>
                <input
                  type="url"
                  value={formData.site_web}
                  onChange={(e) => setFormData({...formData, site_web: e.target.value})}
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="https://"
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows="3"
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none resize-none"
                />
              </div>

              {/* Villes desservies */}
              <div>
                <label className="block text-gray-300 mb-1">Villes desservies</label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={nouvelleVille}
                    onChange={(e) => setNouvelleVille(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddVille()}
                    placeholder="Nom de la ville"
                    className="flex-1 bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddVille}
                    className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {formData.villes_desservies.map((ville, idx) => (
                    <span
                      key={idx}
                      className="bg-festival-yellow/20 text-festival-yellow px-3 py-1 rounded-full text-sm flex items-center gap-1"
                    >
                      <MapPin className="h-3 w-3" />
                      {ville}
                      <button
                        type="button"
                        onClick={() => handleRemoveVille(ville)}
                        className="hover:text-festival-red"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Plan et Statut */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 mb-1">Plan</label>
                  <select
                    value={formData.plan}
                    onChange={(e) => setFormData({...formData, plan: e.target.value})}
                    className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  >
                    <option value="basique">Basique - 100 000 FCFA/mois</option>
                    <option value="premium">Premium - 175 000 FCFA/mois</option>
                  </select>
                </div>
                <div className="flex items-center">
                  <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.est_actif}
                      onChange={(e) => setFormData({...formData, est_actif: e.target.checked})}
                      className="w-4 h-4"
                    />
                    Société active
                  </label>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveSociete}
                disabled={saving}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <><Loader className="h-4 w-4 animate-spin" /> Enregistrement...</>
                ) : (
                  <>{editingSociete ? 'Modifier' : 'Ajouter'}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Détails */}
      {showDetailsModal && selectedSociete && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {selectedSociete.nom}
              </h3>
              <button 
                onClick={() => setShowDetailsModal(false)} 
                className="text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="space-y-4">
              {/* Informations */}
              <div className="bg-festival-black rounded-lg p-4 space-y-2">
                <p className="text-gray-400 text-sm flex items-center gap-2">
                  <Mail className="h-4 w-4" /> {selectedSociete.email}
                </p>
                {selectedSociete.telephone && (
                  <p className="text-gray-400 text-sm flex items-center gap-2">
                    <Phone className="h-4 w-4" /> {selectedSociete.telephone}
                  </p>
                )}
                {selectedSociete.adresse && (
                  <p className="text-gray-400 text-sm flex items-center gap-2">
                    <MapPin className="h-4 w-4" /> {selectedSociete.adresse}
                  </p>
                )}
                {selectedSociete.site_web && (
                  <p className="text-gray-400 text-sm flex items-center gap-2">
                    <Globe className="h-4 w-4" /> 
                    <a href={selectedSociete.site_web} target="_blank" rel="noopener noreferrer" className="text-festival-yellow hover:underline">
                      {selectedSociete.site_web}
                    </a>
                  </p>
                )}
              </div>

              {/* Statistiques */}
              {statsSociete[selectedSociete.id] && (
                <div className="bg-festival-black rounded-lg p-4">
                  <h4 className="text-festival-yellow font-bold mb-3">Statistiques</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-white">{statsSociete[selectedSociete.id].total_ventes || 0}</p>
                      <p className="text-xs text-gray-400">Ventes</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-festival-yellow">
                        {(statsSociete[selectedSociete.id].chiffre_affaires || 0).toLocaleString()} FCFA
                      </p>
                      <p className="text-xs text-gray-400">Chiffre d'affaires</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-white">{statsSociete[selectedSociete.id].taux_remplissage || 0}%</p>
                      <p className="text-xs text-gray-400">Taux remplissage</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Limites du plan */}
              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold mb-2">Limites du plan</h4>
                <div className="space-y-1 text-sm">
                  <p className="text-gray-300">
                    Staff : {selectedSociete.nb_staff || 0} / {selectedSociete.plan === 'premium' ? '50' : '35'}
                  </p>
                  <p className="text-gray-300">
                    Guichets : {selectedSociete.nb_guichets || 0} / {selectedSociete.plan === 'premium' ? '30' : '15'}
                  </p>
                  <p className="text-gray-300">
                    Trajets : {selectedSociete.nb_trajets || 0} (illimité)
                  </p>
                </div>
              </div>

              {/* Date d'expiration */}
              {selectedSociete.date_expiration && (
                <div className="bg-festival-black rounded-lg p-4">
                  <p className="text-gray-400 text-sm flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Expire le : {new Date(selectedSociete.date_expiration).toLocaleDateString('fr-FR')}
                  </p>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}