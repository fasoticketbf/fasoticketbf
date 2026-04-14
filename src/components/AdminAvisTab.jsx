import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Star, Loader, Check, Trash2, Search, RefreshCw, AlertCircle, MessageCircle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function AdminAvisTab() {
  const [avis, setAvis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [actionInProgress, setActionInProgress] = useState(null);
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchAvis();
    
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchAvis = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: queryError } = await supabase
        .from('avis')
        .select('*')
        .order('created_at', { ascending: false });

      if (queryError) throw queryError;

      if (mountedRef.current) {
        setAvis(data || []);
      }
    } catch (err) {
      console.error('Erreur chargement avis:', err);
      setError(err.message);
      toast.error('Erreur lors du chargement des avis');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleApprove = async (avisId) => {
    setActionInProgress(avisId);
    
    try {
      const { error: updateError } = await supabase
        .from('avis')
        .update({ est_approuve: true, updated_at: new Date().toISOString() })
        .eq('id', avisId);

      if (updateError) throw updateError;

      toast.success('Avis approuvé avec succès');
      fetchAvis();
    } catch (err) {
      console.error('Erreur approbation:', err);
      toast.error(err.message);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDelete = async (avisId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer cet avis ? Cette action est irréversible.')) {
      return;
    }

    setActionInProgress(avisId);
    
    try {
      const { error: deleteError } = await supabase
        .from('avis')
        .delete()
        .eq('id', avisId);

      if (deleteError) throw deleteError;

      toast.success('Avis supprimé avec succès');
      fetchAvis();
    } catch (err) {
      console.error('Erreur suppression:', err);
      toast.error(err.message);
    } finally {
      setActionInProgress(null);
    }
  };

  const renderStars = (note) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star
          key={i}
          className={`h-4 w-4 ${
            i <= note
              ? 'fill-festival-yellow text-festival-yellow'
              : 'text-gray-500 fill-none'
          }`}
        />
      );
    }
    return stars;
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return new Date(date).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  const filteredAvis = avis.filter(item => {
    const matchesSearch = item.nom_utilisateur?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.commentaire?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' ||
                         (filterStatus === 'approved' && item.est_approuve === true) ||
                         (filterStatus === 'pending' && item.est_approuve === false);
    return matchesSearch && matchesStatus;
  });

  const stats = {
    total: avis.length,
    approved: avis.filter(a => a.est_approuve === true).length,
    pending: avis.filter(a => a.est_approuve === false).length,
    averageNote: avis.length > 0 
      ? (avis.reduce((sum, a) => sum + a.note, 0) / avis.length).toFixed(1)
      : 0
  };

  if (loading && avis.length === 0) {
    return (
      <div className="flex justify-center items-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 bg-festival-red/10 rounded-xl border border-festival-red/30">
        <AlertCircle className="h-12 w-12 text-festival-red mx-auto mb-4" />
        <p className="text-gray-400">Erreur lors du chargement des avis</p>
        <p className="text-sm text-gray-500 mt-2">{error}</p>
        <button
          onClick={fetchAvis}
          className="mt-4 bg-festival-yellow text-festival-black px-4 py-2 rounded-lg hover:bg-yellow-400 transition"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistiques */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total des avis</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-green-500">{stats.approved}</p>
          <p className="text-xs text-gray-400">Approuvés</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-yellow-500">{stats.pending}</p>
          <p className="text-xs text-gray-400">En attente</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-festival-yellow">{stats.averageNote}</p>
          <p className="text-xs text-gray-400">Note moyenne</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
          <input
            type="text"
            placeholder="Rechercher par nom ou commentaire..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-4 py-2 rounded-lg transition ${
              filterStatus === 'all'
                ? 'bg-festival-yellow text-festival-black'
                : 'bg-festival-dark text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            Tous
          </button>
          <button
            onClick={() => setFilterStatus('pending')}
            className={`px-4 py-2 rounded-lg transition ${
              filterStatus === 'pending'
                ? 'bg-yellow-500/20 text-yellow-500 border border-yellow-500/30'
                : 'bg-festival-dark text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            En attente ({stats.pending})
          </button>
          <button
            onClick={() => setFilterStatus('approved')}
            className={`px-4 py-2 rounded-lg transition ${
              filterStatus === 'approved'
                ? 'bg-green-500/20 text-green-500 border border-green-500/30'
                : 'bg-festival-dark text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            Approuvés ({stats.approved})
          </button>
          <button
            onClick={fetchAvis}
            className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
            title="Rafraîchir"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Liste des avis */}
      {filteredAvis.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <MessageCircle className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">Aucun avis trouvé</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredAvis.map((item) => (
            <div
              key={item.id}
              className={`bg-festival-dark rounded-xl p-5 border transition ${
                item.est_approuve === true
                  ? 'border-festival-gray hover:border-festival-yellow/50'
                  : 'border-yellow-500/30 bg-yellow-500/5'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                {/* Contenu principal */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2 flex-wrap">
                    <div className="flex gap-1">
                      {renderStars(item.note)}
                    </div>
                    <span className="text-xs text-gray-500">
                      {formatDate(item.created_at)}
                    </span>
                    {item.est_approuve === false && (
                      <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-500 rounded-full text-xs font-medium">
                        En attente
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-festival-yellow/20 flex items-center justify-center">
                      <span className="text-festival-yellow font-bold text-sm">
                        {item.nom_utilisateur?.charAt(0).toUpperCase() || '?'}
                      </span>
                    </div>
                    <div>
                      <p className="text-white font-medium">{item.nom_utilisateur}</p>
                      <p className="text-xs text-gray-500">Client</p>
                    </div>
                  </div>

                  {item.commentaire && (
                    <p className="text-gray-300 text-sm mt-3 whitespace-pre-line">
                      "{item.commentaire}"
                    </p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  {item.est_approuve === false && (
                    <button
                      onClick={() => handleApprove(item.id)}
                      disabled={actionInProgress === item.id}
                      className="p-2 bg-green-500/20 text-green-500 rounded-lg hover:bg-green-500/30 transition disabled:opacity-50"
                      title="Approuver"
                    >
                      {actionInProgress === item.id ? (
                        <Loader className="h-5 w-5 animate-spin" />
                      ) : (
                        <Check className="h-5 w-5" />
                      )}
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(item.id)}
                    disabled={actionInProgress === item.id}
                    className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                    title="Supprimer"
                  >
                    {actionInProgress === item.id ? (
                      <Loader className="h-5 w-5 animate-spin" />
                    ) : (
                      <Trash2 className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Note d'information */}
      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">Gestion des avis :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Les avis approuvés sont visibles sur la page d'accueil</li>
              <li>Les avis en attente doivent être vérifiés avant publication</li>
              <li>Vous pouvez supprimer tout avis inapproprié</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}