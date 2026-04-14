import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, verifierLimite, getNombreEvenementsActifs } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

// Import des icônes
import { 
  Upload, X, Calendar, MapPin, AlertCircle, Image, Scissors, 
  PlusCircle, Trash2, Crown, Sparkles, Building2, Sofa, Gift, Lock
} from 'lucide-react';

// Fonction de compression d'image
const compressImage = async (file, maxSizeMB = 1) => {
  return new Promise((resolve, reject) => {
    try {
      if (file.size <= maxSizeMB * 1024 * 1024) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      reader.readAsDataURL(file);
      
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            const ratio = Math.sqrt((maxSizeMB * 1024 * 1024) / file.size);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            
            let quality = 0.9;
            const compress = () => {
              canvas.toBlob((blob) => {
                if (!blob) {
                  reject(new Error('Échec de la compression'));
                  return;
                }
                if (blob.size <= maxSizeMB * 1024 * 1024 || quality <= 0.1) {
                  const compressedFile = new File([blob], file.name, {
                    type: file.type,
                    lastModified: Date.now()
                  });
                  resolve(compressedFile);
                } else {
                  quality -= 0.1;
                  canvas.toBlob(compress, file.type, quality);
                }
              }, file.type, quality);
            };
            compress();
          } catch (error) {
            reject(error);
          }
        };
        img.onerror = () => reject(new Error('Erreur de chargement image'));
      };
      reader.onerror = () => reject(new Error('Erreur de lecture fichier'));
    } catch (error) {
      reject(error);
    }
  });
};

// Catégories disponibles (toutes)
const ALL_CATEGORIES = [
  { id: 'simple', nom: 'Ticket Simple', icone: '🎫', couleur: '#FFD700' },
  { id: 'vip', nom: 'VIP', icone: '👑', couleur: '#C0C0C0' },
  { id: 'vvip', nom: 'VVIP', icone: '✨', couleur: '#FFD700' },
  { id: 'stand', nom: 'Stand', icone: '🏢', couleur: '#4CAF50' },
  { id: 'salon', nom: 'Salon', icone: '🛋️', couleur: '#9C27B0' },
  { id: 'personnalise', nom: 'Personnalisé', icone: '⭐', couleur: '#FF9800' }
];

