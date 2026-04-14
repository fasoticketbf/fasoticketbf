import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { 
  Loader, AlertCircle, Star, MapPin, Clock, Calendar, 
  Bus, Phone, Mail, Globe, ArrowLeft, Ticket, Building2,
  MessageCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function TransportSociete() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [societe, setSociete] = useState(null);
  const [trajets, setTrajets] = useState([]);
  const [avis, setAvis] = useState([]);
  const [selectedTrajet, setSelectedTrajet] = useState(null);
  const [horaires, setHoraires] = useState([]);
  const [loadingHoraires, setLoadingHoraires] = useState(false);

  useEffect(() => {
    if (slug) {
      fetchSociete();
      fetchAvis();
    }
  }, [slug]);

  const fetchSociete = async () => {
    try {
      setLoading(true);
      
      const { data: societeData, error: societeError } = await supabase
        .from('transport_societes')
        .select('*')
        .eq('slug', slug)
        .eq('est_actif', true)
        .single();
      
      if (societeError) throw societeError;
      setSociete(societeData);
      
      const { data: trajetsData, error: trajetsError } = await supabase
        .from('transport_trajets')
        .select('*')
        .eq('societe_id', societeData.id)
        .eq('est_actif', true)
        .order('ville_depart', { ascending: true });
      
      if (trajetsError) throw trajetsError;
      setTrajets(trajetsData || []);
      
    } catch (error) {
      console.error('Erreur chargement société:', error);
      toast.error('Société non trouvée');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvis = async () => {
    try {
      const { data, error } = await supabase
        .from('transport_avis_societe')
        .select('*')
        .eq('societe_id', (await supabase.from('transport_societes').select('id').eq('slug', slug).single()).data?.id)
        .eq('est_approuve', true)
        .order('created_at', { ascending: false })
        .limit(5);
      
      if (error) throw error;
      setAvis(data || []);
    } catch (error) {
      console.error('Erreur chargement avis:', error);
    }
  };

  const handleSelectTrajet = async (trajet) => {
    setSelectedTrajet(trajet);
    setLoadingHoraires(true);
    
    try {
      const { data, error } = await supabase
        .from('transport_horaires')
        .select('*')
        .eq('trajet_id', trajet.id)
        .eq('est_actif', true)
        .order('heure_depart', { ascending: true });
      
      if (error) throw error;
      setHoraires(data || []);
    } catch (error) {
      console.error('Erreur chargement horaires:', error);
    } finally {
      setLoadingHoraires(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (!societe) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Société non trouvée</h2>
          <Link to="/transport" className="text-festival-yellow hover:underline">
            Retour à la liste des sociétés
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Retour */}
        <Link to="/transport" className="inline-flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-6">
          <ArrowLeft className="h-5 w-5" />
          Retour aux sociétés
        </Link>

        {/* Message d'information */}
        <div className="mb-6">
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
              <div className="text-sm text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">🚧 Réservation en cours de développement</p>
                <p className="text-xs">
                  La réservation en ligne sera disponible très prochainement.
                  Vous pouvez consulter les trajets et horaires disponibles.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* En-tête société */}
        <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
          <div className="flex flex-col md:flex-row items-start gap-6">
            {societe.logo_url ? (
              <img 
                src={societe.logo_url} 
                alt={societe.nom}
                className="w-24 h-24 rounded-full object-cover border-2 border-festival-yellow"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-festival-yellow/10 flex items-center justify-center">
                <Bus className="h-12 w-12 text-festival-yellow" />
              </div>
            )}
            
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-white">{societe.nom}</h1>
                {societe.plan === 'premium' && (
                  <span className="bg-purple-500/20 text-purple-400 px-3 py-1 rounded-full text-xs font-bold">
                    Premium
                  </span>
                )}
              </div>
              
              {societe.note_moyenne > 0 && (
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={`h-4 w-4 ${i < Math.round(societe.note_moyenne) ? 'text-festival-yellow fill-festival-yellow' : 'text-gray-500'}`} />
                    ))}
                  </div>
                  <span className="text-festival-yellow font-bold">{societe.note_moyenne}</span>
                  <span className="text-gray-400 text-sm">({societe.total_avis} avis)</span>
                </div>
              )}
              
              {societe.description && (
                <p className="text-gray-400 mb-4">{societe.description}</p>
              )}
              
              <div className="flex flex-wrap gap-4 text-sm">
                {societe.telephone && (
                  <a href={`tel:${societe.telephone}`} className="text-gray-400 hover:text-festival-yellow flex items-center gap-1">
                    <Phone className="h-4 w-4" /> {societe.telephone}
                  </a>
                )}
                {societe.email && (
                  <a href={`mailto:${societe.email}`} className="text-gray-400 hover:text-festival-yellow flex items-center gap-1">
                    <Mail className="h-4 w-4" /> {societe.email}
                  </a>
                )}
                {societe.site_web && (
                  <a href={societe.site_web} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-festival-yellow flex items-center gap-1">
                    <Globe className="h-4 w-4" /> Site web
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Trajets et Horaires */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Liste des trajets */}
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <MapPin className="h-5 w-5 text-festival-yellow" />
              Trajets disponibles
            </h2>
            
            {trajets.length === 0 ? (
              <p className="text-gray-500 text-center py-8">Aucun trajet disponible</p>
            ) : (
              <div className="space-y-3">
                {trajets.map((trajet) => (
                  <button
                    key={trajet.id}
                    onClick={() => handleSelectTrajet(trajet)}
                    className={`w-full text-left p-4 rounded-lg border transition ${
                      selectedTrajet?.id === trajet.id
                        ? 'bg-festival-yellow/10 border-festival-yellow'
                        : 'bg-festival-black border-festival-gray hover:border-festival-yellow/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-white font-medium">{trajet.ville_depart}</span>
                        <ArrowLeft className="h-4 w-4 text-festival-yellow rotate-180" />
                        <span className="text-white font-medium">{trajet.ville_arrivee}</span>
                      </div>
                      <span className="text-festival-yellow font-bold">{trajet.prix?.toLocaleString()} FCFA</span>
                    </div>
                    {trajet.duree_estimee && (
                      <p className="text-xs text-gray-500 mt-1">Durée : {trajet.duree_estimee}</p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Horaires du trajet sélectionné */}
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-festival-yellow" />
              {selectedTrajet 
                ? `Horaires - ${selectedTrajet.ville_depart} → ${selectedTrajet.ville_arrivee}`
                : 'Sélectionnez un trajet'}
            </h2>
            
            {!selectedTrajet ? (
              <p className="text-gray-500 text-center py-8">Cliquez sur un trajet pour voir les horaires</p>
            ) : loadingHoraires ? (
              <div className="flex justify-center py-8">
                <Loader className="h-6 w-6 text-festival-yellow animate-spin" />
              </div>
            ) : horaires.length === 0 ? (
              <p className="text-gray-500 text-center py-8">Aucun horaire disponible</p>
            ) : (
              <div className="space-y-2">
                {horaires.map((horaire) => (
                  <div key={horaire.id} className="flex items-center justify-between p-3 bg-festival-black rounded-lg">
                    <div className="flex items-center gap-4">
                      <span className="text-white font-bold text-lg">{horaire.heure_depart.slice(0, 5)}</span>
                      <span className="text-gray-400 text-sm">
                        {horaire.stock} place{horaire.stock > 1 ? 's' : ''}
                      </span>
                    </div>
                    <button
                      disabled
                      className="px-4 py-2 bg-gray-600 text-gray-400 rounded-lg text-sm cursor-not-allowed"
                    >
                      Bientôt disponible
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Avis */}
        {avis.length > 0 && (
          <div className="mt-8 bg-festival-dark rounded-xl p-6 border border-festival-gray">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <MessageCircle className="h-5 w-5 text-festival-yellow" />
              Avis des voyageurs
            </h2>
            
            <div className="space-y-4">
              {avis.map((a) => (
                <div key={a.id} className="bg-festival-black rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-white font-medium">{a.client_nom}</span>
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className={`h-3 w-3 ${i < a.note ? 'text-festival-yellow fill-festival-yellow' : 'text-gray-500'}`} />
                      ))}
                    </div>
                  </div>
                  {a.commentaire && (
                    <p className="text-gray-400 text-sm">{a.commentaire}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}