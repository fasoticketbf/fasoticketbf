import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Calendar, MapPin, Ticket, Users, Crown, Sparkles, Building2, Sofa, 
  Loader, Star, Facebook, MessageCircle, Phone, Mail, Gift, Clock,
  Award, ChevronLeft, ChevronRight, AlertCircle, ShoppingBag, LayoutGrid,
  CalendarClock, Truck, Bus, ArrowRight
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import AvisForm from '../components/AvisForm';
import AvisList from '../components/AvisList';
import CodeRedeemModal from '../components/CodeRedeemModal';
import { useTheme } from '../hooks/useTheme';
import { isTransportActive, getTransportConfig } from '../lib/supabase';

export default function Accueil() {
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    totalEvenements: 0,
    totalEvenementsBoutique: 0,
    totalEvenementsTotal: 0,
    totalOrganisateurs: 0,
    totalVentes: 0
  });
  const [partenaires, setPartenaires] = useState([]);
  const [sponsors, setSponsors] = useState([]);
  const [loadingPartenaires, setLoadingPartenaires] = useState(true);
  const [loadingSponsors, setLoadingSponsors] = useState(true);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [avisRefreshTrigger, setAvisRefreshTrigger] = useState(0);
  const [currentSponsorPage, setCurrentSponsorPage] = useState(0);
  
  // États pour le module Transport
  const [transportActive, setTransportActive] = useState(false);
  const [transportConfig, setTransportConfig] = useState(null);
  const [societesTransport, setSocietesTransport] = useState([]);
  const [loadingSocietes, setLoadingSocietes] = useState(false);
  
  const { theme, loading: themeLoading } = useTheme();
  const mountedRef = useRef(true);
  const SPONSORS_PER_PAGE = 8;

  useEffect(() => {
    mountedRef.current = true;
    fetchEvenements();
    fetchStats();
    fetchPartenaires();
    fetchSponsors();
    checkTransportModule();
    
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkTransportModule = async () => {
    try {
      const active = await isTransportActive();
      if (mountedRef.current) {
        setTransportActive(active);
        if (active) {
          const config = await getTransportConfig();
          setTransportConfig(config);
          fetchSocietesTransport();
        }
      }
    } catch (error) {
      console.error('Erreur vérification transport:', error);
    }
  };

  const fetchSocietesTransport = async () => {
    try {
      setLoadingSocietes(true);
      const { data, error } = await supabase
        .from('transport_societes')
        .select('*')
        .eq('est_actif', true)
        .order('nom', { ascending: true })
        .limit(6);
      
      if (error) throw error;
      if (mountedRef.current) setSocietesTransport(data || []);
    } catch (error) {
      console.error('Erreur chargement sociétés transport:', error);
    } finally {
      if (mountedRef.current) setLoadingSocietes(false);
    }
  };

  const fetchEvenements = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('📡 Chargement des événements...');
      
      const now = new Date().toISOString();
      
      const { data: events, error: eventsError } = await supabase
        .from('evenements')
        .select(`
          *,
          profiles:organisateur_id (
            nom_structure,
            num_orange,
            nom_paiement,
            role,
            plan_id
          )
        `)
        .eq('est_actif', true)
        .gte('date_event', now)
        .order('date_event', { ascending: true })
        .limit(12);

      if (eventsError) throw eventsError;

      if (!events || events.length === 0) {
        if (mountedRef.current) setEvenements([]);
        setLoading(false);
        return;
      }

      const { data: plans, error: plansError } = await supabase
        .from('plans')
        .select('id, visible_a_la_une, visible_a_la_boutique, nom');

      if (plansError) {
        console.error('Erreur chargement plans:', plansError);
      }

      const plansMap = new Map();
      if (plans) {
        plans.forEach(plan => {
          plansMap.set(plan.id, {
            visible_a_la_une: plan.visible_a_la_une || false,
            visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
            nom: plan.nom
          });
        });
      }

      const featuredEvents = events.filter(event => {
        const planId = event.profiles?.plan_id;
        const plan = plansMap.get(planId);
        if (!plan) return false;
        return plan.visible_a_la_une === true;
      });

      console.log(`📊 ${events.length} événements trouvés, ${featuredEvents.length} avec visible_a_la_une=true`);

      const eventsWithTypes = await Promise.all(
        featuredEvents.map(async (event) => {
          try {
            const { data: types, error: typesError } = await supabase
              .from('ticket_types')
              .select('*')
              .eq('evenement_id', event.id)
              .order('prix', { ascending: true });

            if (typesError) throw typesError;
            
            return {
              ...event,
              ticketTypes: types || [],
              prixMin: types?.length > 0 ? Math.min(...types.map(t => t.prix)) : 0,
              stockTotal: types?.reduce((sum, t) => sum + (t.stock || 0), 0) || 0,
              typesCount: types?.length || 0
            };
          } catch (err) {
            console.error(`❌ Exception pour ${event.id}:`, err);
            return {
              ...event,
              ticketTypes: [],
              prixMin: 0,
              stockTotal: 0,
              typesCount: 0
            };
          }
        })
      );

      if (mountedRef.current) {
        setEvenements(eventsWithTypes);
      }
      
    } catch (error) {
      console.error('❌ Erreur chargement événements:', error);
      if (mountedRef.current) {
        setError(error.message);
        toast.error('Erreur lors du chargement des événements');
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  const fetchStats = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      
      const { data: plans } = await supabase
        .from('plans')
        .select('id, visible_a_la_une, visible_a_la_boutique, nom');

      const plansMap = new Map();
      if (plans) {
        plans.forEach(plan => {
          plansMap.set(plan.id, {
            visible_a_la_une: plan.visible_a_la_une || false,
            visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
            nom: plan.nom
          });
        });
      }

      const { count: orgCount, error: orgError } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('role', 'organisateur');

      if (orgError) console.error('Erreur count organisateurs:', orgError);

      const { data: allEvents, error: eventsError } = await supabase
        .from('evenements')
        .select('id, organisateur_id, profiles!inner(plan_id)')
        .eq('est_actif', true)
        .gte('date_event', now);

      if (eventsError) {
        console.error('Erreur count events:', eventsError);
      }

      const totalEventsCount = allEvents?.length || 0;

      const featuredEventsCount = allEvents?.filter(event => {
        const planId = event.profiles?.plan_id;
        const plan = plansMap.get(planId);
        return plan?.visible_a_la_une === true;
      }).length || 0;

      const boutiqueEventsCount = allEvents?.filter(event => {
        const planId = event.profiles?.plan_id;
        const plan = plansMap.get(planId);
        return plan?.visible_a_la_boutique === true;
      }).length || 0;

      const { count: ventesCount, error: ventesError } = await supabase
        .from('ventes')
        .select('*', { count: 'exact', head: true });

      if (ventesError) console.error('Erreur count ventes:', ventesError);

      if (mountedRef.current) {
        setStats({
          totalEvenements: featuredEventsCount,
          totalEvenementsBoutique: boutiqueEventsCount,
          totalEvenementsTotal: totalEventsCount,
          totalOrganisateurs: orgCount || 0,
          totalVentes: ventesCount || 0
        });
      }
    } catch (error) {
      console.error('Erreur stats:', error);
    }
  }, []);

  const fetchPartenaires = useCallback(async () => {
    try {
      setLoadingPartenaires(true);
      
      const { data, error } = await supabase
        .from('partenaires')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      if (mountedRef.current) {
        setPartenaires(data || []);
      }
    } catch (error) {
      console.error('Erreur chargement partenaires:', error);
    } finally {
      if (mountedRef.current) setLoadingPartenaires(false);
    }
  }, []);

  const fetchSponsors = useCallback(async () => {
    try {
      setLoadingSponsors(true);
      
      const { data, error } = await supabase
        .from('sponsors')
        .select('*')
        .eq('est_actif', true)
        .order('ordre', { ascending: true });

      if (error) throw error;
      
      if (mountedRef.current) {
        setSponsors(data || []);
      }
    } catch (error) {
      console.error('Erreur chargement sponsors:', error);
    } finally {
      if (mountedRef.current) setLoadingSponsors(false);
    }
  }, []);

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd MMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const formatFullDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const getIconeForCategorie = (categorie) => {
    switch(categorie) {
      case 'vip': return <Crown className="h-3 w-3" />;
      case 'vvip': return <Sparkles className="h-3 w-3" />;
      case 'stand': return <Building2 className="h-3 w-3" />;
      case 'salon': return <Sofa className="h-3 w-3" />;
      default: return <Ticket className="h-3 w-3" />;
    }
  };

  const handleWhatsAppClickJaune = () => {
    window.location.href = 'https://wa.me/22601765372';
  };

  const handleWhatsAppClickBlanc = () => {
    window.location.href = 'https://wa.me/22607396519';
  };

  const handleFacebookClick = () => {
    window.open('https://www.facebook.com/profile.php?id=61577649962184', '_blank');
  };

  const handleAvisSubmitted = () => {
    setAvisRefreshTrigger(prev => prev + 1);
  };

  const totalSponsorPages = Math.ceil(sponsors.length / SPONSORS_PER_PAGE);
  
  const currentSponsors = sponsors.slice(
    currentSponsorPage * SPONSORS_PER_PAGE,
    (currentSponsorPage + 1) * SPONSORS_PER_PAGE
  );

  const nextSponsorPage = () => {
    if (currentSponsorPage < totalSponsorPages - 1) {
      setCurrentSponsorPage(currentSponsorPage + 1);
    }
  };

  const prevSponsorPage = () => {
    if (currentSponsorPage > 0) {
      setCurrentSponsorPage(currentSponsorPage - 1);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement des événements...</p>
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
              onClick={fetchEvenements}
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
    <div className="min-h-screen bg-festival-black">
      {/* Section Héro */}
      <section className="relative bg-festival-black py-20 overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-10 left-10 w-32 h-32 bg-festival-yellow rounded-full blur-3xl"></div>
          <div className="absolute bottom-10 right-10 w-32 h-32 bg-festival-red rounded-full blur-3xl"></div>
        </div>

        <div className="container mx-auto px-4 relative z-10">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-block bg-festival-red/20 text-festival-red px-4 py-2 rounded-full mb-6">
              <span className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Billetterie en ligne
              </span>
            </div>
            
            <h1 className="text-5xl md:text-7xl font-bold mb-6">
              <span className="text-white">FASO</span>
              <span className="text-festival-yellow">TICKET</span>
            </h1>
            
            <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
              La billetterie simple et sécurisée pour vos événements au Burkina Faso. 
              Paiement mobile, tickets numériques, scan à l'entrée.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center flex-wrap">
              <Link
                to="/boutique"
                className="bg-festival-yellow text-festival-black px-8 py-4 rounded-lg font-bold text-lg hover:bg-yellow-400 transition transform hover:scale-105"
              >
                Acheter un ticket
              </Link>
              
              <Link
                to="/reservation/inscription"
                className="bg-festival-dark text-festival-yellow px-8 py-4 rounded-lg font-bold text-lg border-2 border-festival-yellow hover:bg-festival-yellow hover:text-festival-black transition transform hover:scale-105 flex items-center gap-2 justify-center"
              >
                <CalendarClock className="h-5 w-5" />
                Réserver un ticket
              </Link>
              
              {transportActive && (
                <Link
                  to="/transport"
                  className="bg-festival-dark text-festival-yellow px-8 py-4 rounded-lg font-bold text-lg border-2 border-festival-yellow hover:bg-festival-yellow hover:text-festival-black transition transform hover:scale-105 flex items-center gap-2 justify-center"
                >
                  <Truck className="h-5 w-5" />
                  Transport interurbain
                </Link>
              )}
              
              <button
                onClick={() => setShowRedeemModal(true)}
                className="border-2 border-festival-yellow text-festival-yellow px-8 py-4 rounded-lg font-bold text-lg hover:bg-festival-yellow/10 transition flex items-center gap-2 justify-center"
              >
                <Award className="h-5 w-5" />
                Récupérer mon badge/ticket
              </button>
              <Link
                to="/paiement"
                className="bg-festival-yellow text-festival-black px-8 py-4 rounded-lg font-bold text-lg hover:bg-yellow-400 transition transform hover:scale-105"
              >
                🚀 Devenir organisateur
              </Link>
              <Link
                to="/login"
                className="border-2 border-festival-yellow text-festival-yellow px-8 py-4 rounded-lg font-bold text-lg hover:bg-festival-yellow/10 transition"
              >
                Espace organisateur
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section Statistiques */}
      <section className="bg-festival-dark py-12">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 lg:gap-8">
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold text-festival-yellow mb-2">{stats.totalEvenements}</div>
              <div className="text-gray-400 text-sm">À la une</div>
            </div>
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold text-festival-yellow mb-2">{stats.totalEvenementsBoutique}</div>
              <div className="text-gray-400 text-sm">En boutique</div>
            </div>
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold text-festival-yellow mb-2">{stats.totalEvenementsTotal}</div>
              <div className="text-gray-400 text-sm">Total événements</div>
            </div>
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold text-festival-yellow mb-2">{stats.totalOrganisateurs}</div>
              <div className="text-gray-400 text-sm">Organisateurs</div>
            </div>
            <div className="text-center">
              <div className="text-3xl lg:text-4xl font-bold text-festival-yellow mb-2">{stats.totalVentes}</div>
              <div className="text-gray-400 text-sm">Tickets vendus</div>
            </div>
          </div>
        </div>
      </section>

      {/* Section Transport (conditionnelle) */}
      {transportActive && societesTransport.length > 0 && (
        <section className="bg-festival-black py-16">
          <div className="container mx-auto px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                <span className="text-festival-yellow">🚍</span> Transport interurbain
              </h2>
              <p className="text-gray-400 max-w-2xl mx-auto">
                {transportConfig?.slogan || 'Voyagez en toute simplicité avec FASO TICKET'}
              </p>
            </div>

            {loadingSocietes ? (
              <div className="flex justify-center py-8">
                <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
                  {societesTransport.map((societe) => (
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
                        <p className="text-gray-400 text-sm mb-4 line-clamp-2">
                          {societe.description}
                        </p>
                      )}
                      
                      {societe.villes_desservies && societe.villes_desservies.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4">
                          {societe.villes_desservies.slice(0, 3).map((ville, idx) => (
                            <span key={idx} className="text-xs bg-festival-yellow/10 text-festival-yellow px-2 py-1 rounded-full">
                              {ville}
                            </span>
                          ))}
                          {societe.villes_desservies.length > 3 && (
                            <span className="text-xs text-gray-500">
                              +{societe.villes_desservies.length - 3}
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
                
                <div className="text-center mt-8">
                  <Link
                    to="/transport"
                    className="inline-block border-2 border-festival-yellow text-festival-yellow px-6 py-3 rounded-lg font-bold hover:bg-festival-yellow/10 transition"
                  >
                    Voir toutes les sociétés de transport
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Section Événements à la une */}
      <section className="bg-festival-black py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-white mb-4">
            Événements <span className="text-festival-yellow">à la une</span>
          </h2>
          <p className="text-center text-gray-400 mb-12 max-w-2xl mx-auto">
            Découvrez les événements mis en avant par nos partenaires
          </p>

          {evenements.length === 0 ? (
            <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
              <Calendar className="h-16 w-16 text-gray-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Aucun événement à la une pour le moment</h3>
              <p className="text-gray-400">
                Revenez plus tard pour découvrir nos prochains événements
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {evenements.map((event) => (
                <div
                  key={event.id}
                  className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray hover:border-festival-yellow transition group"
                >
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={event.affiche_url}
                      alt={event.nom}
                      className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://via.placeholder.com/400x200?text=FASO+TICKET';
                      }}
                    />
                    
                    {event.typesCount > 1 && (
                      <div className="absolute top-4 left-4 bg-festival-yellow text-festival-black px-3 py-1 rounded-full text-xs font-bold">
                        {event.typesCount} formules
                      </div>
                    )}
                    
                    {event.stockTotal <= 10 && event.stockTotal > 0 && (
                      <div className="absolute top-4 right-4 bg-festival-red text-white px-3 py-1 rounded-full text-sm font-bold">
                        Plus que {event.stockTotal} places !
                      </div>
                    )}
                    {event.stockTotal === 0 && (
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
                        <span className="text-sm">{formatFullDate(event.date_event)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400">
                        <MapPin className="h-4 w-4 text-festival-yellow" />
                        <span className="text-sm">{event.lieu}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400">
                        <Users className="h-4 w-4 text-festival-yellow" />
                        <span className="text-sm">{event.profiles?.nom_structure || 'Organisateur'}</span>
                      </div>
                    </div>

                    {event.ticketTypes && event.ticketTypes.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-4">
                        {event.ticketTypes.slice(0, 3).map((type) => (
                          <div
                            key={type.id}
                            className="flex items-center gap-1 px-2 py-1 rounded-full text-xs"
                            style={{ backgroundColor: type.badge_couleur + '20', color: type.badge_couleur }}
                          >
                            {getIconeForCategorie(type.categorie)}
                            <span>{type.prix.toLocaleString()} FCFA</span>
                          </div>
                        ))}
                        {event.ticketTypes.length > 3 && (
                          <span className="text-xs text-gray-500">+{event.ticketTypes.length - 3}</span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-sm text-gray-400">À partir de</span>
                        <span className="text-2xl font-bold text-festival-yellow block">
                          {event.prixMin.toLocaleString()} FCFA
                        </span>
                      </div>
                      <Link
                        to={`/ticket/${event.id}`}
                        className={`px-4 py-2 rounded-lg font-bold transition ${
                          event.stockTotal > 0
                            ? 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
                            : 'bg-gray-600 text-gray-300 cursor-not-allowed'
                        }`}
                      >
                        {event.stockTotal > 0 ? 'Voir' : 'Complet'}
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {evenements.length > 0 && (
            <div className="text-center mt-12">
              <Link
                to="/boutique"
                className="inline-block border-2 border-festival-yellow text-festival-yellow px-8 py-3 rounded-lg font-bold hover:bg-festival-yellow/10 transition"
              >
                Voir tous les événements
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Section Sponsors */}
      <section className="bg-festival-dark py-16">
        <div className="container mx-auto px-4">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-3xl md:text-4xl font-bold text-center text-white w-full">
              Ils nous <span className="text-festival-yellow">font confiance</span>
            </h2>
            <Link 
              to="/partenaires" 
              className="text-festival-yellow hover:text-yellow-400 transition flex items-center gap-2 text-sm bg-festival-black/50 px-4 py-2 rounded-lg"
            >
              <Award className="h-4 w-4" />
              Voir tous nos partenaires ({partenaires.length})
            </Link>
          </div>
          <p className="text-center text-gray-400 mb-8 max-w-2xl mx-auto">
            Découvrez les sponsors qui accompagnent FASO TICKET
          </p>

          <div>
            {loadingSponsors ? (
              <div className="text-center py-8">
                <Loader className="h-8 w-8 text-festival-yellow animate-spin mx-auto" />
                <p className="text-gray-400 mt-2">Chargement des sponsors...</p>
              </div>
            ) : sponsors.length === 0 ? (
              <div className="text-center py-8 bg-festival-black rounded-xl border border-festival-gray">
                <Star className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">Aucun sponsor pour le moment</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                  {currentSponsors.map((sponsor) => (
                    <a
                      key={sponsor.id}
                      href={sponsor.site_web || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-festival-black rounded-lg p-3 border border-festival-gray hover:border-festival-yellow transition text-center group flex flex-col items-center"
                      title={sponsor.nom}
                    >
                      {sponsor.logo_url ? (
                        <img
                          src={sponsor.logo_url}
                          alt={sponsor.nom}
                          className="w-12 h-12 object-contain rounded-full bg-white p-1 mx-auto group-hover:scale-110 transition"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://via.placeholder.com/48?text=' + sponsor.nom?.charAt(0);
                          }}
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full bg-festival-yellow/10 flex items-center justify-center mx-auto group-hover:bg-festival-yellow/20 transition">
                          <span className="text-lg text-festival-yellow font-bold">
                            {sponsor.nom?.charAt(0) || '?'}
                          </span>
                        </div>
                      )}
                      <p className="text-gray-300 text-xs mt-2 text-center">{sponsor.nom}</p>
                    </a>
                  ))}
                </div>

                {totalSponsorPages > 1 && (
                  <div className="flex justify-center items-center gap-4 mt-6">
                    <button
                      onClick={prevSponsorPage}
                      disabled={currentSponsorPage === 0}
                      className={`p-2 rounded-lg transition ${
                        currentSponsorPage === 0
                          ? 'bg-festival-gray/30 text-gray-600 cursor-not-allowed'
                          : 'bg-festival-gray text-gray-300 hover:bg-festival-yellow/20 hover:text-festival-yellow'
                      }`}
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <span className="text-sm text-gray-400">
                      Page {currentSponsorPage + 1} / {totalSponsorPages}
                    </span>
                    <button
                      onClick={nextSponsorPage}
                      disabled={currentSponsorPage === totalSponsorPages - 1}
                      className={`p-2 rounded-lg transition ${
                        currentSponsorPage === totalSponsorPages - 1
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
          </div>
        </div>
      </section>

      {/* Section Avis */}
      <section className="bg-festival-black py-16">
        <div className="container mx-auto px-4">
          <div className="text-center mb-10">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Ce que nos <span className="text-festival-yellow">clients disent</span>
            </h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              Découvrez les avis de ceux qui ont utilisé FASO TICKET
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <AvisForm onAvisSubmitted={handleAvisSubmitted} />
            <div>
              <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Star className="h-5 w-5 text-festival-yellow fill-festival-yellow" />
                Derniers avis
              </h3>
              <AvisList refreshTrigger={avisRefreshTrigger} />
            </div>
          </div>
        </div>
      </section>

      {/* Section "Comment ça marche" */}
      <section className="bg-festival-dark py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl md:text-4xl font-bold text-center text-white mb-12">
            Comment <span className="text-festival-yellow">ça marche</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-festival-black p-6 rounded-xl border border-festival-gray text-center">
              <div className="w-16 h-16 bg-festival-yellow/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl text-festival-yellow font-bold">1</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Choisissez</h3>
              <p className="text-gray-400">
                Sélectionnez votre événement et votre type de ticket
              </p>
            </div>

            <div className="bg-festival-black p-6 rounded-xl border border-festival-gray text-center">
              <div className="w-16 h-16 bg-festival-yellow/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl text-festival-yellow font-bold">2</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Payez</h3>
              <p className="text-gray-400">
                Effectuez le paiement par Mobile Money et uploadez la capture
              </p>
            </div>

            <div className="bg-festival-black p-6 rounded-xl border border-festival-gray text-center">
              <div className="w-16 h-16 bg-festival-yellow/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl text-festival-yellow font-bold">3</span>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Entrez</h3>
              <p className="text-gray-400">
                Présentez votre QR code à l'entrée pour un scan rapide
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section Avantages */}
      <section className="bg-festival-dark py-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-festival-yellow">0%</div>
              <div className="text-gray-400">Frais cachés</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-festival-yellow">100%</div>
              <div className="text-gray-400">Sécurisé</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-festival-yellow">24/7</div>
              <div className="text-gray-400">Disponible</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-festival-yellow">Instant</div>
              <div className="text-gray-400">Ticket immédiat</div>
            </div>
          </div>
        </div>
      </section>

      {/* Modal de récupération de code */}
      <CodeRedeemModal
        isOpen={showRedeemModal}
        onClose={() => setShowRedeemModal(false)}
        onSuccess={(data) => {
          console.log('Code récupéré:', data);
        }}
      />
    </div>
  );
}