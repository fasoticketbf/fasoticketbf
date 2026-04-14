import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Calendar, MapPin, Search, Filter, 
  Crown, Sparkles, Building2, Sofa, Ticket,
  Gift, Clock, CalendarClock
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

export default function Boutique() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLieu, setFilterLieu] = useState('');
  const [filterType, setFilterType] = useState('');

  useEffect(() => {
    fetchEvenements();
  }, []);

  const fetchEvenements = async () => {
    try {
      setLoading(true);
      
      const now = new Date().toISOString();
      
      // Récupérer TOUS les événements actifs à venir
      const { data: events, error: eventsError } = await supabase
        .from('evenements')
        .select(`
          *,
          profiles:organisateur_id (
            nom_structure,
            num_orange,
            nom_paiement,
            est_actif,
            plan_id
          )
        `)
        .eq('est_actif', true)
        .gte('date_event', now)
        .eq('profiles.est_actif', true)
        .order('date_event', { ascending: true });

      if (eventsError) throw eventsError;

      if (!events || events.length === 0) {
        setEvenements([]);
        setLoading(false);
        return;
      }

      // Récupérer les plans pour connaître visible_a_la_boutique
      const { data: plans, error: plansError } = await supabase
        .from('plans')
        .select('id, visible_a_la_boutique, visible_a_la_une, nom');

      if (plansError) {
        console.error('Erreur chargement plans:', plansError);
      }

      const plansMap = new Map();
      if (plans) {
        plans.forEach(plan => {
          plansMap.set(plan.id, {
            visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
            visible_a_la_une: plan.visible_a_la_une || false,
            nom: plan.nom
          });
        });
      }

      // Filtrer les événements : uniquement ceux dont le plan a visible_a_la_boutique = true
      const boutiqueEvents = events.filter(event => {
        const planId = event.profiles?.plan_id;
        const plan = plansMap.get(planId);
        if (!plan) return true;
        return plan.visible_a_la_boutique === true;
      });

      console.log(`📊 ${events.length} événements trouvés, ${boutiqueEvents.length} avec visible_a_la_boutique=true`);

      // Récupérer les types de tickets pour chaque événement
      const eventsWithTypes = await Promise.all(
        boutiqueEvents.map(async (event) => {
          const { data: types, error: typesError } = await supabase
            .from('ticket_types')
            .select('*')
            .eq('evenement_id', event.id)
            .order('prix', { ascending: true });

          if (typesError) throw typesError;

          const plan = plansMap.get(event.profiles?.plan_id);
          
          return {
            ...event,
            ticketTypes: types || [],
            prixMin: types?.length > 0 ? Math.min(...types.map(t => t.prix)) : 0,
            prixMax: types?.length > 0 ? Math.max(...types.map(t => t.prix)) : 0,
            stockTotal: types?.reduce((sum, t) => sum + t.stock, 0) || 0,
            typesDisponibles: types?.filter(t => t.stock > 0).length || 0,
            isPremium: plan?.nom === 'Premium' || false,
            planNom: plan?.nom || 'Basique'
          };
        })
      );

      setEvenements(eventsWithTypes);
    } catch (error) {
      toast.error('Erreur lors du chargement des événements');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getIconeForCategorie = (categorie) => {
    switch(categorie) {
      case 'simple': return <Ticket className="h-3 w-3" />;
      case 'vip': return <Crown className="h-3 w-3" />;
      case 'vvip': return <Sparkles className="h-3 w-3" />;
      case 'stand': return <Building2 className="h-3 w-3" />;
      case 'salon': return <Sofa className="h-3 w-3" />;
      default: return <Ticket className="h-3 w-3" />;
    }
  };

  const formatDate = (date) => {
    return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
  };

  const evenementsFiltres = evenements.filter(event => {
    const matchesSearch = event.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         event.profiles?.nom_structure?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLieu = !filterLieu || event.lieu === filterLieu;
    
    let matchesType = true;
    if (filterType) {
      matchesType = event.ticketTypes?.some(t => t.categorie === filterType && t.stock > 0);
    }
    
    return matchesSearch && matchesLieu && matchesType;
  });

  const lieux = [...new Set(evenements.map(e => e.lieu))];
  const typesDisponibles = ['simple', 'vip', 'vvip', 'stand', 'salon'];

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-festival-yellow border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            <span className="text-festival-yellow">🎫</span> Billetterie
          </h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            Choisissez votre événement et le type de ticket qui vous convient
          </p>
          
          {/* Lien vers la réservation */}
          <div className="mt-4">
            <Link
              to="/reservation/inscription"
              className="inline-flex items-center gap-2 text-festival-yellow hover:text-yellow-400 transition text-sm bg-festival-yellow/10 px-4 py-2 rounded-full"
            >
              <CalendarClock className="h-4 w-4" />
              Vous voulez réserver un ticket ? Cliquez ici
            </Link>
          </div>
        </div>

        <div className="max-w-6xl mx-auto mb-12">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
              <input
                type="text"
                placeholder="Rechercher un événement ou une structure..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition"
              />
            </div>
            
            {lieux.length > 0 && (
              <div className="relative md:w-48">
                <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <select
                  value={filterLieu}
                  onChange={(e) => setFilterLieu(e.target.value)}
                  className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition appearance-none"
                >
                  <option value="">Tous les lieux</option>
                  {lieux.map(lieu => (
                    <option key={lieu} value={lieu}>{lieu}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="relative md:w-48">
              <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition appearance-none"
              >
                <option value="">Tous les types</option>
                {typesDisponibles.map(type => (
                  <option key={type} value={type}>
                    {type === 'simple' ? 'Standard' :
                     type === 'vip' ? 'VIP' :
                     type === 'vvip' ? 'VVIP' :
                     type === 'stand' ? 'Stand' : 'Salon'}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {evenementsFiltres.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">
              {evenements.length === 0 
                ? "Aucun événement disponible pour le moment. Revenez plus tard !"
                : "Aucun événement ne correspond à votre recherche"}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {evenementsFiltres.map((event) => (
              <div
                key={event.id}
                className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray hover:border-festival-yellow transition group"
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={event.affiche_url}
                    alt={event.nom}
                    className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                  />
                  
                  {event.planNom !== 'Basique' && (
                    <div className="absolute top-4 left-4 bg-festival-yellow/90 text-festival-black px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                      <Crown className="h-3 w-3" /> {event.planNom}
                    </div>
                  )}
                  
                  {event.stockTotal > 0 ? (
                    event.stockTotal <= 10 ? (
                      <div className="absolute top-4 right-4 bg-festival-red text-white px-3 py-1 rounded-full text-sm font-bold">
                        Plus que {event.stockTotal} places !
                      </div>
                    ) : null
                  ) : (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                      <span className="bg-festival-red text-white px-4 py-2 rounded-full font-bold">
                        COMPLET
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-6">
                  <h3 className="text-xl font-bold text-white mb-2">
                    {event.nom}
                  </h3>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center gap-2 text-gray-400">
                      <Calendar className="h-4 w-4 text-festival-yellow" />
                      <span className="text-sm">{formatDate(event.date_event)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-gray-400">
                      <MapPin className="h-4 w-4 text-festival-yellow" />
                      <span className="text-sm">{event.lieu}</span>
                    </div>
                  </div>

                  {event.ticketTypes && event.ticketTypes.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs text-gray-500 mb-2">Types disponibles :</p>
                      <div className="flex flex-wrap gap-2">
                        {event.ticketTypes.map((type) => (
                          <div
                            key={type.id}
                            className={`px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                              type.stock > 0 ? 'bg-festival-yellow/20 text-festival-yellow' : 'bg-gray-700 text-gray-500'
                            }`}
                            style={type.stock > 0 ? { borderLeft: `2px solid ${type.badge_couleur}` } : {}}
                          >
                            {getIconeForCategorie(type.categorie)}
                            <span>{type.nom}</span>
                            {type.stock <= 5 && type.stock > 0 && (
                              <span className="ml-1 text-festival-red">({type.stock})</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-festival-gray">
                    <div>
                      {event.prixMin === event.prixMax ? (
                        <span className="text-2xl font-bold text-festival-yellow">
                          {event.prixMin.toLocaleString()} FCFA
                        </span>
                      ) : (
                        <div>
                          <span className="text-sm text-gray-400">À partir de</span>
                          <span className="text-2xl font-bold text-festival-yellow block">
                            {event.prixMin.toLocaleString()} FCFA
                          </span>
                        </div>
                      )}
                    </div>
                    <Link
                      to={`/ticket/${event.id}`}
                      className={`px-4 py-2 rounded-lg font-bold transition ${
                        event.stockTotal > 0
                          ? 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
                          : 'bg-gray-600 text-gray-300 cursor-not-allowed'
                      }`}
                      onClick={(e) => event.stockTotal === 0 && e.preventDefault()}
                    >
                      {event.stockTotal > 0 ? 'Voir' : 'Complet'}
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}