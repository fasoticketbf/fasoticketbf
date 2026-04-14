import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  Calendar, MapPin, Clock, AlertCircle, ArrowLeft, Phone, 
  Crown, Sparkles, Building2, Sofa, Ticket, Check,
  Gift, Users, Star, Percent, Tag, Award, Loader, CheckCircle, XCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';

export default function TicketDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [ticketTypes, setTicketTypes] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [selectedType, setSelectedType] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showContact, setShowContact] = useState(false);
  const [organisateurPlan, setOrganisateurPlan] = useState(null);
  
  const [promoCode, setPromoCode] = useState('');
  const [checkingPromo, setCheckingPromo] = useState(false);
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState(null);
  const [prixAffiche, setPrixAffiche] = useState(null);
  const [activePromotionId, setActivePromotionId] = useState(null);

  useEffect(() => {
    fetchEventAndTickets();
    fetchPromotions();
  }, [id]);

  const fetchEventAndTickets = async () => {
    try {
      setLoading(true);
      setError(null);

      // Récupérer l'événement
      const { data: eventData, error: eventError } = await supabase
        .from('evenements')
        .select(`
          *,
          profiles:organisateur_id (
            nom_structure,
            num_orange,
            nom_paiement,
            telephone,
            plan_id
          )
        `)
        .eq('id', id)
        .single();

      if (eventError) {
        if (eventError.code === 'PGRST116') {
          setError('Événement non trouvé');
        } else {
          throw eventError;
        }
        setLoading(false);
        return;
      }
      
      setEvent(eventData);

      // Récupérer le plan de l'organisateur pour connaître les types de tickets disponibles
      if (eventData.profiles?.plan_id) {
        const { data: planData, error: planError } = await supabase
          .from('plans')
          .select('*')
          .eq('id', eventData.profiles.plan_id)
          .single();
        
        if (!planError && planData) {
          setOrganisateurPlan(planData);
        }
      }

      // Récupérer les types de tickets
      const { data: typesData, error: typesError } = await supabase
        .from('ticket_types')
        .select('*')
        .eq('evenement_id', id)
        .order('prix', { ascending: true });

      if (typesError) throw typesError;
      
      // Filtrer les types de tickets selon le plan de l'organisateur
      let filteredTypes = typesData || [];
      
      if (organisateurPlan) {
        filteredTypes = filteredTypes.filter(type => {
          switch(type.categorie) {
            case 'simple': return organisateurPlan.type_simple;
            case 'vip': return organisateurPlan.type_vip;
            case 'vvip': return organisateurPlan.type_vvip;
            case 'stand': return organisateurPlan.type_stand;
            case 'salon': return organisateurPlan.type_salon;
            case 'personnalise': return organisateurPlan.type_personnalise;
            default: return true;
          }
        });
      }
      
      setTicketTypes(filteredTypes || []);
      
      if (filteredTypes && filteredTypes.length > 0) {
        setSelectedType(filteredTypes[0]);
        setPrixAffiche(filteredTypes[0].prix);
      }

    } catch (error) {
      console.error('Erreur:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchPromotions = async () => {
    try {
      const now = new Date().toISOString();
      
      const { data, error } = await supabase
        .from('promotions')
        .select('*')
        .eq('evenement_id', id)
        .eq('est_actif', true)
        .lte('date_debut', now)
        .gte('date_fin', now)
        .or('quantite_max.is.null', 'quantite_utilisee.lt.quantite_max');

      if (error) throw error;
      
      setPromotions(data || []);
    } catch (error) {
      console.error('Erreur chargement promotions:', error);
    }
  };

  const checkPromoCode = async () => {
    if (!promoCode.trim()) {
      setPromoError(null);
      setPromoResult(null);
      setActivePromotionId(null);
      if (selectedType) setPrixAffiche(selectedType.prix);
      return;
    }

    if (!selectedType) {
      toast.error('Veuillez d\'abord sélectionner un type de ticket');
      return;
    }

    setCheckingPromo(true);
    setPromoError(null);
    setPromoResult(null);

    try {
      const { data, error } = await supabase
        .rpc('check_promo_code', {
          p_code: promoCode.toUpperCase(),
          p_evenement_id: id,
          p_ticket_type_id: selectedType.id,
          p_prix_original: selectedType.prix
        });

      if (error) throw error;

      if (data.success) {
        setActivePromotionId(data.promotion_id);
        setPrixAffiche(data.prix_calcule);
        setPromoResult({
          success: true,
          message: data.message,
          prix: data.prix_calcule,
          reduction: selectedType.prix - data.prix_calcule
        });
        setPromoError(null);
        toast.success(data.message);
      } else {
        setActivePromotionId(null);
        setPrixAffiche(selectedType.prix);
        setPromoResult(null);
        setPromoError(data.error);
        toast.error(data.error);
      }
    } catch (error) {
      console.error('Erreur vérification promo:', error);
      setPromoError('Erreur lors de la vérification du code');
      setActivePromotionId(null);
      setPrixAffiche(selectedType.prix);
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleTypeSelect = (type) => {
    if (type.stock <= 0) return;
    setSelectedType(type);
    setPrixAffiche(type.prix);
    setPromoCode('');
    setPromoResult(null);
    setPromoError(null);
    setActivePromotionId(null);
  };

  const getIconeForCategorie = (categorie) => {
    switch(categorie) {
      case 'simple': return <Ticket className="h-5 w-5" />;
      case 'vip': return <Crown className="h-5 w-5" />;
      case 'vvip': return <Sparkles className="h-5 w-5" />;
      case 'stand': return <Building2 className="h-5 w-5" />;
      case 'salon': return <Sofa className="h-5 w-5" />;
      case 'personnalise': return <Star className="h-5 w-5" />;
      default: return <Ticket className="h-5 w-5" />;
    }
  };

  const formatDate = (date) => {
    return format(new Date(date), 'EEEE dd MMMM yyyy à HH:mm', { locale: fr });
  };

  const formatDateShort = (date) => {
    return format(new Date(date), 'dd/MM/yyyy', { locale: fr });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-festival-black">
        <Loader className="h-16 w-16 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Événement non disponible</h2>
            <p className="text-gray-400 mb-6">
              {error || 'Désolé, cet événement n\'est pas disponible.'}
            </p>
            <button
              onClick={() => navigate('/boutique')}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Retour à la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isPastEvent = new Date(event.date_event) < new Date();
  const economie = selectedType?.prix && prixAffiche ? selectedType.prix - prixAffiche : 0;
  const pourcentageReduction = selectedType?.prix && economie > 0 ? Math.round((economie / selectedType.prix) * 100) : 0;

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        <button
          onClick={() => navigate('/boutique')}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-8"
        >
          <ArrowLeft className="h-5 w-5" />
          Retour à la boutique
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Colonne gauche - Informations */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-festival-dark rounded-xl overflow-hidden border border-festival-gray">
              <img
                src={event.affiche_url}
                alt={event.nom}
                className="w-full h-auto"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'https://via.placeholder.com/800x400?text=FASO+TICKET';
                }}
              />
            </div>

            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <h3 className="text-lg font-bold text-white mb-4">À propos de l'événement</h3>
              <p className="text-gray-400">
                {event.description || 'Aucune description disponible.'}
              </p>
            </div>

            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <h3 className="text-lg font-bold text-white mb-4">Informations pratiques</h3>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-festival-yellow mt-1" />
                  <div>
                    <p className="text-white font-medium">Date et heure</p>
                    <p className="text-gray-400">{formatDate(event.date_event)}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-festival-yellow mt-1" />
                  <div>
                    <p className="text-white font-medium">Lieu</p>
                    <p className="text-gray-400">{event.lieu}</p>
                    {event.infos_supplementaires && (
                      <p className="text-sm text-gray-500 mt-1 italic">
                        {event.infos_supplementaires}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Colonne droite - Tickets */}
          <div className="space-y-6">
            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <h1 className="text-2xl font-bold text-white mb-2">{event.nom}</h1>
              <p className="text-festival-yellow">
                {event.profiles?.nom_structure}
              </p>
            </div>

            {/* Section promotions globales */}
            {promotions.some(p => p.ticket_type_id === null) && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-4">
                <div className="flex gap-3">
                  <Award className="h-5 w-5 text-green-500 flex-shrink-0" />
                  <div>
                    <h3 className="text-white font-bold text-sm">Promotion générale</h3>
                    <p className="text-gray-300 text-xs mt-1">
                      {promotions.filter(p => p.ticket_type_id === null).map((p, idx) => (
                        <span key={p.id}>
                          {idx > 0 && ' • '}
                          {p.type === 'percentage' && `-${p.valeur}%`}
                          {p.type === 'fixed' && `-${p.valeur.toLocaleString()} FCFA`}
                          {p.type === 'special_price' && `Prix spécial: ${p.valeur.toLocaleString()} FCFA`}
                          {p.quantite_max && ` (plus que ${p.quantite_max - (p.quantite_utilisee || 0)})`}
                        </span>
                      ))}
                    </p>
                    <p className="text-gray-400 text-xs mt-2">
                      Valable jusqu'au {formatDateShort(promotions[0]?.date_fin)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <h3 className="text-lg font-bold text-white mb-4">Choisissez votre ticket</h3>
              
              <div className="space-y-4">
                {ticketTypes.map((type) => {
                  const isSelected = selectedType?.id === type.id;
                  const stockStatus = type.stock <= 0 ? 'Épuisé' : 
                                    type.stock <= 5 ? 'Plus que ' + type.stock : 'Disponible';
                  const stockColor = type.stock <= 0 ? 'text-festival-red' :
                                    type.stock <= 5 ? 'text-yellow-500' : 'text-green-500';

                  return (
                    <div
                      key={type.id}
                      onClick={() => !isPastEvent && handleTypeSelect(type)}
                      className={`relative p-4 rounded-lg border-2 cursor-pointer transition ${
                        isSelected 
                          ? 'border-festival-yellow bg-festival-yellow/10' 
                          : 'border-festival-gray bg-festival-black hover:border-festival-yellow/50'
                      } ${(type.stock <= 0 || isPastEvent) ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      <div className="absolute -top-3 left-4 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1"
                           style={{ backgroundColor: type.badge_couleur, color: '#000' }}>
                        {getIconeForCategorie(type.categorie)}
                        <span className="ml-1">{type.nom}</span>
                      </div>

                      <div className="mt-4">
                        <div className="flex justify-between items-start mb-2">
                          <div>
                            {type.description && (
                              <p className="text-sm text-gray-400">{type.description}</p>
                            )}
                          </div>
                          <span className={`text-xs font-bold ${stockColor}`}>
                            {stockStatus}
                          </span>
                        </div>

                        <div className="my-3">
                          <img
                            src={type.image_url}
                            alt={type.nom}
                            className="h-16 object-contain rounded"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.src = 'https://via.placeholder.com/64?text=+';
                            }}
                          />
                        </div>

                        {type.avantages && type.avantages.length > 0 && (
                          <div className="space-y-1 mt-2">
                            {type.avantages.map((avantage, idx) => (
                              <div key={idx} className="flex items-center gap-2 text-xs">
                                <Gift className="h-3 w-3 text-festival-yellow" />
                                <span className="text-gray-300">{avantage}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-3 pt-3 border-t border-festival-gray flex justify-between items-center">
                          <div>
                            <span className="text-gray-400 text-sm">Prix</span>
                            {isSelected && economie > 0 ? (
                              <div className="flex flex-col items-start">
                                <span className="text-sm text-gray-500 line-through">
                                  {type.prix.toLocaleString()} FCFA
                                </span>
                                <span className="text-xl font-bold text-festival-yellow">
                                  {prixAffiche.toLocaleString()} FCFA
                                </span>
                                <span className="text-xs text-green-500">
                                  Économie: {economie.toLocaleString()} FCFA
                                </span>
                              </div>
                            ) : (
                              <span className="text-xl font-bold text-festival-yellow">
                                {type.prix.toLocaleString()} FCFA
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {ticketTypes.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-gray-400">Aucun type de ticket disponible pour cet événement</p>
                </div>
              )}
            </div>

            {/* Section code promo - visible même si épuisé */}
            {selectedType && !isPastEvent && ticketTypes.length > 0 && (
              <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
                <label className="block text-gray-300 mb-2 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-festival-yellow" />
                  Code promo
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => {
                      setPromoCode(e.target.value.toUpperCase());
                      setPromoError(null);
                      setPromoResult(null);
                      if (!e.target.value && selectedType) {
                        setPrixAffiche(selectedType.prix);
                        setActivePromotionId(null);
                      }
                    }}
                    placeholder="Entrez votre code promo"
                    className="flex-1 bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none uppercase"
                    disabled={checkingPromo}
                  />
                  <button
                    type="button"
                    onClick={checkPromoCode}
                    disabled={checkingPromo || !promoCode.trim() || !selectedType}
                    className="px-4 py-3 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {checkingPromo ? <Loader className="h-5 w-5 animate-spin" /> : 'Appliquer'}
                  </button>
                </div>
                
                {promoError && (
                  <div className="mt-2 flex items-center gap-2 text-festival-red text-sm">
                    <XCircle className="h-4 w-4" />
                    <span>{promoError}</span>
                  </div>
                )}
                
                {promoResult && promoResult.success && (
                  <div className="mt-2 flex items-center gap-2 text-green-500 text-sm">
                    <CheckCircle className="h-4 w-4" />
                    <span>{promoResult.message}</span>
                  </div>
                )}
                
                <p className="text-xs text-gray-500 mt-2">
                  Saisissez votre code promo et cliquez sur "Appliquer" pour bénéficier de la réduction.
                </p>
              </div>
            )}

            {selectedType && ticketTypes.length > 0 && (
              <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
                {!isPastEvent && selectedType.stock > 0 ? (
                  <Link
                    to={`/acheter/${event.id}?type=${selectedType.id}${activePromotionId ? `&promoId=${activePromotionId}&prix=${prixAffiche}` : ''}`}
                    className="block w-full bg-festival-yellow text-festival-black text-center font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-lg"
                  >
                    Acheter {selectedType.nom} {economie > 0 && `(${prixAffiche.toLocaleString()} FCFA)`}
                  </Link>
                ) : isPastEvent ? (
                  <button
                    disabled
                    className="w-full bg-gray-600 text-gray-300 font-bold py-4 rounded-lg cursor-not-allowed text-lg"
                  >
                    Événement terminé
                  </button>
                ) : (
                  <button
                    disabled
                    className="w-full bg-gray-600 text-gray-300 font-bold py-4 rounded-lg cursor-not-allowed text-lg"
                  >
                    {selectedType.nom} - Épuisé
                  </button>
                )}

                <button
                  onClick={() => setShowContact(!showContact)}
                  className="w-full mt-4 text-gray-400 hover:text-festival-yellow transition text-sm"
                >
                  {showContact ? 'Masquer les contacts' : 'Contacter l\'organisateur'}
                </button>

                {showContact && (
                  <div className="mt-4 p-4 bg-festival-black rounded-lg border border-festival-gray">
                    <h4 className="text-white font-bold mb-3">Contacts organisateur</h4>
                    <div className="space-y-2">
                      {event.profiles?.telephone && (
                        <div className="flex items-center gap-2 text-gray-400">
                          <Phone className="h-4 w-4 text-festival-yellow" />
                          <a href={`tel:${event.profiles.telephone}`} className="hover:text-festival-yellow">
                            {event.profiles.telephone}
                          </a>
                        </div>
                      )}
                      {event.profiles?.num_orange && (
                        <div className="flex items-center gap-2 text-gray-400">
                          <span className="text-festival-yellow font-bold">OM:</span>
                          <span>{event.profiles.num_orange} ({event.profiles.nom_paiement})</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0" />
                <p className="text-sm text-gray-300">
                  <span className="font-bold text-festival-red">Important :</span> Chaque ticket est unique et sera vérifié à l'entrée. 
                  Ne partagez pas votre QR code.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}