export default function CreerEvenement() {
  const { profile, plan, upgradeToPremium } = useAuth();
  const navigate = useNavigate();
  
  console.log('CreerEvenement chargé, profile:', profile);
  console.log('Plan actuel:', plan);
  console.log('Types de tickets disponibles:', plan?.types_tickets);

  const [loading, setLoading] = useState(false);
  const [compressing, setCompressing] = useState({ affiche: false });
  const [limiteDepassee, setLimiteDepassee] = useState(false);
  const [evenementsActuels, setEvenementsActuels] = useState(0);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  
  const [formData, setFormData] = useState({
    nom: '',
    description: '',
    lieu: '',
    date_event: '',
    infos_supplementaires: ''
  });

  // =====================================================
  // CORRECTION: Filtrer les catégories selon le plan
  // =====================================================
  const getAvailableCategories = () => {
    if (!plan?.types_tickets) {
      // Par défaut, seulement simple et vip
      return ALL_CATEGORIES.filter(cat => cat.id === 'simple' || cat.id === 'vip');
    }
    return ALL_CATEGORIES.filter(cat => plan.types_tickets.includes(cat.id));
  };

  const [ticketTypes, setTicketTypes] = useState([
    {
      id: Date.now(),
      categorie: 'simple',
      nom: 'Ticket Simple',
      prix: '',
      stock: '',
      avantages: [],
      image: null,
      imagePreview: null,
      badge_couleur: '#FFD700'
    }
  ]);

  const [affiche, setAffiche] = useState(null);
  const [affichePreview, setAffichePreview] = useState(null);

  // Vérifier la limite d'événements au chargement
  useEffect(() => {
    const verifierLimiteEvenements = async () => {
      if (profile?.id) {
        const actuel = await getNombreEvenementsActifs(profile.id);
        setEvenementsActuels(actuel);
        
        const max = plan?.evenements_max === 999999 ? Infinity : (plan?.evenements_max || 2);
        if (actuel >= max) {
          setLimiteDepassee(true);
          toast.error(`Vous avez atteint la limite de ${max === Infinity ? 'illimitée' : max} événements.`);
        }
      }
    };
    
    verifierLimiteEvenements();
  }, [profile?.id, plan]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTicketTypeChange = (index, field, value) => {
    const updated = [...ticketTypes];
    updated[index][field] = value;
    setTicketTypes(updated);
  };

  const handleCategorieChange = (index, categorieId) => {
    const availableCategories = getAvailableCategories();
    const categorie = availableCategories.find(c => c.id === categorieId);
    
    if (!categorie) {
      setShowUpgradeModal(true);
      return;
    }
    
    if (categorie) {
      const updated = [...ticketTypes];
      updated[index].categorie = categorie.id;
      updated[index].nom = categorie.nom;
      updated[index].badge_couleur = categorie.couleur;
      setTicketTypes(updated);
    }
  };

  const handleTicketImageUpload = (index, e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast.error('Veuillez uploader une image');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const updated = [...ticketTypes];
        updated[index].imagePreview = reader.result;
        updated[index].image = file;
        setTicketTypes(updated);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Erreur upload:', error);
      toast.error('Erreur lors de l\'upload');
    }
  };

  const removeTicketImage = (index) => {
    const updated = [...ticketTypes];
    updated[index].image = null;
    updated[index].imagePreview = null;
    setTicketTypes(updated);
  };

  const addTicketType = () => {
    const maxTypes = plan?.evenements_max === 999999 ? 10 : (plan?.evenements_max || 5);
    if (ticketTypes.length >= maxTypes) {
      toast.error(`Maximum ${maxTypes} types de tickets`);
      return;
    }
    
    const availableCategories = getAvailableCategories();
    const defaultCategory = availableCategories[0] || { id: 'simple', nom: 'Ticket Simple', couleur: '#FFD700' };
    
    setTicketTypes([...ticketTypes, {
      id: Date.now() + Math.random(),
      categorie: defaultCategory.id,
      nom: defaultCategory.nom,
      prix: '',
      stock: '',
      avantages: [],
      image: null,
      imagePreview: null,
      badge_couleur: defaultCategory.couleur
    }]);
  };

  const removeTicketType = (index) => {
    if (ticketTypes.length <= 1) {
      toast.error('Vous devez garder au moins un type de ticket');
      return;
    }
    setTicketTypes(ticketTypes.filter((_, i) => i !== index));
  };

  const addAvantage = (index) => {
    const avantage = prompt('Entrez un avantage pour ce type de ticket:');
    if (!avantage) return;
    const updated = [...ticketTypes];
    if (!updated[index].avantages) updated[index].avantages = [];
    updated[index].avantages.push(avantage);
    setTicketTypes(updated);
  };

  const removeAvantage = (typeIndex, avantageIndex) => {
    const updated = [...ticketTypes];
    updated[typeIndex].avantages.splice(avantageIndex, 1);
    setTicketTypes(updated);
  };

  const handleFileUpload = async (e) => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast.error('Veuillez uploader une image');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => setAffichePreview(reader.result);
      reader.readAsDataURL(file);
      
      if (file.size > 1024 * 1024) {
        setCompressing(prev => ({ ...prev, affiche: true }));
        toast.loading('Compression...', { id: 'compress' });
        const compressedFile = await compressImage(file, 1);
        toast.success('Image compressée', { id: 'compress' });
        setAffiche(compressedFile);
      } else {
        setAffiche(file);
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors du traitement');
    } finally {
      setCompressing(prev => ({ ...prev, affiche: false }));
    }
  };

  const uploadImage = async (file, folder) => {
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${folder}/${fileName}`;
      const { error: uploadError } = await supabase.storage.from('evenements').upload(filePath, file);
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from('evenements').getPublicUrl(filePath);
      return publicUrl;
    } catch (error) {
      console.error('Upload error:', error);
      throw error;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      // Vérifier à nouveau la limite avant soumission
      const maxEvents = plan?.evenements_max === 999999 ? Infinity : (plan?.evenements_max || 2);
      if (limiteDepassee) {
        toast.error(`Vous avez atteint la limite de ${maxEvents === Infinity ? 'illimitée' : maxEvents} événements.`);
        setShowUpgradeModal(true);
        return;
      }
      
      if (!affiche) {
        toast.error('Veuillez uploader l\'affiche');
        return;
      }
      if (!formData.nom || !formData.lieu || !formData.date_event) {
        toast.error('Veuillez remplir tous les champs obligatoires');
        return;
      }
      
      // Vérifier que tous les types de tickets ont les champs requis
      for (const ticket of ticketTypes) {
        if (!ticket.nom || !ticket.prix || !ticket.stock) {
          toast.error('Veuillez remplir tous les champs pour chaque type');
          return;
        }
        if (!ticket.image) {
          toast.error(`Veuillez uploader une image pour ${ticket.nom}`);
          return;
        }
      }
      
      setLoading(true);
      toast.loading('Création...', { id: 'create' });
      
      const afficheUrl = await uploadImage(affiche, 'affiches');
      
      const { data: eventData, error: eventError } = await supabase
        .from('evenements')
        .insert({
          organisateur_id: profile.id,
          nom: formData.nom,
          description: formData.description || null,
          lieu: formData.lieu,
          date_event: formData.date_event,
          affiche_url: afficheUrl,
          infos_supplementaires: formData.infos_supplementaires || null,
          est_actif: true
        })
        .select()
        .single();
        
      if (eventError) throw eventError;
      
      for (const ticket of ticketTypes) {
        const ticketImageUrl = await uploadImage(ticket.image, 'tickets');
        const { error: typeError } = await supabase
          .from('ticket_types')
          .insert({
            evenement_id: eventData.id,
            categorie: ticket.categorie,
            nom: ticket.nom,
            description: ticket.description || null,
            prix: parseInt(ticket.prix),
            stock: parseInt(ticket.stock),
            stock_initial: parseInt(ticket.stock),
            avantages: ticket.avantages || [],
            image_url: ticketImageUrl,
            badge_couleur: ticket.badge_couleur
          });
        if (typeError) throw typeError;
      }
      
      toast.success('Événement créé !', { id: 'create' });
      navigate('/organisateur/dashboard');
      
    } catch (error) {
      console.error('Erreur:', error);
      toast.error(error.message || 'Erreur lors de la création', { id: 'create' });
    } finally {
      setLoading(false);
    }
  };

  const handleUpgradeClick = () => {
    setShowUpgradeModal(false);
    upgradeToPremium();
  };

  const availableCategories = getAvailableCategories();

  // Si la limite est dépassée, afficher un message
  if (limiteDepassee) {
    return (
      <div className="min-h-screen bg-festival-black py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-yellow/30 text-center">
            <Lock className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Limite d'événements atteinte</h2>
            <p className="text-gray-400 mb-6">
              Vous avez atteint la limite de {plan?.evenements_max === 999999 ? 'illimitée' : (plan?.evenements_max || 2)} événements avec votre plan {plan?.nom || 'actuel'}.
            </p>
            <button
              onClick={() => navigate('/organisateur/dashboard')}
              className="bg-festival-yellow text-festival-black px-8 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Retour au tableau de bord
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Rendu normal du formulaire
  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Modal d'upgrade */}
        {showUpgradeModal && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Crown className="h-5 w-5 text-festival-yellow" />
                  Fonctionnalité non disponible
                </h3>
                <button onClick={() => setShowUpgradeModal(false)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
              </div>
              <div className="text-center mb-6">
                <Lock className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
                <p className="text-gray-300 mb-4">
                  Ce type de ticket n'est pas disponible dans votre plan actuel.
                </p>
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-4">
                  <p className="text-festival-yellow font-bold">✨ Votre plan : {plan?.nom || 'Basique'}</p>
                  <p className="text-sm text-gray-300 mt-1">
                    Types disponibles : {plan?.types_tickets?.map(t => {
                      switch(t) {
                        case 'simple': return 'Simple';
                        case 'vip': return 'VIP';
                        case 'vvip': return 'VVIP';
                        case 'stand': return 'Stand';
                        case 'salon': return 'Salon';
                        case 'personnalise': return 'Personnalisé';
                        default: return t;
                      }
                    }).join(', ') || 'Simple, VIP'}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button onClick={handleUpgradeClick} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition">
                    Voir les plans
                  </button>
                  <button onClick={() => setShowUpgradeModal(false)} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">
                    Plus tard
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="bg-festival-dark rounded-xl p-8 border border-festival-gray">
          <div className="flex justify-between items-center mb-2">
            <h1 className="text-3xl font-bold text-white">Créer un événement</h1>
            <div className="text-right">
              <span className="text-sm text-gray-400">Plan {plan?.nom || 'Basique'}</span>
              <p className="text-xs text-gray-500">Événements: {evenementsActuels}/{plan?.evenements_max === 999999 ? '∞' : (plan?.evenements_max || 2)}</p>
            </div>
          </div>
          <p className="text-gray-400 mb-8">Créez votre événement avec plusieurs types de tickets</p>
          
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Informations générales */}
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-festival-yellow border-b border-festival-gray pb-2">
                Informations générales
              </h2>
              
              <div>
                <label className="block text-gray-300 mb-2">Nom de l'événement *</label>
                <input
                  type="text"
                  name="nom"
                  value={formData.nom}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-300 mb-2">Description</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows="4"
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="Description de l'événement..."
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-gray-300 mb-2">Lieu *</label>
                  <input
                    type="text"
                    name="lieu"
                    value={formData.lieu}
                    onChange={handleInputChange}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-gray-300 mb-2">Date et heure *</label>
                  <input
                    type="datetime-local"
                    name="date_event"
                    value={formData.date_event}
                    onChange={handleInputChange}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 mb-2">Infos supplémentaires sur le lieu</label>
                <input
                  type="text"
                  name="infos_supplementaires"
                  value={formData.infos_supplementaires}
                  onChange={handleInputChange}
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  placeholder="Ex: Entrée côté rue, parking disponible..."
                />
              </div>
            </div>

            {/* Affiche */}
            <div className="space-y-6">
              <h2 className="text-xl font-bold text-festival-yellow border-b border-festival-gray pb-2">
                Affiche de l'événement
              </h2>
              
              <div className="border-2 border-dashed border-festival-gray rounded-lg p-8 text-center hover:border-festival-yellow transition relative">
                {!affichePreview ? (
                  <>
                    <Image className="h-12 w-12 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400 mb-2">Cliquez pour choisir l'affiche</p>
                    <p className="text-sm text-gray-500">Tous formats d'image (max 5 Mo)</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </>
                ) : (
                  <div className="relative">
                    {compressing.affiche && (
                      <div className="absolute inset-0 bg-black/70 rounded-lg flex items-center justify-center z-10">
                        <Scissors className="h-8 w-8 text-festival-yellow animate-bounce" />
                      </div>
                    )}
                    <img src={affichePreview} alt="Aperçu" className="max-h-48 mx-auto rounded-lg" />
                    <button
                      type="button"
                      onClick={() => { setAffiche(null); setAffichePreview(null); }}
                      className="absolute top-2 right-2 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Types de tickets */}
            <div className="space-y-6">
              <div className="flex justify-between items-center border-b border-festival-gray pb-2">
                <h2 className="text-xl font-bold text-festival-yellow">Types de tickets</h2>
                <button
                  type="button"
                  onClick={addTicketType}
                  className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 text-sm"
                >
                  <PlusCircle className="h-4 w-4" /> Ajouter ({ticketTypes.length}/{(plan?.evenements_max === 999999 ? 10 : (plan?.evenements_max || 5))})
                </button>
              </div>

              {ticketTypes.map((ticket, index) => {
                // Filtrer les catégories disponibles selon le plan
                const categoriesFiltrees = availableCategories;
                
                return (
                  <div key={ticket.id} className="bg-festival-black rounded-xl p-6 border border-festival-gray relative">
                    {ticketTypes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTicketType(index)}
                        className="absolute -top-3 -right-3 bg-festival-red text-white p-2 rounded-full hover:bg-red-600 transition z-10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                      {/* Colonne 1 */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-gray-300 mb-2">Catégorie *</label>
                          <select
                            value={ticket.categorie}
                            onChange={(e) => handleCategorieChange(index, e.target.value)}
                            className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                          >
                            {categoriesFiltrees.map(cat => (
                              <option key={cat.id} value={cat.id}>{cat.icone} {cat.nom}</option>
                            ))}
                          </select>
                          {!plan?.types_tickets?.includes(ticket.categorie) && ticket.categorie !== 'simple' && ticket.categorie !== 'vip' && (
                            <p className="text-xs text-festival-yellow mt-1 flex items-center gap-1">
                              <Lock className="h-3 w-3" /> Non disponible dans votre plan
                            </p>
                          )}
                        </div>
                        <div>
                          <label className="block text-gray-300 mb-2">Image *</label>
                          <div className="border-2 border-dashed border-festival-gray rounded-lg p-4 text-center hover:border-festival-yellow transition relative">
                            {!ticket.imagePreview ? (
                              <>
                                <Image className="h-8 w-8 text-gray-500 mx-auto mb-2" />
                                <p className="text-xs text-gray-400">Cliquez pour uploader</p>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleTicketImageUpload(index, e)}
                                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                />
                              </>
                            ) : (
                              <div className="relative">
                                <img src={ticket.imagePreview} alt="Ticket" className="max-h-24 mx-auto rounded-lg" />
                                <button
                                  type="button"
                                  onClick={() => removeTicketImage(index)}
                                  className="absolute top-1 right-1 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Colonne 2 */}
                      <div className="space-y-4">
                        <div>
                          <label className="block text-gray-300 mb-2">Nom *</label>
                          <input
                            type="text"
                            value={ticket.nom}
                            onChange={(e) => handleTicketTypeChange(index, 'nom', e.target.value)}
                            className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-gray-300 mb-2">Description</label>
                          <input
                            type="text"
                            value={ticket.description || ''}
                            onChange={(e) => handleTicketTypeChange(index, 'description', e.target.value)}
                            className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                            placeholder="Description"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-gray-300 mb-2">Prix *</label>
                            <input
                              type="number"
                              value={ticket.prix}
                              onChange={(e) => handleTicketTypeChange(index, 'prix', e.target.value)}
                              min="0"
                              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                              required
                            />
                          </div>
                          <div>
                            <label className="block text-gray-300 mb-2">Stock *</label>
                            <input
                              type="number"
                              value={ticket.stock}
                              onChange={(e) => handleTicketTypeChange(index, 'stock', e.target.value)}
                              min="1"
                              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* Colonne 3 */}
                      <div>
                        <label className="block text-gray-300 mb-2">Avantages</label>
                        <div className="bg-festival-dark rounded-lg p-4 border border-festival-gray">
                          {ticket.avantages?.length > 0 ? (
                            <div className="space-y-2 mb-4">
                              {ticket.avantages.map((avantage, idx) => (
                                <div key={idx} className="flex items-center justify-between bg-festival-black p-2 rounded">
                                  <span className="text-sm text-gray-300">{avantage}</span>
                                  <button
                                    type="button"
                                    onClick={() => removeAvantage(index, idx)}
                                    className="text-festival-red hover:text-red-400"
                                  >
                                    <X className="h-4 w-4" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-gray-500 text-sm text-center mb-4">Aucun avantage</p>
                          )}
                          <button
                            type="button"
                            onClick={() => addAvantage(index)}
                            className="w-full bg-festival-yellow/20 text-festival-yellow py-2 rounded-lg hover:bg-festival-yellow/30 transition flex items-center justify-center gap-2 text-sm"
                          >
                            <Gift className="h-4 w-4" /> Ajouter
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Badge de couleur */}
                    <div className="mt-4 pt-4 border-t border-festival-gray flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-sm">Couleur:</span>
                        <input
                          type="color"
                          value={ticket.badge_couleur}
                          onChange={(e) => handleTicketTypeChange(index, 'badge_couleur', e.target.value)}
                          className="w-8 h-8 rounded cursor-pointer"
                        />
                      </div>
                      <div
                        className="px-3 py-1 rounded-full text-xs font-bold"
                        style={{ backgroundColor: ticket.badge_couleur, color: '#000' }}
                      >
                        {availableCategories.find(c => c.id === ticket.categorie)?.icone} {ticket.nom}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Note finale */}
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
                <div className="text-sm text-gray-300">
                  <p className="font-bold text-festival-yellow">Note :</p>
                  <ul className="list-disc list-inside space-y-1 text-xs">
                    <li>Types de tickets disponibles dans votre plan : {availableCategories.map(c => c.nom).join(', ')}</li>
                    <li>Vous avez utilisé {evenementsActuels}/{plan?.evenements_max === 999999 ? '∞' : (plan?.evenements_max || 2)} événements sur votre quota</li>
                    <li>Limite de {plan?.evenements_max === 999999 ? '10' : (plan?.evenements_max || 5)} types de tickets maximum</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Boutons */}
            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <button
                type="submit"
                disabled={loading || compressing.affiche || limiteDepassee}
                className="flex-1 bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 text-lg"
              >
                {loading ? 'Création...' : 'Créer l\'événement'}
              </button>
              <button
                type="button"
                onClick={() => navigate('/organisateur/dashboard')}
                className="flex-1 border border-festival-gray text-gray-300 font-bold py-4 rounded-lg hover:bg-festival-gray transition text-lg"
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}