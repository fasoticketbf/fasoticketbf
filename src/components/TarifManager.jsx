import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Loader, CheckCircle, XCircle, Tag, Calendar, DollarSign, Clock } from 'lucide-react';
import { getAllTarifs, ajouterTarif, modifierTarif, supprimerTarif } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TarifManager() {
  const [tarifs, setTarifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingTarif, setEditingTarif] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    nom: '',
    prix: '',
    duree_jours: '',
    code_promo: '',
    est_actif: true
  });

  useEffect(() => {
    fetchTarifs();
  }, []);

  const fetchTarifs = async () => {
    try {
      setLoading(true);
      const data = await getAllTarifs();
      setTarifs(data);
    } catch (error) {
      console.error('Erreur chargement tarifs:', error);
      toast.error('Erreur lors du chargement des tarifs');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (tarif = null) => {
    if (tarif) {
      setEditingTarif(tarif);
      setFormData({
        nom: tarif.nom,
        prix: tarif.prix,
        duree_jours: tarif.duree_jours,
        code_promo: tarif.code_promo || '',
        est_actif: tarif.est_actif
      });
    } else {
      setEditingTarif(null);
      setFormData({
        nom: '',
        prix: '',
        duree_jours: '',
        code_promo: '',
        est_actif: true
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingTarif(null);
    setFormData({
      nom: '',
      prix: '',
      duree_jours: '',
      code_promo: '',
      est_actif: true
    });
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.nom.trim()) {
      toast.error('Veuillez entrer un nom pour le forfait');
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
      let result;
      if (editingTarif) {
        result = await modifierTarif(editingTarif.id, {
          nom: formData.nom.trim(),
          prix: parseInt(formData.prix),
          duree_jours: parseInt(formData.duree_jours),
          code_promo: formData.code_promo.trim() || null,
          est_actif: formData.est_actif
        });
      } else {
        result = await ajouterTarif({
          nom: formData.nom.trim(),
          prix: parseInt(formData.prix),
          duree_jours: parseInt(formData.duree_jours),
          code_promo: formData.code_promo.trim() || null,
          est_actif: formData.est_actif
        });
      }
      
      if (result.success) {
        toast.success(editingTarif ? 'Forfait modifié avec succès' : 'Forfait ajouté avec succès');
        handleCloseModal();
        fetchTarifs();
      } else {
        toast.error(result.error || 'Erreur lors de l\'enregistrement');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (tarif) => {
    if (!window.confirm(`Supprimer le forfait "${tarif.nom}" ? Les organisateurs ne pourront plus souscrire à cette offre.`)) {
      return;
    }
    
    try {
      const result = await supprimerTarif(tarif.id);
      if (result.success) {
        toast.success('Forfait supprimé avec succès');
        fetchTarifs();
      } else {
        toast.error(result.error || 'Erreur lors de la suppression');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de la suppression');
    }
  };

  const formatPrix = (prix) => {
    return prix.toLocaleString() + ' FCFA';
  };

  const formatDuree = (jours) => {
    if (jours === 30) return '1 mois';
    if (jours === 45) return '1 mois et demi';
    if (jours === 90) return '3 mois';
    if (jours === 180) return '6 mois';
    if (jours === 365) return '1 an';
    return `${jours} jours`;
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
          <h2 className="text-xl font-bold text-white">Forfaits d'abonnement</h2>
          <p className="text-gray-400 text-sm mt-1">Gérez les forfaits proposés aux organisateurs</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          Ajouter un forfait
        </button>
      </div>

      {tarifs.length === 0 ? (
        <div className="text-center py-12 bg-festival-black rounded-xl border border-festival-gray">
          <Tag className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">Aucun forfait pour le moment</p>
          <button
            onClick={() => handleOpenModal()}
            className="mt-3 text-festival-yellow text-sm hover:underline"
          >
            Créer le premier forfait
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tarifs.map((tarif) => (
            <div
              key={tarif.id}
              className={`bg-festival-black rounded-xl p-4 border transition ${
                tarif.est_actif
                  ? 'border-festival-gray hover:border-festival-yellow/50'
                  : 'border-gray-500/30 opacity-60'
              }`}
            >
              <div className="flex justify-between items-start mb-3">
                <div>
                  <h3 className="font-bold text-white text-lg">{tarif.nom}</h3>
                  <p className="text-festival-yellow text-xl font-bold mt-1">
                    {formatPrix(tarif.prix)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleOpenModal(tarif)}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition"
                    title="Modifier"
                  >
                    <Edit className="h-4 w-4 text-gray-400 hover:text-festival-yellow" />
                  </button>
                  <button
                    onClick={() => handleDelete(tarif)}
                    className="p-2 bg-festival-gray rounded-lg hover:bg-festival-red/20 transition"
                    title="Supprimer"
                  >
                    <Trash2 className="h-4 w-4 text-gray-400 hover:text-festival-red" />
                  </button>
                </div>
              </div>
              
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-400">
                  <Clock className="h-4 w-4 text-festival-yellow" />
                  <span>Durée : {formatDuree(tarif.duree_jours)}</span>
                </div>
                {tarif.code_promo && (
                  <div className="flex items-center gap-2 text-gray-400">
                    <Tag className="h-4 w-4 text-green-500" />
                    <span>Code promo : <code className="text-festival-yellow">{tarif.code_promo}</code></span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  {tarif.est_actif ? (
                    <span className="flex items-center gap-1 text-green-500 text-xs">
                      <CheckCircle className="h-3 w-3" /> Actif
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-gray-500 text-xs">
                      <XCircle className="h-3 w-3" /> Inactif
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal d'ajout/modification */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-md border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                {editingTarif ? 'Modifier le forfait' : 'Ajouter un forfait'}
              </h3>
              <button onClick={handleCloseModal} className="text-gray-400 hover:text-white">
                ✕
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-gray-300 mb-2">Nom du forfait *</label>
                <input
                  type="text"
                  name="nom"
                  value={formData.nom}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="Ex: 1 mois, 3 mois, Promo Ramadan"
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
                  className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="5000"
                  min="0"
                  step="100"
                  required
                />
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Durée (en jours) *</label>
                <input
                  type="number"
                  name="duree_jours"
                  value={formData.duree_jours}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="30, 90, 365..."
                  min="1"
                  required
                />
              </div>
              
              <div>
                <label className="block text-gray-300 mb-2">Code promo (optionnel)</label>
                <input
                  type="text"
                  name="code_promo"
                  value={formData.code_promo}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none uppercase"
                  placeholder="PROMO2024"
                />
                <p className="text-xs text-gray-500 mt-1">Code unique pour cette offre</p>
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
              
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <><Loader className="h-4 w-4 animate-spin" /> Enregistrement...</>
                  ) : (
                    editingTarif ? 'Modifier' : 'Ajouter'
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