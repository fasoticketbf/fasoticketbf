import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getClientProfile } from '../lib/supabase';
import { 
  Calendar, MapPin, Search, Filter, Ticket, Crown, Sparkles, Building2, Sofa,
  Clock, AlertCircle, Loader, ArrowLeft, LogOut, ShoppingCart, CheckCircle,
  WifiOff, RefreshCw, User, LogIn
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import ReservationPopup from '../components/ReservationPopup';

export default function BoutiqueReservation() {
  const navigate = useNavigate();
  
  const [evenements, setEvenements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLieu, setFilterLieu] = useState('');
  const [clientId, setClientId] = useState(null);
  const [clientEmail, setClientEmail] = useState(null);
  const [clientProfile, setClientProfile] = useState(null);
  const [nombreReservations, setNombreReservations] = useState(0);
  const [networkError, setNetworkError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [clientValid, setClientValid] = useState(false);
  const [checkingClient, setCheckingClient] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  
  const [showReservationPopup, setShowReservationPopup] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [reservationSuccess, setReservationSuccess] = useState(false);
  
  const mountedRef = useRef(true);
  const fetchInProgress = useRef(false);

  const calculerMaxReservable = useCallback((ticket) => {
    if (!ticket) return 0;
    const stockReservable = Math.max(0, (ticket.stock || 0) - 1);
    const maxSelonClient = Math.max(0, 3 - nombreReservations);
    return Math.min(3, stockReservable, maxSelonClient);
  }, [nombreReservations]);

  const clearExpiredSession = useCallback(() => {
    localStorage.removeItem('reservation_client_id');
    localStorage.removeItem('reservation_client_email');
    localStorage.removeItem('reservation_client_nom');
    localStorage.removeItem('reservation_client_whatsapp');
    sessionStorage.removeItem('reservation_client_id');
    sessionStorage.removeItem('reservation_client_email');
    document.cookie = 'reservation_client_id=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
  }, []);

  const verifyClient = useCallback(async () => {
    const id = localStorage.getItem('reservation_client_id') || 
               sessionStorage.getItem('reservation_client_id');
    const email = localStorage.getItem('reservation_client_email') || 
                  sessionStorage.getItem('reservation_client_email');
    
    if (!id) {
      return { valid: false, needsLogin: true, reason: 'no_id' };
    }
    
    setClientId(id);
    setClientEmail(email);
    
    try {
      const profile = await getClientProfile(id);
      
      if (!profile) {
        clearExpiredSession();
        return { valid: false, needsLogin: true, reason: 'not_found' };
      }
      
      if (!profile.est_actif) {
        clearExpiredSession();
        return { valid: false, needsLogin: true, reason: 'inactive' };
      }
      
      setClientProfile(profile);
      
      // Mettre à jour le localStorage avec les infos du profil
      localStorage.setItem('reservation_client_nom', profile.nom_complet || '');
      localStorage.setItem('reservation_client_whatsapp', profile.whatsapp || '');
      
      return { valid: true, needsLogin: false, profile };
      
    } catch (error) {
      console.error('❌ Erreur vérification client:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        return { valid: false, needsLogin: false, reason: 'network' };
      }
      
      return { valid: false, needsLogin: false, reason: 'error', error: error.message };
    }
  }, [clearExpiredSession]);

  useEffect(() => {
    mountedRef.current = true;
    
    const handleOffline = () => setNetworkError(true);
    const handleOnline = () => setNetworkError(false);
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    setNetworkError(!navigator.onLine);
    
    const init = async () => {
      setCheckingClient(true);
      
      let attempts = 0;
      const maxAttempts = 2;
      let result = null;
      
      while (attempts < maxAttempts) {
        result = await verifyClient();
        
        if (result.valid) break;
        if (result.reason === 'network' && attempts < maxAttempts - 1) {
          attempts++;
          await new Promise(resolve => setTimeout(resolve, 1500));
        } else {
          break;
        }
      }
      
      if (mountedRef.current) {
        if (result?.valid) {
          setClientValid(true);
          setSessionExpired(false);
          fetchEvenements();
          fetchNombreReservations(clientId);
        } else if (result?.needsLogin) {
          setClientValid(false);
          setSessionExpired(true);
          setError(null);
        } else {
          setClientValid(false);
          setSessionExpired(false);
          setError(result?.error || 'Erreur de vérification');
        }
        
        setCheckingClient(false);
      }
    };
    
    init();
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [verifyClient]);

  const fetchEvenements = async () => {
    if (fetchInProgress.current) return;
    
    fetchInProgress.current = true;
    
    try {
      setLoading(true);
      setError(null);
      
      const now = new Date().toISOString();
      
      const { data: events, error: eventsError } = await supabase
        .from('evenements')
        .select(`
          *,
          profiles:organisateur_id (
            nom_structure,
            plan_id
          ),
          ticket_types (*)
        `)
        .eq('est_actif', true)
        .gte('date_event', now)
        .order('date_event', { ascending: true });

      if (eventsError) throw eventsError;

      if (!events || events.length === 0) {
        if (mountedRef.current) setEvenements([]);
        return;
      }

      const { data: plans } = await supabase
        .from('plans')
        .select('id, visible_a_la_boutique, nom');

      const plansMap = new Map();
      if (plans) {
        plans.forEach(plan => {
          plansMap.set(plan.id, {
            visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
            nom: plan.nom
          });
        });
      }

      const boutiqueEvents = events.filter(event => {
        const planId = event.profiles?.plan_id;
        const plan = plansMap.get(planId);
        if (!plan) return true;
        return plan.visible_a_la_boutique === true;
      });

      const eventsWithValidTickets = boutiqueEvents.map(event => {
        const validTickets = event.ticket_types?.filter(t => t.stock >= 2) || [];
        return {
          ...event,
          ticket_types: validTickets,
          prixMin: validTickets.length > 0 ? Math.min(...validTickets.map(t => t.prix)) : 0,
          typesDisponibles: validTickets.length
        };
      }).filter(event => event.ticket_types.length > 0);

      if (mountedRef.current) {
        setEvenements(eventsWithValidTickets);
      }
      
    } catch (error) {
      console.error('Erreur chargement événements:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setNetworkError(true);
      } else {
        setError(error.message);
      }
      
      toast.error('Erreur lors du chargement des événements');
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
      fetchInProgress.current = false;
    }
  };

  const fetchNombreReservations = async (id) => {
    if (!id) return;
    
    try {
      const { count, error } = await supabase
        .from('reservations')
        .select('*', { count: 'exact', head: true })
        .eq('client_id', id)
        .eq('statut', 'en_attente');
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setNombreReservations(count || 0);
      }
    } catch (error) {
      console.error('Erreur comptage réservations:', error);
    }
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    
    setRefreshing(true);
    setNetworkError(false);
    setSessionExpired(false);
    
    try {
      const result = await verifyClient();
      
      if (!result.valid) {
        if (result.needsLogin) {
          setSessionExpired(true);
        } else {
          setError(result.error || 'Impossible de vérifier votre compte');
        }
        setRefreshing(false);
        return;
      }
      
      setClientValid(true);
      await fetchEvenements();
      await fetchNombreReservations(clientId);
      toast.success('Données actualisées');
    } catch (error) {
      toast.error('Erreur lors du rafraîchissement');
    } finally {
      setRefreshing(false);
    }
  };

  const handleGoToLogin = () => {
    clearExpiredSession();
    navigate('/login');
  };

  const handleGoToRegister = () => {
    clearExpiredSession();
    navigate('/reservation/inscription');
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

  const formatDate = (date) => {
    return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
  };

  const handleReserverClick = (ticket, event) => {
    const currentClientId = localStorage.getItem('reservation_client_id') || clientId;
    
    if (!currentClientId) {
      setSessionExpired(true);
      toast.error('Session expirée. Veuillez vous reconnecter.');
      return;
    }
    
    if (nombreReservations >= 3) {
      toast.error('Vous avez déjà 3 réservations en cours');
      return;
    }
    
    const maxReservable = calculerMaxReservable(ticket);
    if (maxReservable < 1) {
      toast.error('Réservation impossible : stock insuffisant');
      return;
    }
    
    const eventDate = new Date(event.date_event);
    const maxDate = new Date(eventDate);
    maxDate.setDate(eventDate.getDate() - 2);
    
    const now = new Date();
    if (maxDate <= now) {
      toast.error('Il n\'est plus possible de réserver pour cet événement');
      return;
    }
    
    setSelectedTicket(ticket);
    setSelectedEvent(event);
    setShowReservationPopup(true);
  };

  const handleConfirmReservation = async (dateLimite, quantite) => {
    const currentClientId = localStorage.getItem('reservation_client_id') || clientId;
    
    if (!currentClientId) {
      setSessionExpired(true);
      toast.error('Session expirée. Veuillez vous reconnecter.');
      setShowReservationPopup(false);
      return;
    }
    
    setReservationSuccess(true);
    setShowReservationPopup(false);
    setNombreReservations(prev => prev + quantite);
    
    setTimeout(() => {
      if (mountedRef.current) {
        fetchEvenements();
      }
    }, 500);
  };

  const handleLogout = () => {
    clearExpiredSession();
    toast.success('Déconnexion réussie');
    navigate('/');
  };

  const evenementsFiltres = evenements.filter(event => {
    const matchesSearch = event.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         event.profiles?.nom_structure?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLieu = !filterLieu || event.lieu === filterLieu;
    return matchesSearch && matchesLieu;
  });

  const lieux = [...new Set(evenements.map(e => e.lieu))];

  if (checkingClient || loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">
            {checkingClient ? 'Vérification de votre compte...' : 'Chargement des événements...'}
          </p>
        </div>
      </div>
    );
  }

  if (networkError) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md text-center">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30">
            <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Connexion perdue</h2>
            <p className="text-gray-400 mb-6">Vérifiez votre connexion internet et réessayez.</p>
            <button
              onClick={handleRefresh}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 mx-auto"
            >
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-yellow/30 text-center">
            <div className="w-16 h-16 bg-festival-yellow/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Session expirée</h2>
            <p className="text-gray-400 mb-6">
              Votre session de réservation a expiré ou n'existe plus. 
              Veuillez vous reconnecter ou créer un nouveau compte pour continuer.
            </p>
            <div className="space-y-3">
              <button
                onClick={handleGoToLogin}
                className="w-full bg-festival-yellow text-festival-black py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center justify-center gap-2"
              >
                <LogIn className="h-4 w-4" />
                Se connecter
              </button>
              <button
                onClick={handleGoToRegister}
                className="w-full border border-festival-yellow text-festival-yellow py-3 rounded-lg font-bold hover:bg-festival-yellow/10 transition"
              >
                Créer un compte
              </button>
              <button
                onClick={() => navigate('/')}
                className="w-full text-gray-400 py-2 text-sm hover:text-white transition"
              >
                Retour à l'accueil
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md text-center">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Erreur de chargement</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <button
              onClick={handleRefresh}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 mx-auto"
            >
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!clientValid) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md text-center">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-yellow/30">
            <User className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Session non valide</h2>
            <p className="text-gray-400 mb-6">
              Votre session n'est pas valide. Veuillez vous reconnecter.
            </p>
            <button
              onClick={handleGoToLogin}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Se connecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-2"
            >
              <ArrowLeft className="h-5 w-5" />
              Retour à l'accueil
            </button>
            <h1 className="text-3xl font-bold text-white">
              Réserver des <span className="text-festival-yellow">tickets</span>
            </h1>
            <p className="text-gray-400 mt-1">
              Connecté en tant que <span className="text-festival-yellow">{clientEmail}</span>
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="bg-festival-dark text-gray-400 p-3 rounded-lg border border-festival-gray hover:text-festival-yellow transition disabled:opacity-50"
              title="Rafraîchir"
            >
              {refreshing ? <Loader className="h-5 w-5 animate-spin" /> : <RefreshCw className="h-5 w-5" />}
            </button>
            <div className="bg-festival-dark px-4 py-2 rounded-lg border border-festival-gray flex items-center">
              <span className="text-gray-400 text-sm mr-2">Réservations :</span>
              <span className="text-festival-yellow font-bold">{nombreReservations}/3</span>
            </div>
            <Link
              to="/reservation/mes-reservations"
              className="bg-festival-dark text-festival-yellow px-4 py-2 rounded-lg border border-festival-yellow/30 hover:bg-festival-yellow/10 transition flex items-center gap-2"
            >
              <ShoppingCart className="h-4 w-4" />
              Mes réservations
            </Link>
            <button
              onClick={handleLogout}
              className="bg-festival-red/20 text-festival-red px-4 py-2 rounded-lg hover:bg-festival-red/30 transition flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Déconnexion
            </button>
          </div>
        </div>

        {reservationSuccess && (
          <div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 rounded-lg flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <div>
              <p className="text-white font-medium">Réservation réussie !</p>
              <p className="text-gray-400 text-sm">
                Votre réservation a été enregistrée. Vous pouvez la retrouver dans "Mes réservations".
              </p>
            </div>
            <button
              onClick={() => setReservationSuccess(false)}
              className="ml-auto text-gray-400 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        <div className="max-w-6xl mx-auto mb-8">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
              <input
                type="text"
                placeholder="Rechercher un événement..."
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
          </div>
        </div>

        <div className="max-w-6xl mx-auto mb-6">
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
              <div className="text-sm text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">Comment réserver ?</p>
                <p className="text-xs">
                  Cliquez sur "Réserver" pour le ticket de votre choix. Vous pourrez choisir la quantité 
                  (maximum 3 tickets au total, 1 ticket reste toujours disponible à l'achat direct).
                </p>
              </div>
            </div>
          </div>
        </div>

        {evenementsFiltres.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg">
              Aucun événement disponible pour le moment.
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {evenementsFiltres.map((event) => (
              <div
                key={event.id}
                className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray hover:border-festival-yellow transition"
              >
                <div className="relative h-48 overflow-hidden">
                  <img
                    src={event.affiche_url}
                    alt={event.nom}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = 'https://via.placeholder.com/400x200?text=FASO+TICKET';
                    }}
                    loading="lazy"
                  />
                </div>

                <div className="p-6">
                  <h3 className="text-xl font-bold text-white mb-2">{event.nom}</h3>
                  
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

                  <div className="mb-4">
                    <p className="text-xs text-gray-500 mb-2">Tickets disponibles :</p>
                    <div className="space-y-2">
                      {event.ticket_types?.map((ticket) => {
                        const maxReservable = calculerMaxReservable(ticket);
                        const peutReserver = maxReservable >= 1 && nombreReservations < 3;
                        
                        return (
                          <div
                            key={ticket.id}
                            className="flex items-center justify-between p-2 bg-festival-black rounded-lg"
                          >
                            <div className="flex items-center gap-2">
                              <div 
                                className="w-3 h-3 rounded-full"
                                style={{ backgroundColor: ticket.badge_couleur }}
                              />
                              <div>
                                <span className="text-white text-sm">{ticket.nom}</span>
                                <p className="text-xs text-gray-500">
                                  Stock: {ticket.stock} • Max réservable: {maxReservable}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-festival-yellow font-bold">
                                {ticket.prix.toLocaleString()} FCFA
                              </span>
                              <button
                                onClick={() => handleReserverClick(ticket, event)}
                                disabled={!peutReserver}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                                  peutReserver
                                    ? 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
                                    : 'bg-gray-600 text-gray-400 cursor-not-allowed'
                                }`}
                              >
                                {peutReserver ? 'Réserver' : 'Indisponible'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedTicket && selectedEvent && (
        <ReservationPopup
          isOpen={showReservationPopup}
          onClose={() => {
            setShowReservationPopup(false);
            setSelectedTicket(null);
            setSelectedEvent(null);
          }}
          onConfirm={handleConfirmReservation}
          ticket={selectedTicket}
          event={selectedEvent}
          clientId={clientId}
          nombreReservationsEnCours={nombreReservations}
          maxDate={(() => {
            const eventDate = new Date(selectedEvent.date_event);
            eventDate.setDate(eventDate.getDate() - 2);
            return eventDate.toISOString();
          })()}
        />
      )}
    </div>
  );
}