import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getReservationsClient } from '../lib/supabase';
import { 
  Calendar, MapPin, Clock, AlertCircle, Loader, ArrowLeft, 
  Ticket, ShoppingCart, CheckCircle, XCircle, Hourglass, LogOut,
  CreditCard, User, Mail, Timer, AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

export default function MesReservations() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState([]);
  const [clientEmail, setClientEmail] = useState(null);
  const [clientId, setClientId] = useState(null);
  const [tempsRestants, setTempsRestants] = useState({});
  
  const mountedRef = useRef(true);
  const timerIntervalRef = useRef(null);

  useEffect(() => {
    mountedRef.current = true;
    
    // Vérifier si le client est connecté
    const id = localStorage.getItem('reservation_client_id');
    const email = localStorage.getItem('reservation_client_email');
    
    if (!id) {
      toast.error('Veuillez vous connecter pour voir vos réservations');
      navigate('/reservation/login');
      return;
    }
    
    setClientId(id);
    setClientEmail(email);
    
    fetchReservations(id);
    
    // Mettre à jour les comptes à rebours toutes les secondes
    timerIntervalRef.current = setInterval(() => {
      updateTempsRestants();
    }, 1000);
    
    return () => {
      mountedRef.current = false;
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, [navigate]);

  const fetchReservations = async (id) => {
    try {
      setLoading(true);
      
      const result = await getReservationsClient(id);
      
      if (!mountedRef.current) return;
      
      if (result.success) {
        const reservationsData = result.reservations || [];
        setReservations(reservationsData);
        updateTempsRestants(reservationsData);
      } else {
        toast.error('Erreur lors du chargement des réservations');
      }
    } catch (error) {
      console.error('❌ Erreur chargement réservations:', error);
      toast.error('Erreur lors du chargement');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  // Fonction pour calculer le temps restant
  const calculerTempsRestant = (dateLimite) => {
    const now = new Date();
    const limite = new Date(dateLimite);
    const diff = limite - now;
    
    if (diff <= 0) {
      return { expired: true, text: 'Expiré', diff: 0 };
    }
    
    const jours = Math.floor(diff / (1000 * 60 * 60 * 24));
    const heures = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const secondes = Math.floor((diff % (1000 * 60)) / 1000);
    
    let text = '';
    if (jours > 0) {
      text = `${jours}j ${heures}h ${minutes}m`;
    } else if (heures > 0) {
      text = `${heures}h ${minutes}m ${secondes}s`;
    } else if (minutes > 0) {
      text = `${minutes}m ${secondes}s`;
    } else {
      text = `${secondes}s`;
    }
    
    return { expired: false, text, diff };
  };

  const updateTempsRestants = (reservationsData = null) => {
    const data = reservationsData || reservations;
    const newTempsRestants = {};
    
    data.forEach(reservation => {
      if (reservation.statut === 'en_attente') {
        newTempsRestants[reservation.id] = calculerTempsRestant(reservation.date_limite);
      }
    });
    
    setTempsRestants(newTempsRestants);
  };

  const handleLogout = () => {
    localStorage.removeItem('reservation_client_id');
    localStorage.removeItem('reservation_client_email');
    toast.success('Déconnexion réussie');
    navigate('/');
  };

  const handleAcheter = (reservation) => {
    // Rediriger vers la page d'achat avec les informations de la réservation
    navigate(`/acheter/${reservation.evenement_id}?type=${reservation.ticket_type_id}&reservation=${reservation.id}`);
  };

  const formatDate = (date) => {
    if (!date) return '';
    return format(new Date(date), 'dd MMMM yyyy à HH:mm', { locale: fr });
  };

  const formatDateSimple = (date) => {
    if (!date) return '';
    return format(new Date(date), 'dd/MM/yyyy', { locale: fr });
  };

  const getStatutInfo = (statut, dateLimite) => {
    const tempsRestant = tempsRestants[statut === 'en_attente' ? dateLimite : null];
    
    if (statut === 'achete') {
      return { 
        label: 'Acheté', 
        color: 'text-green-500', 
        bgColor: 'bg-green-500/20',
        icon: <CheckCircle className="h-4 w-4" />
      };
    }
    
    if (statut === 'expire') {
      return { 
        label: 'Expiré', 
        color: 'text-red-500', 
        bgColor: 'bg-red-500/20',
        icon: <XCircle className="h-4 w-4" />
      };
    }
    
    if (tempsRestant?.expired) {
      return { 
        label: 'Expiré', 
        color: 'text-red-500', 
        bgColor: 'bg-red-500/20',
        icon: <XCircle className="h-4 w-4" />
      };
    }
    
    return { 
      label: 'En attente', 
      color: 'text-orange-500', 
      bgColor: 'bg-orange-500/20',
      icon: <Hourglass className="h-4 w-4" />
    };
  };

  const isAchetable = (reservation) => {
    if (reservation.statut === 'achete') return false;
    if (reservation.statut === 'expire') return false;
    const tempsRestant = tempsRestants[reservation.id];
    if (tempsRestant?.expired) return false;
    return true;
  };

  const reservationsEnAttente = reservations.filter(r => {
    if (r.statut !== 'en_attente') return false;
    const tempsRestant = tempsRestants[r.id];
    return !tempsRestant?.expired;
  });
  
  const reservationsAchetees = reservations.filter(r => r.statut === 'achete');
  
  const reservationsExpirees = reservations.filter(r => {
    if (r.statut === 'achete') return false;
    if (r.statut === 'expire') return true;
    const tempsRestant = tempsRestants[r.id];
    return tempsRestant?.expired || false;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* En-tête */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <button
              onClick={() => navigate('/reservation/boutique')}
              className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-2"
            >
              <ArrowLeft className="h-5 w-5" />
              Retour à la boutique
            </button>
            <h1 className="text-3xl font-bold text-white">
              Mes <span className="text-festival-yellow">réservations</span>
            </h1>
            <div className="flex items-center gap-3 mt-2">
              <p className="text-gray-400">
                Connecté en tant que <span className="text-festival-yellow">{clientEmail}</span>
              </p>
              <span className="text-gray-500">•</span>
              <p className="text-gray-400">
                {reservationsEnAttente.length}/3 réservations en cours
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link
              to="/reservation/boutique"
              className="bg-festival-dark text-festival-yellow px-4 py-2 rounded-lg border border-festival-yellow/30 hover:bg-festival-yellow/10 transition flex items-center gap-2"
            >
              <Ticket className="h-4 w-4" />
              Voir les tickets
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

        {/* Message d'information */}
        <div className="mb-8 p-4 bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
            <div className="text-sm text-gray-300">
              <p className="font-bold text-festival-yellow mb-1">⏰ Rappel important :</p>
              <p className="text-xs">
                Vous devez acheter vos tickets avant la fin du compte à rebours. 
                Passé ce délai, votre compte et vos réservations seront <span className="text-festival-red font-bold">définitivement supprimés</span>.
              </p>
            </div>
          </div>
        </div>

        {/* Réservations en attente */}
        {reservationsEnAttente.length > 0 && (
          <div className="mb-10">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-orange-500" />
              Réservations en attente ({reservationsEnAttente.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reservationsEnAttente.map((reservation) => {
                const statut = getStatutInfo(reservation.statut, reservation.date_limite);
                const achetable = isAchetable(reservation);
                const tempsRestant = tempsRestants[reservation.id];
                
                return (
                  <div
                    key={reservation.id}
                    className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray hover:border-festival-yellow transition"
                  >
                    {reservation.evenement_affiche && (
                      <div className="relative h-40 overflow-hidden">
                        <img
                          src={reservation.evenement_affiche}
                          alt={reservation.evenement_nom}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = 'https://via.placeholder.com/400x150?text=Événement';
                          }}
                        />
                        <div className="absolute top-3 right-3">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${statut.bgColor} ${statut.color} flex items-center gap-1`}>
                            <Timer className="h-3 w-3" />
                            {tempsRestant?.text || 'Calcul...'}
                          </span>
                        </div>
                      </div>
                    )}
                    
                    <div className="p-5">
                      <h3 className="text-lg font-bold text-white mb-2">
                        {reservation.evenement_nom}
                      </h3>
                      
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center gap-2 text-gray-400 text-sm">
                          <Ticket className="h-4 w-4 text-festival-yellow" />
                          <span>{reservation.ticket_nom}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-400 text-sm">
                          <Calendar className="h-4 w-4 text-festival-yellow" />
                          <span>{formatDateSimple(reservation.evenement_date)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-gray-400 text-sm">
                          <MapPin className="h-4 w-4 text-festival-yellow" />
                          <span>{reservation.evenement_lieu}</span>
                        </div>
                      </div>
                      
                      <div className="bg-festival-black rounded-lg p-3 mb-4">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-gray-400 text-xs">Prix du ticket</span>
                          <span className="text-festival-yellow font-bold">
                            {reservation.ticket_prix?.toLocaleString()} FCFA
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-gray-400 text-xs">Date limite</span>
                          <span className="text-white text-sm">
                            {formatDate(reservation.date_limite)}
                          </span>
                        </div>
                        {tempsRestant && !tempsRestant.expired && (
                          <div className="mt-3 pt-3 border-t border-festival-gray">
                            <div className="flex justify-between items-center">
                              <span className="text-gray-400 text-xs">Temps restant</span>
                              <span className={`font-bold ${tempsRestant.diff < 3600000 ? 'text-festival-red' : 'text-orange-500'}`}>
                                {tempsRestant.text}
                              </span>
                            </div>
                            <div className="w-full bg-festival-gray rounded-full h-1.5 mt-2 overflow-hidden">
                              <div 
                                className={`h-1.5 rounded-full transition-all duration-1000 ${
                                  tempsRestant.diff < 3600000 ? 'bg-festival-red' : 'bg-orange-500'
                                }`}
                                style={{ 
                                  width: `${Math.min(100, (1 - tempsRestant.diff / (24 * 60 * 60 * 1000)) * 100)}%` 
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {achetable ? (
                        <button
                          onClick={() => handleAcheter(reservation)}
                          className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition flex items-center justify-center gap-2"
                        >
                          <ShoppingCart className="h-4 w-4" />
                          Acheter maintenant
                        </button>
                      ) : (
                        <button
                          disabled
                          className="w-full bg-gray-600 text-gray-400 font-bold py-3 rounded-lg cursor-not-allowed"
                        >
                          Réservation expirée
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Réservations achetées */}
        {reservationsAchetees.length > 0 && (
          <div className="mb-10">
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-500" />
              Tickets achetés ({reservationsAchetees.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reservationsAchetees.map((reservation) => (
                <div
                  key={reservation.id}
                  className="bg-festival-dark rounded-xl overflow-hidden border border-green-500/30"
                >
                  {reservation.evenement_affiche && (
                    <div className="relative h-40 overflow-hidden">
                      <img
                        src={reservation.evenement_affiche}
                        alt={reservation.evenement_nom}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 right-3">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-green-500/20 text-green-500">
                          ✅ Acheté
                        </span>
                      </div>
                    </div>
                  )}
                  
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-white mb-2">
                      {reservation.evenement_nom}
                    </h3>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Ticket className="h-4 w-4 text-festival-yellow" />
                        <span>{reservation.ticket_nom}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Calendar className="h-4 w-4 text-festival-yellow" />
                        <span>{formatDateSimple(reservation.evenement_date)}</span>
                      </div>
                    </div>
                    
                    <div className="bg-festival-black rounded-lg p-3 mb-4">
                      <div className="flex justify-between items-center">
                        <span className="text-gray-400 text-xs">Prix payé</span>
                        <span className="text-festival-yellow font-bold">
                          {reservation.ticket_prix?.toLocaleString()} FCFA
                        </span>
                      </div>
                    </div>
                    
                    <Link
                      to={`/verify/${reservation.vente_id}`}
                      className="w-full bg-festival-dark border border-festival-yellow text-festival-yellow font-bold py-3 rounded-lg hover:bg-festival-yellow/10 transition flex items-center justify-center gap-2"
                    >
                      <Ticket className="h-4 w-4" />
                      Voir mon ticket
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Réservations expirées */}
        {reservationsExpirees.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-500" />
              Réservations expirées ({reservationsExpirees.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-60">
              {reservationsExpirees.map((reservation) => (
                <div
                  key={reservation.id}
                  className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray"
                >
                  {reservation.evenement_affiche && (
                    <div className="relative h-40 overflow-hidden">
                      <img
                        src={reservation.evenement_affiche}
                        alt={reservation.evenement_nom}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 right-3">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-500/20 text-red-500">
                          ❌ Expiré
                        </span>
                      </div>
                    </div>
                  )}
                  
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-white mb-2">
                      {reservation.evenement_nom}
                    </h3>
                    
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Ticket className="h-4 w-4 text-gray-500" />
                        <span>{reservation.ticket_nom}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400 text-sm">
                        <Calendar className="h-4 w-4 text-gray-500" />
                        <span>{formatDateSimple(reservation.evenement_date)}</span>
                      </div>
                    </div>
                    
                    <div className="bg-festival-black rounded-lg p-3">
                      <p className="text-gray-500 text-xs text-center">
                        Réservation expirée
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Aucune réservation */}
        {reservations.length === 0 && (
          <div className="text-center py-12">
            <div className="bg-festival-dark rounded-xl p-12 border border-festival-gray max-w-md mx-auto">
              <ShoppingCart className="h-16 w-16 text-gray-500 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-white mb-2">Aucune réservation</h3>
              <p className="text-gray-400 mb-6">
                Vous n'avez pas encore de réservation en cours.
              </p>
              <Link
                to="/reservation/boutique"
                className="inline-block bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
              >
                Voir les tickets disponibles
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}