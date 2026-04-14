import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, RefreshCw, Loader, AlertCircle, Plus, Edit, Trash2, 
  Eye, User, Mail, Phone, Calendar, Shield, Key, X, Check,
  Building2, QrCode, Clock, Lock, Crown
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportStaffTab() {
  const [loading, setLoading] = useState(true);
  const [staff, setStaff] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSociete, setFilterSociete] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [resetting, setResetting] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [limits, setLimits] = useState({});
  
  const [formData, setFormData] = useState({
    societe_id: '',
    nom_complet: '',
    email: '',
    telephone: '',
    password: '',
    confirmPassword: ''
  });
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchSocietes();
    fetchStaff();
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

  const fetchStaff = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('transport_staff')
        .select(`
          *,
          societe:transport_societes(nom, plan)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setStaff(data || []);
      }
      
      // Calculer les limites par société
      const limitsMap = {};
      for (const s of data || []) {
        if (s.societe_id && !limitsMap[s.societe_id]) {
          const { data: limitData } = await supabase
            .rpc('verifier_limites_plan_societe', { p_societe_id: s.societe_id });
          if (limitData) {
            limitsMap[s.societe_id] = limitData;
          }
        }
      }
      setLimits(limitsMap);
      
    } catch (error) {
      console.error('Erreur chargement staff:', error);
      toast.error('Erreur lors du chargement des agents');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleOpenAddModal = () => {
    setEditingStaff(null);
    setFormData({
      societe_id: societes[0]?.id || '',
      nom_complet: '',
      email: '',
      telephone: '',
      password: '',
      confirmPassword: ''
    });
    setShowAddModal(true);
  };

  const handleOpenEditModal = (staff) => {
    setEditingStaff(staff);
    setFormData({
      societe_id: staff.societe_id,
      nom_complet: staff.nom_complet,
      email: staff.email,
      telephone: staff.telephone || '',
      password: '',
      confirmPassword: ''
    });
    setShowAddModal(true);
  };

  const handleSaveStaff = async () => {
    if (!formData.societe_id) {
      toast.error('Veuillez sélectionner une société');
      return;
    }
    
    if (!formData.nom_complet.trim()) {
      toast.error('Le nom complet est requis');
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
    
    if (!editingStaff && !formData.password) {
      toast.error('Le mot de passe est requis');
      return;
    }
    
    if (!editingStaff && formData.password !== formData.confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }
    
    if (!editingStaff && formData.password.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    
    // Vérifier les limites
    const societeLimits = limits[formData.societe_id];
    if (societeLimits && !editingStaff) {
      if (!societeLimits.staff_peut_ajouter) {
        toast.error(`Limite de staff atteinte (${societeLimits.staff_actuel}/${societeLimits.staff_limite})`);
        return;
      }
    }
    
    setSaving(true);
    
    try {
      const staffData = {
        societe_id: formData.societe_id,
        nom_complet: formData.nom_complet.trim(),
        email: formData.email.trim(),
        telephone: formData.telephone?.trim() || null
      };
      
      if (!editingStaff) {
        staffData.mot_de_passe = formData.password;
      }
      
      let result;
      if (editingStaff) {
        result = await supabase
          .from('transport_staff')
          .update(staffData)
          .eq('id', editingStaff.id);
      } else {
        result = await supabase
          .from('transport_staff')
          .insert(staffData);
      }
      
      if (result.error) {
        if (result.error.code === '23505') {
          toast.error('Cet email est déjà utilisé');
        } else {
          throw result.error;
        }
        return;
      }
      
      toast.success(editingStaff ? 'Agent modifié avec succès' : 'Agent ajouté avec succès');
      setShowAddModal(false);
      fetchStaff();
      
    } catch (error) {
      console.error('Erreur sauvegarde agent:', error);
      toast.error('Erreur lors de la sauvegarde');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (staffItem) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer l'agent "${staffItem.nom_complet}" ?`)) {
      return;
    }
    
    setDeleting(staffItem.id);
    
    try {
      const { error } = await supabase
        .from('transport_staff')
        .delete()
        .eq('id', staffItem.id);
      
      if (error) throw error;
      
      toast.success('Agent supprimé avec succès');
      fetchStaff();
    } catch (error) {
      console.error('Erreur suppression agent:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeleting(null);
    }
  };

  const handleToggleStatus = async (staffItem) => {
    try {
      const { error } = await supabase
        .from('transport_staff')
        .update({ est_actif: !staffItem.est_actif })
        .eq('id', staffItem.id);
      
      if (error) throw error;
      
      toast.success(`Agent ${!staffItem.est_actif ? 'activé' : 'désactivé'}`);
      fetchStaff();
    } catch (error) {
      console.error('Erreur changement statut:', error);
      toast.error('Erreur lors du changement de statut');
    }
  };

  const handleOpenResetModal = (staffItem) => {
    setSelectedStaff(staffItem);
    setNewPassword('');
    setShowResetModal(true);
  };

  const handleResetPassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    
    setResetting(true);
    
    try {
      const { error } = await supabase
        .from('transport_staff')
        .update({ mot_de_passe: newPassword })
        .eq('id', selectedStaff.id);
      
      if (error) throw error;
      
      toast.success('Mot de passe réinitialisé avec succès');
      setShowResetModal(false);
      setSelectedStaff(null);
      setNewPassword('');
    } catch (error) {
      console.error('Erreur reset password:', error);
      toast.error('Erreur lors de la réinitialisation');
    } finally {
      setResetting(false);
    }
  };

  const filteredStaff = staff.filter(s => {
    const matchesSearch = s.nom_complet?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         s.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         s.telephone?.includes(searchTerm);
    const matchesSociete = filterSociete === 'all' || s.societe_id === filterSociete;
    const matchesStatus = filterStatus === 'all' || 
                         (filterStatus === 'actif' && s.est_actif) ||
                         (filterStatus === 'inactif' && !s.est_actif);
    return matchesSearch && matchesSociete && matchesStatus;
  });

  const stats = {
    total: staff.length,
    actifs: staff.filter(s => s.est_actif).length,
    parSociete: societes.map(s => ({
      nom: s.nom,
      count: staff.filter(st => st.societe_id === s.id).length,
      limite: limits[s.id]?.staff_limite || (s.plan === 'premium' ? 50 : 35)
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
              L'interface de gestion des agents de bord est prête. 
              Les fonctionnalités complètes seront disponibles prochainement.
            </p>
          </div>
        </div>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <User className="h-6 w-6 text-festival-yellow mb-2" />
          <p className="text-2xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total agents</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Check className="h-6 w-6 text-green-500 mb-2" />
          <p className="text-2xl font-bold text-white">{stats.actifs}</p>
          <p className="text-xs text-gray-400">Actifs</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <Shield className="h-6 w-6 text-blue-400 mb-2" />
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
            placeholder="Rechercher par nom, email, téléphone..."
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
            onClick={fetchStaff}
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
            Ajouter un agent
          </button>
        </div>
      </div>

      {/* Liste des agents */}
      {filteredStaff.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <User className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">
            {staff.length === 0 
              ? 'Aucun agent de bord' 
              : 'Aucun agent ne correspond à votre recherche'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredStaff.map((s) => (
            <div
              key={s.id}
              className="bg-festival-dark rounded-xl p-5 border border-festival-gray hover:border-festival-yellow/50 transition"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-festival-yellow/20 flex items-center justify-center">
                    <span className="text-xl text-festival-yellow font-bold">
                      {s.nom_complet?.charAt(0) || 'A'}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{s.nom_complet}</h3>
                    <p className="text-xs text-gray-400">{s.societe?.nom || '-'}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  s.est_actif 
                    ? 'bg-green-500/20 text-green-500' 
                    : 'bg-gray-500/20 text-gray-400'
                }`}>
                  {s.est_actif ? 'Actif' : 'Inactif'}
                </span>
              </div>
              
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <Mail className="h-4 w-4" />
                  <span>{s.email}</span>
                </div>
                {s.telephone && (
                  <div className="flex items-center gap-2 text-gray-400 text-sm">
                    <Phone className="h-4 w-4" />
                    <span>{s.telephone}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <QrCode className="h-4 w-4 text-festival-yellow" />
                  <span>{s.total_scans || 0} scans</span>
                </div>
                <div className="flex items-center gap-2 text-gray-400 text-sm">
                  <Calendar className="h-4 w-4" />
                  <span>Créé le {new Date(s.created_at).toLocaleDateString('fr-FR')}</span>
                </div>
                {s.last_scan_at && (
                  <div className="flex items-center gap-2 text-gray-400 text-sm">
                    <Clock className="h-4 w-4" />
                    <span>Dernier scan: {new Date(s.last_scan_at).toLocaleDateString('fr-FR')}</span>
                  </div>
                )}
              </div>
              
              <div className="flex gap-2 pt-3 border-t border-festival-gray">
                <button
                  onClick={() => handleOpenEditModal(s)}
                  className="flex-1 py-2 rounded-lg font-bold text-sm bg-festival-gray/50 text-gray-400 hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                >
                  <Edit className="h-4 w-4 inline mr-1" />
                  Modifier
                </button>
                <button
                  onClick={() => handleOpenResetModal(s)}
                  className="flex-1 py-2 rounded-lg font-bold text-sm bg-blue-500/20 text-blue-500 hover:bg-blue-500/30 transition"
                >
                  <Key className="h-4 w-4 inline mr-1" />
                  Reset
                </button>
                <button
                  onClick={() => handleToggleStatus(s)}
                  className={`p-2 rounded-lg transition ${
                    s.est_actif
                      ? 'bg-festival-red/20 text-festival-red hover:bg-festival-red/30'
                      : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
                  }`}
                  title={s.est_actif ? 'Désactiver' : 'Activer'}
                >
                  {s.est_actif ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                </button>
                <button
                  onClick={() => handleDeleteStaff(s)}
                  disabled={deleting === s.id}
                  className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                  title="Supprimer"
                >
                  {deleting === s.id ? (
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
                {editingStaff ? 'Modifier l\'agent' : 'Ajouter un agent'}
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
                <label className="block text-gray-300 mb-1">Nom complet *</label>
                <input
                  type="text"
                  value={formData.nom_complet}
                  onChange={(e) => setFormData({...formData, nom_complet: e.target.value})}
                  className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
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

              {!editingStaff && (
                <>
                  <div>
                    <label className="block text-gray-300 mb-1">Mot de passe *</label>
                    <input
                      type="password"
                      value={formData.password}
                      onChange={(e) => setFormData({...formData, password: e.target.value})}
                      className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                      required
                      minLength={6}
                    />
                  </div>

                  <div>
                    <label className="block text-gray-300 mb-1">Confirmer le mot de passe *</label>
                    <input
                      type="password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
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
                onClick={handleSaveStaff}
                disabled={saving}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <><Loader className="h-4 w-4 animate-spin" /> Enregistrement...</>
                ) : (
                  <>{editingStaff ? 'Modifier' : 'Ajouter'}</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reset Password */}
      {showResetModal && selectedStaff && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-md border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                Réinitialiser le mot de passe
              </h3>
              <button 
                onClick={() => setShowResetModal(false)} 
                className="text-gray-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <div className="mb-4">
              <p className="text-gray-400 mb-2">
                Agent : <span className="text-white">{selectedStaff.nom_complet}</span>
              </p>
              <p className="text-gray-400 mb-4">
                Email : <span className="text-white">{selectedStaff.email}</span>
              </p>
            </div>
            
            <div>
              <label className="block text-gray-300 mb-1">Nouveau mot de passe</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                placeholder="Minimum 6 caractères"
                minLength={6}
              />
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowResetModal(false)}
                className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
              >
                Annuler
              </button>
              <button
                onClick={handleResetPassword}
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