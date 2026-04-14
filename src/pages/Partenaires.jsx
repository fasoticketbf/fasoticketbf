import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Building2, Calendar, TrendingUp, Search, 
  ChevronLeft, ChevronRight, Loader, AlertCircle,
  Award, Clock, Users
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function Partenaires() {
  const [partenaires, setPartenaires] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalEvenements, setTotalEvenements] = useState(0);
  
  const PARTNERS_PER_PAGE = 12;

  useEffect(() => {
    fetchPartenaires();
  }, []);

  const fetchPartenaires = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Récupérer les partenaires depuis la table partenaires
      const { data: partenairesData, error: partenairesError } = await supabase
        .from('partenaires')
        .select('*')
        .order('created_at', { ascending: false });

      if (partenairesError) throw partenairesError;

      if (!partenairesData || partenairesData.length === 0) {
        setPartenaires([]);
        setTotalEvenements(0);
        setLoading(false);
        return;
      }

      // Pour chaque partenaire, récupérer les événements
      const partenairesAvecStats = await Promise.all(
        partenairesData.map(async (partenaire) => {
          // Vérifier que l'organisateur_id existe et n'est pas null
          if (!partenaire.organisateur_id) {
            console.warn('Partenaire sans organisateur_id:', partenaire.id);
            return {
              ...partenaire,
              nombre_evenements: partenaire.nombre_evenements || 0,
              premier_evenement: partenaire.premier_evenement,
              dernier_evenement: partenaire.dernier_evenement
            };
          }

          // Récupérer les événements de cet organisateur
          const { data: events, error: eventsError } = await supabase
            .from('evenements')
            .select('id, date_event, nom')
            .eq('organisateur_id', partenaire.organisateur_id)
            .eq('est_actif', true)
            .order('date_event', { ascending: true });

          if (eventsError) {
            console.error('Erreur chargement événements:', eventsError);
            return {
              ...partenaire,
              nombre_evenements: partenaire.nombre_evenements || 0,
              premier_evenement: partenaire.premier_evenement,
              dernier_evenement: partenaire.dernier_evenement
            };
          }

          const eventsList = events || [];
          const nombreEvenements = eventsList.length;
          const premierEvenement = eventsList.length > 0 ? eventsList[0].date_event : partenaire.premier_evenement;
          const dernierEvenement = eventsList.length > 0 ? eventsList[eventsList.length - 1].date_event : partenaire.dernier_evenement;

          // Mettre à jour la table partenaires avec les nouvelles stats
          if (nombreEvenements !== partenaire.nombre_evenements || 
              premierEvenement !== partenaire.premier_evenement || 
              dernierEvenement !== partenaire.dernier_evenement) {
            await supabase
              .from('partenaires')
              .update({
                nombre_evenements: nombreEvenements,
                premier_evenement: premierEvenement,
                dernier_evenement: dernierEvenement,
                updated_at: new Date().toISOString()
              })
              .eq('id', partenaire.id);
          }

          return {
            ...partenaire,
            nombre_evenements: nombreEvenements,
            premier_evenement: premierEvenement,
            dernier_evenement: dernierEvenement
          };
        })
      );
      
      setPartenaires(partenairesAvecStats);
      setTotalPages(Math.ceil(partenairesAvecStats.length / PARTNERS_PER_PAGE));
      
      // Calculer le total des événements de tous les partenaires
      const totalEvents = partenairesAvecStats.reduce((sum, p) => sum + (p.nombre_evenements || 0), 0);
      setTotalEvenements(totalEvents);
      
    } catch (error) {
      console.error('Erreur chargement partenaires:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Non disponible';
    try {
      return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
    } catch {
      return 'Date invalide';
    }
  };

  const formatDatePartenaire = (date) => {
    if (!date) return 'Date inconnue';
    try {
      return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
    } catch {
      return 'Date inconnue';
    }
  };

  const filteredPartenaires = partenaires.filter(partenaire => {
    if (!searchTerm) return true;
    return partenaire.nom_structure?.toLowerCase().includes(searchTerm.toLowerCase());
  });

  const displayedPartenaires = filteredPartenaires.slice(
    currentPage * PARTNERS_PER_PAGE,
    (currentPage + 1) * PARTNERS_PER_PAGE
  );

  const nextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
    }
  };

  const prevPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement des partenaires...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 text-center">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md mx-auto">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Erreur de chargement</h2>
            <p className="text-gray-400 mb-4">{error}</p>
            <button
              onClick={fetchPartenaires}
              className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4">
        {/* En-tête */}
        <div className="text-center mb-12">
          <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
            <Building2 className="h-8 w-8 text-festival-yellow" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Nos <span className="text-festival-yellow">Partenaires</span>
          </h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Découvrez les structures qui nous font confiance pour la billetterie de leurs événements
          </p>
        </div>

        {/* Statistiques */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12 max-w-2xl mx-auto">
          <div className="bg-festival-dark rounded-xl p-6 text-center border border-festival-gray">
            <Users className="h-8 w-8 text-festival-yellow mx-auto mb-3" />
            <p className="text-3xl font-bold text-white">{partenaires.length}</p>
            <p className="text-gray-400 text-sm">Partenaires</p>
          </div>
          <div className="bg-festival-dark rounded-xl p-6 text-center border border-festival-gray">
            <Calendar className="h-8 w-8 text-festival-yellow mx-auto mb-3" />
            <p className="text-3xl font-bold text-white">{totalEvenements}</p>
            <p className="text-gray-400 text-sm">Événements organisés</p>
          </div>
        </div>

        {/* Barre de recherche */}
        <div className="max-w-md mx-auto mb-10">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
            <input
              type="text"
              placeholder="Rechercher un partenaire..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(0);
              }}
              className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition"
            />
          </div>
        </div>

        {/* Liste des partenaires */}
        {filteredPartenaires.length === 0 ? (
          <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
            <Building2 className="h-16 w-16 text-gray-500 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">
              {searchTerm ? 'Aucun partenaire ne correspond à votre recherche' : 'Aucun partenaire pour le moment'}
            </p>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="mt-4 text-festival-yellow hover:underline"
              >
                Effacer la recherche
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {displayedPartenaires.map((partenaire) => (
                <div
                  key={partenaire.id}
                  className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray hover:border-festival-yellow transition group"
                >
                  <div className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 rounded-full bg-festival-yellow/10 flex items-center justify-center group-hover:bg-festival-yellow/20 transition">
                        <span className="text-xl text-festival-yellow font-bold">
                          {partenaire.nom_structure?.charAt(0) || '?'}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-lg line-clamp-1">
                          {partenaire.nom_structure}
                        </h3>
                        <p className="text-xs text-gray-500">
                          Partenaire depuis {formatDatePartenaire(partenaire.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-festival-gray">
                      <div className="flex items-center gap-2 text-gray-400">
                        <Calendar className="h-4 w-4 text-festival-yellow" />
                        <span className="text-sm">
                          {partenaire.nombre_evenements || 0} événement{partenaire.nombre_evenements !== 1 ? 's' : ''} organisé{partenaire.nombre_evenements !== 1 ? 's' : ''}
                        </span>
                      </div>
                      
                      {partenaire.premier_evenement ? (
                        <div className="flex items-center gap-2 text-gray-400">
                          <TrendingUp className="h-4 w-4 text-festival-yellow" />
                          <span className="text-sm">
                            Premier événement : {formatDate(partenaire.premier_evenement)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-gray-500">
                          <TrendingUp className="h-4 w-4 text-gray-500" />
                          <span className="text-sm italic">Aucun événement pour le moment</span>
                        </div>
                      )}
                      
                      {partenaire.dernier_evenement && partenaire.dernier_evenement !== partenaire.premier_evenement ? (
                        <div className="flex items-center gap-2 text-gray-400">
                          <Clock className="h-4 w-4 text-festival-yellow" />
                          <span className="text-sm">
                            Dernier événement : {formatDate(partenaire.dernier_evenement)}
                          </span>
                        </div>
                      ) : partenaire.premier_evenement && (
                        <div className="flex items-center gap-2 text-gray-500">
                          <Clock className="h-4 w-4 text-gray-500" />
                          <span className="text-sm italic">Un seul événement à ce jour</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-4 mt-8">
                <button
                  onClick={prevPage}
                  disabled={currentPage === 0}
                  className={`p-2 rounded-lg transition ${
                    currentPage === 0
                      ? 'bg-festival-gray/30 text-gray-600 cursor-not-allowed'
                      : 'bg-festival-gray text-gray-300 hover:bg-festival-yellow/20 hover:text-festival-yellow'
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <span className="text-sm text-gray-400">
                  Page {currentPage + 1} / {totalPages}
                </span>
                <button
                  onClick={nextPage}
                  disabled={currentPage === totalPages - 1}
                  className={`p-2 rounded-lg transition ${
                    currentPage === totalPages - 1
                      ? 'bg-festival-gray/30 text-gray-600 cursor-not-allowed'
                      : 'bg-festival-gray text-gray-300 hover:bg-festival-yellow/20 hover:text-festival-yellow'
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </>
        )}

        {/* Bouton retour */}
        <div className="text-center mt-12">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition"
          >
            ← Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}