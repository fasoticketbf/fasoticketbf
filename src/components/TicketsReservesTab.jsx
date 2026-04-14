import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar, Clock, Ticket, Search, RefreshCw, Loader, AlertCircle,
  CheckCircle, Hourglass, Eye, User, Mail, MapPin, Filter
} from 'lucide-react';
import { getReservationsOrganisateur } from '../lib/supabase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

export default function TicketsReservesTab({ organisateurId }) {
  const [loading, setLoading] = useState(true);
  const [reservations, setReservations] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatut, setFilterStatut] = useState('all');
  const [filterEvenement, setFilterEvenement] = useState('all');
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (organisateurId) {
      fetchReservations();
    }
    return () => {
      mountedRef.current = false;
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
      toast.error('Erreur lors du chargement');
      setReservations([]);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd/MM/yyyy HH:mm', { locale: fr });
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
    return 'achete';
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

  // Statistiques (sans les expirées)
  const stats = {
    total: reservations.length,
    enAttente: reservations.filter(r => {
      const statut = getStatutInfo(r.statut, r.date_limite);
      return statut.label === 'En attente';
    }).length,
    achetees: reservations.filter(r => r.statut === 'achete').length
  };

  // Liste unique des événements pour le filtre
  const evenements = [...new Map(reservations.map(r => [r.evenement_id, { id: r.evenement_id, nom: r.evenement_nom }])).values()];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Statistiques - 3 cartes (sans expirées) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-white">{stats.total}</p>
          <p className="text-xs text-gray-400">Total réservations</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-yellow-500">{stats.enAttente}</p>
          <p className="text-xs text-gray-400">En attente</p>
        </div>
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <p className="text-2xl font-bold text-green-500">{stats.achetees}</p>
          <p className="text-xs text-gray-400">Achetées</p>
        </div>
      </div>

      {/* Filtres */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Rechercher par client, événement, ticket..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-festival-dark text-white pl-10 pr-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les statuts</option>
            <option value="en_attente">En attente</option>
            <option value="achete">Achetées</option>
          </select>
          <select
            value={filterEvenement}
            onChange={(e) => setFilterEvenement(e.target.value)}
            className="bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
          >
            <option value="all">Tous les événements</option>
            {evenements.map(event => (
              <option key={event.id} value={event.id}>{event.nom}</option>
            ))}
          </select>
          <button
            onClick={fetchReservations}
            className="p-2 bg-festival-dark text-gray-400 rounded-lg hover:text-festival-yellow transition border border-festival-gray"
            title="Rafraîchir"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tableau des réservations */}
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
            <table className="w-full">
              <thead>
                <tr className="text-left text-gray-400 border-b border-festival-gray bg-festival-black/50">
                  <th className="py-3 px-4 text-xs font-medium">Client</th>
                  <th className="py-3 px-4 text-xs font-medium">Événement</th>
                  <th className="py-3 px-4 text-xs font-medium">Ticket</th>
                  <th className="py-3 px-4 text-xs font-medium">Qté</th>
                  <th className="py-3 px-4 text-xs font-medium">Date limite</th>
                  <th className="py-3 px-4 text-xs font-medium">Statut</th>
                  <th className="py-3 px-4 text-xs font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReservations.map((reservation) => {
                  const statut = getStatutInfo(reservation.statut, reservation.date_limite);
                  
                  return (
                    <tr key={reservation.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/10">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Mail className="h-3 w-3 text-gray-500" />
                          <span className="text-white text-sm">{reservation.client_email || '-'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white text-sm">{reservation.evenement_nom || '-'}</span>
                        <p className="text-xs text-gray-500">{formatDateSimple(reservation.evenement_date)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-festival-yellow text-sm">{reservation.ticket_nom || '-'}</span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-white text-sm">{reservation.quantite || 1}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-gray-500" />
                          <span className="text-gray-300 text-xs">{formatDate(reservation.date_limite)}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${statut.bgColor} ${statut.color} flex items-center gap-1 w-fit`}>
                          {statut.icon}
                          {statut.label}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() => {
                            setSelectedReservation(reservation);
                            setShowDetailsModal(true);
                          }}
                          className="p-2 bg-festival-gray/50 text-gray-400 rounded-lg hover:bg-festival-yellow/20 hover:text-festival-yellow transition"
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

      {/* Modal de détails */}
      {showDetailsModal && selectedReservation && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white">Détails de la réservation</h3>
              <button 
                onClick={() => setShowDetailsModal(false)} 
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-4">
              {/* Client */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3 flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Informations client
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-gray-500" />
                    <span className="text-white">{selectedReservation.client_email || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Événement et Ticket */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3 flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Événement
                </h4>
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

              {/* Ticket */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3 flex items-center gap-2">
                  <Ticket className="h-4 w-4" />
                  Ticket réservé
                </h4>
                <div className="space-y-2">
                  <p className="text-white">{selectedReservation.ticket_nom || '-'}</p>
                  <p className="text-festival-yellow font-bold">
                    {selectedReservation.ticket_prix?.toLocaleString() || 0} FCFA
                  </p>
                  <p className="text-gray-400 text-sm">Quantité : {selectedReservation.quantite || 1}</p>
                </div>
              </div>

              {/* Statut et Dates */}
              <div className="bg-festival-black rounded-lg p-4">
                <h4 className="text-festival-yellow font-bold text-sm mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Statut et délais
                </h4>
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

              {/* Achat (si effectué) */}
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
                      Montant payé : {selectedReservation.vente_montant?.toLocaleString() || 0} FCFA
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
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Note d'information */}
      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">Gestion des réservations :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Les réservations en attente bloquent le stock jusqu'à la date limite</li>
              <li>Si le client n'achète pas avant la date limite, le stock est automatiquement libéré</li>
              <li>Les réservations achetées apparaissent également dans l'onglet "Ventes"</li>
              <li>Maximum 3 réservations par client et 3 tickets par événement</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}