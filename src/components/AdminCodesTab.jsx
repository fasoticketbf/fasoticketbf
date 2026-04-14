import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Loader, Search, RefreshCw, Trash2, Copy, Check, Award, Ticket,
  AlertCircle, ChevronRight, Clock, Users, Star, Code
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function AdminCodesTab() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterCampagne, setFilterCampagne] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  
  const mountedRef = useRef(true);
  const CODES_PER_PAGE = 20;

  useEffect(() => {
    mountedRef.current = true;
    fetchCodes();
    
    return () => {
      mountedRef.current = false;
    };
  }, [page]);

  const fetchCodes = async () => {
    try {
      setLoading(true);
      setError(null);

      // Requête directe avec jointure
      const { data, error: queryError } = await supabase
        .from('codes')
        .select(`
          *,
          organisateur:organisateur_id (
            nom_structure,
            email
          )
        `)
        .order('created_at', { ascending: false })
        .range(page * CODES_PER_PAGE, (page + 1) * CODES_PER_PAGE - 1);

      if (queryError) throw queryError;

      if (mountedRef.current) {
        if (page === 0) {
          setCodes(data || []);
        } else {
          setCodes(prev => [...prev, ...(data || [])]);
        }
        setHasMore((data || []).length === CODES_PER_PAGE);
      }
    } catch (err) {
      console.error('Erreur chargement codes:', err);
      setError(err.message);
      toast.error('Erreur lors du chargement des codes');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  };

  const handleDelete = async (codeId) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce code ? Cette action est irréversible.')) {
      return;
    }

    setActionInProgress(codeId);
    
    try {
      const { error: deleteError } = await supabase
        .from('codes')
        .delete()
        .eq('id', codeId);

      if (deleteError) throw deleteError;

      toast.success('Code supprimé avec succès');
      setCodes(codes.filter(c => c.id !== codeId));
    } catch (err) {
      console.error('Erreur suppression:', err);
      toast.error(err.message);
    } finally {
      setActionInProgress(null);
    }
  };

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCode(text);
      toast.success('Code copié !');
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (err) {
      toast.error('Erreur lors de la copie');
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

  const isExpired = (expiresAt) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  const isFullyUsed = (utilisationsRestantes) => {
    return utilisationsRestantes <= 0;
  };

  const filteredCodes = codes.filter(code => {
    const matchesSearch = code.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         code.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         code.utilisateur_nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         code.organisateur?.nom_structure?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesType = filterType === 'all' || code.type === filterType;
    const matchesCampagne = filterCampagne === 'all' || code.campagne === filterCampagne;
    
    const expired = isExpired(code.expires_at);
    const used = isFullyUsed(code.utilisations_restantes);
    const matchesStatus = filterStatus === 'all' ||
                         (filterStatus === 'active' && !expired && !used && code.est_actif) ||
                         (filterStatus === 'expired' && expired) ||
                         (filterStatus === 'used' && used);
    
    return matchesSearch && matchesType && matchesCampagne && matchesStatus;
  });

  const stats = {
    total: codes.length,
    badges: codes.filter(c => c.type === 'badge').length,
    tickets: codes.filter(c => c.type === 'ticket').length,
    active: codes.filter(c => !isExpired(c.expires_at) && !isFullyUsed(c.utilisations_restantes) && c.est_actif).length,
    used: codes.filter(c => isFullyUsed(c.utilisations_restantes)).length,
    expired: codes.filter(c => isExpired(c.expires_at)).length
  };

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1);
    }
  };

  if (loading && codes.length === 0) {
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
        <p className="text-gray-400">Erreur lors du chargement des codes</p>
        <button
          onClick={fetchCodes}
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
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-purple-400">{stats.badges}</p>
          <p className="text-xs text-gray-400">Badges</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-orange-400">{stats.tickets}</p>
          <p className="text-xs text-gray-400">Tickets</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-green-500">{stats.active}</p>
          <p className="text-xs text-gray-400">Actifs</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-yellow-500">{stats.used}</p>
          <p className="text-xs text-gray-400">Utilisés</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 border border-festival-gray text-center">
          <p className="text-xl font-bold text-festival-red">{stats.expired}</p>
          <p className="text-xs text-gray-400">Expirés</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
            <input
              type="text"
              placeholder="Rechercher par code, nom, organisateur..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-festival-dark text-white pl-12 pr-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
            >
              <option value="all">Tous types</option>
              <option value="badge">Badges</option>
              <option value="ticket">Tickets</option>
            </select>
            <select
              value={filterCampagne}
              onChange={(e) => setFilterCampagne(e.target.value)}
              className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
            >
              <option value="all">Toutes campagnes</option>
              <option value="promo">🎁 Promotion</option>
              <option value="concours">🏆 Concours</option>
              <option value="staff">👥 Staff</option>
              <option value="custom">✨ Personnalisé</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
            >
              <option value="all">Tous statuts</option>
              <option value="active">Actifs</option>
              <option value="used">Utilisés</option>
              <option value="expired">Expirés</option>
            </select>
            <button
              onClick={() => {
                setPage(0);
                fetchCodes();
              }}
              className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
              title="Rafraîchir"
            >
              <RefreshCw className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Liste des codes */}
      {filteredCodes.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <Code className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">Aucun code trouvé</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredCodes.map((code) => {
            const expired = isExpired(code.expires_at);
            const used = isFullyUsed(code.utilisations_restantes);
            const isActive = !expired && !used && code.est_actif;
            
            return (
              <div
                key={code.id}
                className={`bg-festival-dark rounded-xl p-4 border transition ${
                  isActive
                    ? 'border-festival-gray hover:border-festival-yellow/50'
                    : expired
                    ? 'border-festival-red/30 bg-festival-red/5'
                    : used
                    ? 'border-gray-500/30 bg-gray-500/5'
                    : 'border-festival-gray'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {code.type === 'badge' ? (
                        <Award className="h-5 w-5 text-purple-400" />
                      ) : (
                        <Ticket className="h-5 w-5 text-orange-400" />
                      )}
                      <span className="font-bold text-white">{code.nom}</span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        code.type === 'badge'
                          ? 'bg-purple-500/20 text-purple-400'
                          : 'bg-orange-500/20 text-orange-400'
                      }`}>
                        {code.type === 'badge' ? 'Badge' : 'Ticket'}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        code.campagne === 'promo' ? 'bg-green-500/20 text-green-400' :
                        code.campagne === 'concours' ? 'bg-yellow-500/20 text-yellow-400' :
                        code.campagne === 'staff' ? 'bg-blue-500/20 text-blue-400' :
                        'bg-festival-yellow/20 text-festival-yellow'
                      }`}>
                        {code.campagne === 'promo' ? '🎁 Promo' :
                         code.campagne === 'concours' ? '🏆 Concours' :
                         code.campagne === 'staff' ? '👥 Staff' :
                         '✨ Custom'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <p className="text-festival-yellow font-mono text-sm break-all">
                        {code.code}
                      </p>
                      {code.role && (
                        <p className="text-gray-400">
                          Rôle: <span className="text-gray-300">{code.role}</span>
                        </p>
                      )}
                      {code.utilisateur_nom && (
                        <p className="text-gray-400">
                          Pour: <span className="text-gray-300">{code.utilisateur_nom}</span>
                        </p>
                      )}
                      <p className="text-gray-400">
                        Utilisations: <span className="text-gray-300">
                          {code.utilisations_max - code.utilisations_restantes}/{code.utilisations_max}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 mt-2">
                      <span>Créé le {formatDate(code.created_at)}</span>
                      {code.expires_at && (
                        <span className={expired ? 'text-festival-red' : ''}>
                          Expire le {formatDate(code.expires_at)}
                        </span>
                      )}
                      <span>Organisateur: {code.organisateur?.nom_structure || code.organisateur?.email || 'N/A'}</span>
                    </div>

                    {code.description && (
                      <p className="text-gray-500 text-xs mt-2 italic">
                        {code.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      {expired ? (
                        <span className="px-2 py-1 bg-festival-red/20 text-festival-red rounded-lg text-xs font-medium">
                          Expiré
                        </span>
                      ) : used ? (
                        <span className="px-2 py-1 bg-gray-500/20 text-gray-400 rounded-lg text-xs font-medium">
                          Épuisé
                        </span>
                      ) : code.est_actif ? (
                        <span className="px-2 py-1 bg-green-500/20 text-green-500 rounded-lg text-xs font-medium">
                          Actif
                        </span>
                      ) : (
                        <span className="px-2 py-1 bg-gray-500/20 text-gray-400 rounded-lg text-xs font-medium">
                          Désactivé
                        </span>
                      )}
                    </div>
                    
                    <button
                      onClick={() => copyToClipboard(code.code)}
                      className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition"
                      title="Copier le code"
                    >
                      {copiedCode === code.code ? (
                        <Check className="h-4 w-4 text-green-500" />
                      ) : (
                        <Copy className="h-4 w-4 text-gray-400" />
                      )}
                    </button>
                    
                    <button
                      onClick={() => handleDelete(code.id)}
                      disabled={actionInProgress === code.id}
                      className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                      title="Supprimer"
                    >
                      {actionInProgress === code.id ? (
                        <Loader className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {hasMore && filteredCodes.length >= CODES_PER_PAGE && (
        <div className="text-center pt-4">
          <button
            onClick={loadMore}
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2 border border-festival-gray text-gray-400 rounded-lg hover:border-festival-yellow hover:text-festival-yellow transition disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader className="h-4 w-4 animate-spin" />
                Chargement...
              </>
            ) : (
              <>
                Charger plus de codes
                <ChevronRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      )}

      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">Gestion des codes :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Les codes sont générés par les organisateurs via leur dashboard</li>
              <li>Chaque code a un nombre d'utilisations maximum défini</li>
              <li>Les codes expirés ne sont plus utilisables</li>
              <li>Vous pouvez supprimer manuellement tout code inapproprié</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}