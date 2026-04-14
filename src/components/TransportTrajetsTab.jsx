import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, RefreshCw, Loader, AlertCircle, 
  MapPin, ArrowRight, Clock, Building2, Eye
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportTrajetsTab() {
  const [loading, setLoading] = useState(true);
  const [trajets, setTrajets] = useState([]);
  const [societes, setSocietes] = useState([]);
  const [horaires, setHoraires] = useState({});
  const [searchTerm, setSearchTerm] = useState('');
  const [filterSociete, setFilterSociete] = useState('all');
  const [filterActif, setFilterActif] = useState('all');
  const [showHorairesModal, setShowHorairesModal] = useState(false);
  const [selectedTrajet, setSelectedTrajet] = useState(null);
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchSocietes();
    fetchTrajets();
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

  const fetchTrajets = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('transport_trajets')
        .select(`
          *,
          societe:transport_societes(nom)
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setTrajets(data || []);
      }
    } catch (error) {
      console.error('Erreur chargement trajets:', error);
      toast.error('Erreur lors du chargement des trajets');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const fetchHorairesTrajet = async (trajetId) => {
    try {
      const { data, error } = await supabase
        .from('transport_horaires')
        .select('*')
        .eq('trajet_id', trajetId)
        .order('heure_depart', { ascending: true });
      
      if (error) throw error;
      
      setHoraires(prev => ({ ...prev, [trajetId]: data || [] }));
    } catch (error) {
      console.error('Erreur chargement horaires:', error);
    }
  };

  const handleOpenHorairesModal = (trajet) => {
    setSelectedTrajet(trajet);
    fetchHorairesTrajet(trajet.id);
    setShowHorairesModal(true);
  };

  const filteredTrajets = trajets.filter(trajet => {
    const matchesSearch = trajet.ville_depart?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         trajet.ville_arrivee?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         trajet.societe?.nom?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSociete = filterSociete === 'all' || trajet.societe_id === filterSociete;
    const matchesActif = filterActif === 'all' || 
                        (filterActif === 'actif' && trajet.est_actif) ||
                        (filterActif === 'inactif' && !trajet.est_actif);
    return matchesSearch && matchesSociete && matchesActif;
  });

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
              Consultation des trajets uniquement. Les modifications seront disponibles dans le dashboard des sociétés.
            </p>
          </div>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Rechercher par ville, société..."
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
            value={filterActif}
            onChange={(e) => setFilterActif(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les statuts</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </select>
          <button
            onClick={fetchTrajets}
            className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
            title="Rafraîchir"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Liste des trajets */}
      {filteredTrajets.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <MapPin className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">
            {trajets.length === 0 
              ? 'Aucun trajet' 
              : 'Aucun trajet ne correspond à votre recherche'}
          </p>
        </div>
      ) : (
        <div className="bg-festival-dark rounded-xl border border-festival-gray overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="text-left text-gray-400 border-b border-festival-gray bg-festival-black/50">
                  <th className="py-3 px-4 text-xs font-medium">Société</th>
                  <th className="py-3 px-4 text-xs font-medium">Départ</th>
                  <th className="py-3 px-4 text-xs font-medium"></th>
                  <th className="py-3 px-4 text-xs font-medium">Arrivée</th>
                  <th className="py-3 px-4 text-xs font-medium">Prix</th>
                  <th className="py-3 px-4 text-xs font-medium">Statut</th>
                  <th className="py-3 px-4 text-xs font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTrajets.map((trajet) => (
                  <tr key={trajet.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/10">
                    <td className="py-3 px-4">
                      <span className="text-white">{trajet.societe?.nom || '-'}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-white">{trajet.ville_depart}</span>
                    </td>
                    <td className="py-3 px-4">
                      <ArrowRight className="h-4 w-4 text-festival-yellow" />
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-white">{trajet.ville_arrivee}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-festival-yellow font-bold">{trajet.prix?.toLocaleString()} FCFA</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        trajet.est_actif 
                          ? 'bg-green-500/20 text-green-500' 
                          : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {trajet.est_actif ? 'Actif' : 'Inactif'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleOpenHorairesModal(trajet)}
                        className="p-2 bg-festival-gray/50 text-gray-400 rounded-lg hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                        title="Voir les horaires"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Consultation des Horaires */}
      {showHorairesModal && selectedTrajet && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-y-auto border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">
                Horaires - {selectedTrajet.ville_depart} → {selectedTrajet.ville_arrivee}
              </h3>
              <button 
                onClick={() => setShowHorairesModal(false)} 
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            
            <div className="mb-4">
              <p className="text-gray-400 text-sm">
                Société : <span className="text-white">{selectedTrajet.societe?.nom}</span>
              </p>
              <p className="text-gray-400 text-sm">
                Prix : <span className="text-festival-yellow font-bold">{selectedTrajet.prix?.toLocaleString()} FCFA</span>
              </p>
            </div>

            {/* Liste des horaires */}
            <div>
              <h4 className="text-white font-bold mb-2">Horaires disponibles</h4>
              {!horaires[selectedTrajet.id] || horaires[selectedTrajet.id].length === 0 ? (
                <p className="text-gray-500 text-center py-4">Aucun horaire</p>
              ) : (
                <div className="space-y-2">
                  {horaires[selectedTrajet.id].map((horaire) => (
                    <div key={horaire.id} className="flex items-center justify-between p-3 bg-festival-black rounded-lg">
                      <div className="flex items-center gap-4">
                        <span className="text-white font-bold">{horaire.heure_depart.slice(0, 5)}</span>
                        <span className="text-gray-400 text-sm">
                          {horaire.stock} / {horaire.stock_initial} places
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs ${
                          horaire.est_actif 
                            ? 'bg-green-500/20 text-green-500' 
                            : 'bg-gray-500/20 text-gray-400'
                        }`}>
                          {horaire.est_actif ? 'Actif' : 'Inactif'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 p-3 bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg">
              <p className="text-xs text-gray-400 text-center">
                La gestion des horaires se fait dans le dashboard de la société.
              </p>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowHorairesModal(false)}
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