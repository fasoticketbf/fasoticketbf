import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, Clock, Ticket, Search, RefreshCw, Loader, AlertCircle,
  CheckCircle, Hourglass, Eye, Mail, MapPin, Filter, Package,
  XCircle, TrendingUp, BarChart3, WifiOff, ChevronDown, ChevronUp
} from 'lucide-react';
import { getReservationsOrganisateur } from '../lib/supabase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

// =====================================================
// DÉTECTION DE L'APPAREIL
// =====================================================
const detectDevice = () => {
  const ua = navigator.userAgent;
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua);
  const isTablet = /iPad|Android(?!.*Mobile)/.test(ua) || (window.innerWidth >= 768 && isMobile);
  return { isMobile, isTablet };
};

const device = detectDevice();

export default function TicketsReservesTab({ organisateurId }) {
  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatut, setFilterStatut] = useState('all');
  const [filterEvenement, setFilterEvenement] = useState('all');
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showStats, setShowStats] = useState(!device.isMobile);
  const [networkError, setNetworkError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showFilters, setShowFilters] = useState(!device.isMobile);
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    
    const handleOffline = () => setNetworkError(true);
    const handleOnline = () => setNetworkError(false);
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    setNetworkError(!navigator.onLine);
    
    if (organisateurId) {
      fetchReservations();
    }
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [organisateurId]);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      
      const result = await getReservationsOrganisateur(organisateurId);
      
      if (!mountedRef.current) return;
      
      if (result && result.success) {
        setReservations(result.reservations || []);
      } else {
        console.error('Erreur chargement réservations:', result?.error);
        toast.error('Erreur lors du chargement des réservations');
        setReservations([]);
      }
    } catch (error) {
      console.error('❌ Erreur chargement réservations:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setNetworkError(true);
      } else {
        toast.error('Erreur lors du chargement');
      }
      setReservations([]);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchReservations();
    setRefreshing(false);
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), device.isMobile ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy HH:mm', { locale: fr });
    } catch {
      return '';
    }
  };

  const formatDateSimple = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd/MM/yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  // =====================================================
  // STATUT - FUSIONNÉ (PLUS DE SECTION "EXPIRÉ" SÉPARÉE)
  // =====================================================
  const getStatutInfo = (statut, dateLimite) => {
    const now = new Date();
    const limite = new Date(dateLimite);
    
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
    
    if (statut === 'annule') {
      return { 
        label: 'Annulé', 
        color: 'text-gray-500', 
        bgColor: 'bg-gray-500/20',
        icon: <XCircle className="h-4 w-4" />
      };
    }
    
    if (limite < now) {
      return { 
        label: 'Expiré', 
        color: 'text-red-500', 
        bgColor: 'bg-red-500/20',
        icon: <Clock className="h-4 w-4" />
      };
    }
    
    return { 
      label: 'En attente', 
      color: 'text-yellow-500', 
      bgColor: 'bg-yellow-500/20',
      icon: <Hourglass className="h-4 w-4" />
    };
  };

  const getStatutFilter = (reservation) => {
    const statut = getStatutInfo(reservation.statut, reservation.date_limite);
    if (statut.label === 'En attente') return 'en_attente';
    return 'termine';
  };

  const filteredReservations = reservations.filter(res => {
    const matchesSearch = 
      res.client_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.evenement_nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.ticket_nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      res.vente_nom_acheteur?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const statutFilter = getStatutFilter(res);
    const matchesStatut = filterStatut === 'all' || statutFilter === filterStatut;
    
    const matchesEvenement = filterEvenement === 'all' || res.evenement_id === filterEvenement;
    
    return matchesSearch && matchesStatut && matchesEvenement;
  });

  // =====================================================
  // STATISTIQUES - FUSIONNÉES
  // =====================================================
  const stats = {
    total: reservations.length,
    enAttente: reservations.filter(r => {
      const statut = getStatutInfo(r.statut, r.date_limite);
      return statut.label === 'En attente';
    }).length,
    achetees: reservations.filter(r => r.statut === 'achete').length,
    expirees: reservations.filter(r => {
      const statut = getStatutInfo(r.statut, r.date_limite);
      return statut.label === 'Expiré' && r.statut !== 'achete';
    }).length,
    annulees: reservations.filter(r => r.statut === 'annule').length,
    totalTicketsEnAttente: reservations
      .filter(r => {
        const statut = getStatutInfo(r.statut, r.date_limite);
        return statut.label === 'En attente';
      })
      .reduce((sum, r) => sum + (r.quantite || 1), 0),
    totalTicketsAchetes: reservations
      .filter(r => r.statut === 'achete')
      .reduce((sum, r) => sum + (r.quantite || 1), 0),
    totalTicketsExpires: reservations
      .filter(r => {
        const statut = getStatutInfo(r.statut, r.date_limite);
        return statut.label === 'Expiré' && r.statut !== 'achete';
      })
      .reduce((sum, r) => sum + (r.quantite || 1), 0),
    revenusRealises: reservations
      .filter(r => r.statut === 'achete')
      .reduce((sum, r) => sum + ((r.vente_montant || r.ticket_prix || 0) * (r.quantite || 1)), 0)
  };

  const evenements = [...new Map(reservations.map(r => [r.evenement_id, { id: r.evenement_id, nom: r.evenement_nom }])).values()];

  // =====================================================
  // RENDU - CHARGEMENT
  // =====================================================
  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  // =====================================================
  // RENDU - ERREUR RÉSEAU
  // =====================================================
  if (networkError) {
    return (
      <div className="text-center py-12">
        <WifiOff className="h-12 w-12 text-festival-red mx-auto mb-3" />
        <p className="text-gray-400 mb-4">Connexion perdue</p>
        <button
          onClick={handleRefresh}
          className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
        >
          Réessayer
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Statistiques - Adaptées mobile */}
      <div className={`grid ${device.isMobile ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'} gap-2 md:gap-3`}>
        <div className="bg-festival-black rounded-xl p-3 md:p-4 border border-festival-gray">
          <Ticket className="h-4 md:h-5 w-4 md:w-5 text-festival-yellow mb-1 md:mb-2" />
          <p className="text-lg md:text-xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 md:p-4 border border-festival-gray">
          <Hourglass className="h-4 md:h-5 w-4 md:w-5 text-yellow-500 mb-1 md:mb-2" />
          <p className="text-lg md:text-xl font-bold text-yellow-500">{stats.enAttente}</p>
          <p className="text-xs text-gray-400">En attente</p>
          <p className="text-xs text-gray-500">{stats.totalTicketsEnAttente} tickets</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 md:p-4 border border-festival-gray">
          <CheckCircle className="h-4 md:h-5 w-4 md:w-5 text-green-500 mb-1 md:mb-2" />
          <p className="text-lg md:text-xl font-bold text-green-500">{stats.achetees}</p>
          <p className="text-xs text-gray-400">Achetées</p>
          <p className="text-xs text-gray-500">{stats.totalTicketsAchetes} tickets</p>
        </div>
        <div className="bg-festival-black rounded-xl p-3 md:p-4 border border-festival-gray">
          <XCircle className="h-4 md:h-5 w-4 md:w-5 text-red-500 mb-1 md:mb-2" />
          <p className="text-lg md:text-xl font-bold text-red-500">{stats.expirees + stats.annulees}</p>
          <p className="text-xs text-gray-400">Terminées</p>
          <p className="text-xs text-gray-500">{stats.totalTicketsExpires} tickets</p>
        </div>
      </div>

      {/* Statistiques avancées - Pliables sur mobile */}
      <div>
        <button
          onClick={() => setShowStats(!showStats)}
          className="text-festival-yellow text-sm hover:underline flex items-center gap-1"
          style={{ minHeight: 44 }}
        >
          <BarChart3 className="h-4 w-4" />
          {showStats ? 'Masquer' : 'Voir'} les statistiques avancées
          {showStats ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        
        {showStats && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-festival-black rounded-lg p-3 border border-festival-gray">
              <p className="text-gray-400 text-xs">Revenus réalisés</p>
              <p className="text-green-500 font-bold text-lg">
                {stats.revenusRealises.toLocaleString()} FCFA
              </p>
            </div>
            <div className="bg-festival-black rounded-lg p-3 border border-festival-gray">
              <p className="text-gray-400 text-xs">Taux de conversion</p>
              <p className="text-festival-yellow font-bold text-lg">
                {stats.achetees + stats.expirees > 0 
                  ? Math.round((stats.achetees / (stats.achetees + stats.expirees)) * 100) 
                  : 0}%
              </p>
              <p className="text-xs text-gray-500">Réservations achetées / total terminées</p>
            </div>
            <div className="bg-festival-black rounded-lg p-3 border border-festival-gray">
              <p className="text-gray-400 text-xs">Tickets expirés</p>
              <p className="text-red-500 font-bold text-lg">{stats.totalTicketsExpires}</p>
              <p className="text-xs text-gray-500">Retournés en stock</p>
            </div>
          </div>
        )}
      </div>

      {/* Filtres - Pliables sur mobile */}
      <div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="md:hidden text-gray-400 hover:text-festival-yellow transition flex items-center gap-2 mb-2"
          style={{ minHeight: 44 }}
        >
          <Filter className="h-4 w-4" />
          Filtres
          {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        
        <div className={`${device.isMobile && !showFilters ? 'hidden' : 'flex'} flex-col md:flex-row gap-3 md:gap-4`}>
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input
              type="text"
              placeholder="Rechercher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-festival-dark text-white pl-10 pr-4 py-2 md:py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
              style={{ minHeight: device.isMobile ? 44 : 36 }}
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <select
              value={filterStatut}
              onChange={(e) => setFilterStatut(e.target.value)}
              className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
              style={{ minHeight: device.isMobile ? 44 : 36 }}
            >
              <option value="all">Tous</option>
              <option value="en_attente">En attente</option>
              <option value="termine">Terminées</option>
            </select>
            <select
              value={filterEvenement}
              onChange={(e) => setFilterEvenement(e.target.value)}
              className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
              style={{ minHeight: device.isMobile ? 44 : 36 }}
            >
              <option value="all">Tous événements</option>
              {evenements.map(event => (
                <option key={event.id} value={event.id}>{event.nom}</option>
              ))}
            </select>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
              style={{ minHeight: device.isMobile ? 44 : 36, minWidth: device.isMobile ? 44 : 36 }}
              title="Rafraîchir"
            >
              {refreshing ? <Loader className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Tableau des réservations - Adapté mobile */}
      {filteredReservations.length === 0 ? (
        <div className="text-center py-12 bg-festival-dark rounded-xl border border-festival-gray">
          <Ticket className="h-12 w-12 text-gray-500 mx-auto mb-3" />
          <p className="text-gray-400">
            {reservations.length === 0 
              ? 'Aucune réservation pour le moment' 
              : 'Aucune réservation ne correspond à votre recherche'}
          </p>
        </div>
      ) : (
        <div className="bg-festival-dark rounded-xl border border-festival-gray overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px] md:min-w-full">
              <thead>
                <tr className="text-left text-gray-400 border-b border-festival-gray bg-festival-black/50">
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Client</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Événement</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Ticket</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Qté</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Date limite</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium">Statut</th>
                  <th className="py-3 px-2 md:px-4 text-xs font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filteredReservations.map((reservation) => {
                  const statut = getStatutInfo(reservation.statut, reservation.date_limite);
                  const quantite = reservation.quantite || 1;
                  
                  return (
                    <tr key={reservation.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/10">
                      <td className="py-3 px-2 md:px-4">
                        <div className="flex items-center gap-2">
                          <Mail className="h-3 w-3 text-gray-500 hidden sm:block" />
                          <span className="text-white text-sm truncate max-w-[120px] md:max-w-none">
                            {reservation.client_email || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <span className="text-white text-sm line-clamp-1">{reservation.evenement_nom || '-'}</span>
                        <p className="text-xs text-gray-500">{formatDateSimple(reservation.evenement_date)}</p>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <span className="text-festival-yellow text-sm line-clamp-1">{reservation.ticket_nom || '-'}</span>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <span className="text-white text-sm font-bold">{quantite}</span>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-gray-500 hidden sm:block" />
                          <span className="text-gray-300 text-xs">{formatDate(reservation.date_limite)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${statut.bgColor} ${statut.color} flex items-center gap-1 w-fit`}>
                          {statut.icon}
                          <span className="hidden sm:inline">{statut.label}</span>
                        </span>
                      </td>
                      <td className="py-3 px-2 md:px-4">
                        <button
                          onClick={() => {
                            setSelectedReservation(reservation);
                            setShowDetailsModal(true);
                          }}
                          className="p-2 bg-festival-gray/50 text-gray-400 rounded-lg hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
                          style={{ minHeight: 36, minWidth: 36 }}
                          title="Voir détails"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de détails - Adapté mobile */}
      {showDetailsModal && selectedReservation && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-4 md:p-6 max-w-md w-full max-h-[90vh] overflow-y-auto border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg md:text-xl font-bold text-white">Détails</h3>
              <button 
                onClick={() => setShowDetailsModal(false)} 
                className="text-gray-400 hover:text-white p-2"
                style={{ minHeight: 44, minWidth: 44 }}
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3">Client</h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-gray-500" />
                    <span className="text-white text-sm break-all">{selectedReservation.client_email || '-'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3">Événement</h4>
                <div className="space-y-2">
                  <p className="text-white font-medium">{selectedReservation.evenement_nom || '-'}</p>
                  <p className="text-gray-400 text-sm flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {formatDateSimple(selectedReservation.evenement_date)}
                  </p>
                  <p className="text-gray-400 text-sm flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {selectedReservation.evenement_lieu || 'Non spécifié'}
                  </p>
                </div>
              </div>

              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3">Ticket</h4>
                <div className="space-y-2">
                  <p className="text-white">{selectedReservation.ticket_nom || '-'}</p>
                  <p className="text-festival-yellow font-bold">
                    {selectedReservation.ticket_prix?.toLocaleString() || 0} FCFA / ticket
                  </p>
                  <p className="text-gray-400 text-sm flex items-center gap-1">
                    <Package className="h-3 w-3" />
                    Quantité : <span className="text-white font-bold">{selectedReservation.quantite || 1}</span>
                  </p>
                  <p className="text-festival-yellow font-bold">
                    Total : {((selectedReservation.ticket_prix || 0) * (selectedReservation.quantite || 1)).toLocaleString()} FCFA
                  </p>
                </div>
              </div>

              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3">Statut</h4>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-sm">Date de réservation :</span>
                    <span className="text-white text-sm">{formatDate(selectedReservation.date_reservation)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-sm">Date limite :</span>
                    <span className="text-white text-sm">{formatDate(selectedReservation.date_limite)}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-festival-gray">
                    <span className="text-gray-400 text-sm">Statut :</span>
                    {(() => {
                      const statut = getStatutInfo(selectedReservation.statut, selectedReservation.date_limite);
                      return (
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${statut.bgColor} ${statut.color} flex items-center gap-1`}>
                          {statut.icon}
                          {statut.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {selectedReservation.statut === 'achete' && selectedReservation.vente_id && (
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                  <h4 className="text-green-500 font-bold text-sm mb-2 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Achat effectué
                  </h4>
                  <div className="space-y-1">
                    <p className="text-gray-300 text-sm">
                      Acheteur : {selectedReservation.vente_nom_acheteur || 'N/A'}
                    </p>
                    <p className="text-gray-300 text-sm">
                      Montant payé : {((selectedReservation.vente_montant || 0) * (selectedReservation.quantite || 1)).toLocaleString()} FCFA
                    </p>
                    <p className="text-gray-400 text-xs">
                      Date d'achat : {formatDate(selectedReservation.vente_date)}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowDetailsModal(false)}
                className="flex-1 bg-festival-yellow text-festival-black py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
                style={{ minHeight: 48 }}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Note d'information */}
      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3 md:p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">Gestion des réservations :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Les réservations en attente bloquent le stock jusqu'à la date limite</li>
              <li>Les réservations expirées retournent automatiquement en stock</li>
              <li>Toutes les réservations sont conservées pour l'historique</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}