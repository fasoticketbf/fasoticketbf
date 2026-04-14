import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase, getTransportConfig } from '../../lib/supabase';
import { 
  Search, MapPin, Calendar, Loader, AlertCircle, Star, 
  Bus, Building2, ArrowRight, Clock, Users, Phone, Mail, Globe
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function TransportAccueil() {
  const [loading, setLoading] = useState(true);
  const [societes, setSocietes] = useState([]);
  const [config, setConfig] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [villes, setVilles] = useState([]);

  useEffect(() => {
    fetchConfig();
    fetchSocietes();
    fetchVilles();
  }, []);

  const fetchConfig = async () => {
    try {
      const data = await getTransportConfig();
      setConfig(data);
    } catch (error) {
      console.error('Erreur chargement config:', error);
    }
  };

  const fetchSocietes = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transport_societes')
        .select('*')
        .eq('est_actif', true)
        .order('nom', { ascending: true });
      
      if (error) throw error;
      setSocietes(data || []);
    } catch (error) {
      console.error('Erreur chargement sociétés:', error);
      toast.error('Erreur lors du chargement des sociétés');
    } finally {
      setLoading(false);
    }
  };

  const fetchVilles = async () => {
    try {
      const { data, error } = await supabase
        .from('villes')
        .select('nom')
        .eq('pays', 'Burkina Faso')
        .order('nom', { ascending: true });
      
      if (error) throw error;
      setVilles(data || []);
    } catch (error) {
      console.error('Erreur chargement villes:', error);
    }
  };

  const filteredSocietes = societes.filter(societe => 
    societe.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    societe.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    societe.villes_desservies?.some(v => v.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4">
        {/* En-tête */}
        <div className="text-center mb-12">
          <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
            <Bus className="h-8 w-8 text-festival-yellow" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            {config?.titre_page || 'Transport interurbain'}
          </h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            {config?.slogan || 'Voyagez en toute simplicité avec FASO TICKET'}
          </p>
        </div>

        {/* Message d'information */}
        <div className="max-w-4xl mx-auto mb-8">
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
              <div className="text-sm text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">🚧 Module en cours de développement</p>
                <p className="text-xs">
                  L'interface de réservation des billets de transport est en cours de finalisation.
                  Vous pouvez dès à présent consulter les sociétés partenaires et leurs trajets.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recherche */}
        <div className="max-w-2xl mx-auto mb-12">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
            <input
              type="text"
              placeholder="Rechercher une société de transport..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-festival-dark text-white pl-12 pr-4 py-4 rounded-xl border border-festival-gray focus:border-festival-yellow focus:outline-none text-lg"
            />
          </div>
        </div>

        {/* Liste des sociétés */}
        {filteredSocietes.length === 0 ? (
          <div className="text-center py-12">
            <Building2 className="h-16 w-16 text-gray-500 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">
              {searchTerm ? 'Aucune société ne correspond à votre recherche' : 'Aucune société de transport disponible pour le moment'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {filteredSocietes.map((societe) => (
              <Link
                key={societe.id}
                to={`/transport/societe/${societe.slug}`}
                className="bg-festival-dark rounded-xl p-6 border border-festival-gray hover:border-festival-yellow transition group"
              >
                <div className="flex items-center gap-4 mb-4">
                  {societe.logo_url ? (
                    <img 
                      src={societe.logo_url} 
                      alt={societe.nom}
                      className="w-16 h-16 rounded-full object-cover border-2 border-festival-yellow/30"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-festival-yellow/10 flex items-center justify-center">
                      <Bus className="h-8 w-8 text-festival-yellow" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-xl font-bold text-white group-hover:text-festival-yellow transition">
                      {societe.nom}
                    </h3>
                    {societe.note_moyenne > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        <Star className="h-3 w-3 text-festival-yellow fill-festival-yellow" />
                        <span className="text-festival-yellow text-sm">{societe.note_moyenne}</span>
                        <span className="text-gray-500 text-xs">({societe.total_avis} avis)</span>
                      </div>
                    )}
                  </div>
                </div>
                
                {societe.description && (
                  <p className="text-gray-400 text-sm mb-4 line-clamp-3">
                    {societe.description}
                  </p>
                )}
                
                {societe.villes_desservies && societe.villes_desservies.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {societe.villes_desservies.slice(0, 5).map((ville, idx) => (
                      <span key={idx} className="text-xs bg-festival-yellow/10 text-festival-yellow px-2 py-1 rounded-full">
                        {ville}
                      </span>
                    ))}
                    {societe.villes_desservies.length > 5 && (
                      <span className="text-xs text-gray-500">
                        +{societe.villes_desservies.length - 5}
                      </span>
                    )}
                  </div>
                )}
                
                <div className="flex items-center justify-between pt-4 border-t border-festival-gray">
                  <span className="text-festival-yellow text-sm flex items-center gap-1">
                    Voir les trajets <ArrowRight className="h-4 w-4" />
                  </span>
                  {societe.plan === 'premium' && (
                    <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-1 rounded-full">
                      Premium
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Devenir partenaire - ✅ REDIRECTION VERS LA PAGE PAIEMENT TRANSPORT */}
        <div className="max-w-2xl mx-auto mt-16 p-8 bg-festival-dark rounded-xl border border-festival-yellow/30 text-center">
          <Bus className="h-12 w-12 text-festival-yellow mx-auto mb-4" />
          <h3 className="text-xl font-bold text-white mb-2">Vous êtes une société de transport ?</h3>
          <p className="text-gray-400 mb-6">
            Rejoignez FASO TICKET et digitalisez la vente de vos billets.
          </p>
          <Link
            to="/transport/abonnement"
            className="inline-block bg-festival-yellow text-festival-black px-8 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Devenir partenaire
          </Link>
        </div>
      </div>
    </div>
  );
}