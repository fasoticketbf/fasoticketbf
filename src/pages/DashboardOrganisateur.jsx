import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, getServerTime, verifierLimite, getNombreEvenementsActifs, getNombreAgentsActifs, getNombreCodesGeneres, updatePartenaireStatsApresCreation, updatePartenaireStatsApresSuppression, disableExpiredCodes } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  PlusCircle, Ticket, TrendingUp, Calendar, Eye, Edit, QrCode, 
  RefreshCw, AlertCircle, Users, Clock, UserPlus, Loader, LogOut,
  Trash2, Save, X, Download, Copy, MessageCircle, CheckCircle, 
  Building2, Crown, Sparkles, Sofa, Gift, Phone, Mail, MapPin,
  Award, Code, Copy as CopyIcon, Check, Percent, Tag, Star,
  ChevronDown, ChevronUp, History, Archive, BarChart3, PieChart,
  AlertTriangle, Upload, Image as ImageIcon, Lock, Crown as CrownIcon,
  BadgeCheck, CalendarClock, AlertOctagon, ShoppingCart, LayoutDashboard,
  WifiOff, Menu, Home, Smartphone
} from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import html2canvas from 'html2canvas';
import CodeGenerator from '../components/CodeGenerator';
import PromotionManager from '../components/PromotionManager';
import TicketDisplay from '../components/TicketDisplay';
import TicketDisplayAchat from '../components/TicketDisplayAchat';
import TicketsReservesTab from '../components/TicketsReservesTab';
import { 
  formatLocalDate, 
  formatShortDate, 
  formatLongDate,
  getUserTimeZone,
  getUserUTCOffset,
  isExpired as isDateExpired,
  getTimeRemaining
} from '../utils/dateFormatter';
import toast from 'react-hot-toast';
import generateFullReportPDF from '../components/ExportVentesPDF';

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

// =====================================================
// CONFIGURATION ADAPTATIVE
// =====================================================
const ADAPTIVE_CONFIG = {
  buttonMinHeight: device.isMobile ? 48 : 40,
  tableMinWidth: device.isMobile ? 800 : 600,
  modalWidth: device.isMobile ? '95%' : '90%',
  maxRetries: device.isMobile ? 3 : 2
};

// =====================================================
// FORMATAGE POUR DATETIME-LOCAL
// =====================================================
const formatDateForDateTimeLocal = (dateString) => {
  if (!dateString) return '';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  } catch (error) {
    console.error('Erreur formatage date:', error);
    return '';
  }
};

export default function DashboardOrganisateur() {
  const { profile, signOut, initialized, plan, upgradeToPremium, isFeatureAvailable, refreshPlan } = useAuth();
  const navigate = useNavigate();
  
  // ========== ÉTATS ==========
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [serverTime, setServerTime] = useState(null);
  const [showContactModal, setShowContactModal] = useState(false);
  const [featureBlockedMessage, setFeatureBlockedMessage] = useState('');
  const [networkError, setNetworkError] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  
  const [stats, setStats] = useState({
    totalVentes: 0,
    totalRevenus: 0,
    totalEvenements: 0,
    totalEvenementsPasses: 0,
    totalScans: 0,
    totalAgents: 0,
    totalCodes: 0,
    totalCodesUsed: 0,
    totalCodesExpired: 0,
    totalPromotions: 0,
    activePromotions: 0,
    ventesAvecPromo: 0,
    ventesSansPromo: 0,
    ventesViaCodes: 0
  });
  
  const [evenements, setEvenements] = useState([]);
  const [evenementsPasses, setEvenementsPasses] = useState([]);
  const [ventes, setVentes] = useState([]);
  const [agents, setAgents] = useState([]);
  const [codes, setCodes] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [dateExpiration, setDateExpiration] = useState(null);
  const [compteExpire, setCompteExpire] = useState(false);
  const [expirationDays, setExpirationDays] = useState(0);
  const [expirationPercentage, setExpirationPercentage] = useState(100);
  const [showHistorique, setShowHistorique] = useState(false);
  const [showStatsDetail, setShowStatsDetail] = useState(false);
  const [showCodesDetail, setShowCodesDetail] = useState(false);
  
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [userTimeZone, setUserTimeZone] = useState('');
  const [userUTCOffset, setUserUTCOffset] = useState('');
  
  const [limites, setLimites] = useState({
    evenements: { actuel: 0, max: 2 },
    agents: { actuel: 0, max: 2 },
    codes: { actuel: 0, max: 5 }
  });
  
  const [deletingEvent, setDeletingEvent] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);
  const [editFormData, setEditFormData] = useState({
    nom: '',
    description: '',
    lieu: '',
    date_event: '',
    infos_supplementaires: ''
  });
  const [editTicketTypes, setEditTicketTypes] = useState([]);
  const [savingEvent, setSavingEvent] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [downloadingTicket, setDownloadingTicket] = useState(null);
  const [showCodeGenerator, setShowCodeGenerator] = useState(false);
  const [showPromotionManager, setShowPromotionManager] = useState(false);
  const [selectedEventForPromo, setSelectedEventForPromo] = useState(null);
  const [copiedCode, setCopiedCode] = useState(null);
  const [codesLoading, setCodesLoading] = useState(false);
  const [promotionsLoading, setPromotionsLoading] = useState(false);
  const [expandedEvent, setExpandedEvent] = useState(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [deletingCodeId, setDeletingCodeId] = useState(null);
  const [uploadingTicketImage, setUploadingTicketImage] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [featureBlocker, setFeatureBlocker] = useState(null);
  const [upgradeInProgress, setUpgradeInProgress] = useState(false);
  const [showFullCodesList, setShowFullCodesList] = useState(false);
  
  const downloadInProgress = useRef(false);
  const mountedRef = useRef(true);
  const dataFetchInProgress = useRef(false);
  const realtimeSubscriptionRef = useRef(null);
  const serverTimeIntervalRef = useRef(null);
  const expirationIntervalRef = useRef(null);

  // =====================================================
  // HEURE SERVEUR
  // =====================================================
  const refreshServerTime = useCallback(async () => {
    const time = await getServerTime();
    setServerTime(time);
    return time;
  }, []);

  useEffect(() => {
    refreshServerTime();
    serverTimeIntervalRef.current = setInterval(refreshServerTime, 60000);
    return () => {
      if (serverTimeIntervalRef.current) clearInterval(serverTimeIntervalRef.current);
    };
  }, [refreshServerTime]);

  // =====================================================
  // DÉTECTION DU FUSEAU HORAIRE
  // =====================================================
  useEffect(() => {
    setUserTimeZone(getUserTimeZone());
    setUserUTCOffset(getUserUTCOffset());
  }, []);

  // =====================================================
  // SURVEILLANCE RÉSEAU
  // =====================================================
  useEffect(() => {
    const handleOffline = () => {
      setNetworkError(true);
      setIsOffline(true);
    };
    const handleOnline = () => {
      setNetworkError(false);
      setIsOffline(false);
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    setIsOffline(!navigator.onLine);
    
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // =====================================================
  // VÉRIFICATION D'EXPIRATION D'UN CODE
  // =====================================================
  const isCodeExpired = useCallback((expiresAt) => {
    return isDateExpired(expiresAt);
  }, []);

  const isCodeUsed = (utilisationsRestantes) => {
    return utilisationsRestantes <= 0;
  };

  // =====================================================
  // DÉSACTIVATION DES CODES EXPIRÉS
  // =====================================================
  const disableExpiredCodesInDB = useCallback(async () => {
    try {
      const affectedRows = await disableExpiredCodes();
      if (affectedRows > 0) {
        console.log(`📅 ${affectedRows} code(s) expiré(s) désactivé(s)`);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur désactivation codes expirés:', error);
      return false;
    }
  }, []);

  // =====================================================
  // PLAN DE SÉCURITÉ
  // =====================================================
  const safePlan = useMemo(() => {
    if (!plan) {
      return {
        id: null,
        nom: 'Basique',
        evenements_max: 2,
        agents_max: 2,
        codes_max: 5,
        duree_jours: 30,
        prix: 30000,
        export_avance: false,
        peut_modifier_evenement: false,
        peut_creer_code_promo: false,
        statistiques_avancees: false,
        visible_a_la_une: false,
        visible_a_la_boutique: true,
        type_simple: true,
        type_vip: true,
        type_vvip: false,
        type_stand: false,
        type_salon: false,
        type_personnalise: false,
        avantages_personnalises: []
      };
    }
    return plan;
  }, [plan]);

  const isPremiumPlan = () => {
    return safePlan.nom?.toLowerCase() === 'premium';
  };

  // =====================================================
  // GESTION DES FONCTIONNALITÉS BLOQUÉES
  // =====================================================
  const handleFeatureBlocked = (featureName) => {
    setFeatureBlockedMessage(featureName);
    setShowContactModal(true);
  };

  const handleWhatsAppPrincipal = () => {
    window.open('https://wa.me/22607396519', '_blank');
  };

  const handleWhatsAppSecondaire = () => {
    window.open('https://wa.me/22601765372', '_blank');
  };

  const handleEmailContact = () => {
    window.location.href = 'mailto:fasoticket@yahoo.com';
  };

  // =====================================================
  // EXPORT PDF
  // =====================================================
  const handleExportPDF = async () => {
    if (!safePlan.export_avance) {
      handleFeatureBlocked("L'export PDF");
      return;
    }
    
    if ((!ventes || ventes.length === 0) && (!evenements || evenements.length === 0)) {
      toast.error('Aucune donnée à exporter');
      return;
    }
    
    if (exporting) {
      toast.info('Export en cours...');
      return;
    }
    
    setExporting(true);
    const loadingToast = toast.loading('Génération du rapport PDF...');
    
    try {
      const organisateurNom = profile?.nom_structure || profile?.nom_complet || 'Organisateur';
      await generateFullReportPDF(ventes, evenements, organisateurNom);
      toast.success('Rapport PDF généré !', { id: loadingToast });
    } catch (error) {
      toast.error(`Erreur: ${error.message || 'Erreur lors de la génération'}`, { id: loadingToast });
    } finally {
      setExporting(false);
    }
  };

  // =====================================================
  // GESTION DES PROMOTIONS
  // =====================================================
  const handleOpenPromotionManager = (event) => {
    if (!safePlan.peut_creer_code_promo) {
      handleFeatureBlocked("La création de codes promo");
      return;
    }
    setSelectedEventForPromo(event);
    setShowPromotionManager(true);
  };

  // =====================================================
  // MODIFICATION D'ÉVÉNEMENT
  // =====================================================
  const handleLoadEventForEdit = async (event) => {
    if (!safePlan.peut_modifier_evenement) {
      handleFeatureBlocked("La modification d'événement");
      return;
    }
    
    setEditingEvent(event);
    setEditFormData({
      nom: event.nom || '',
      description: event.description || '',
      lieu: event.lieu || '',
      date_event: formatDateForDateTimeLocal(event.date_event),
      infos_supplementaires: event.infos_supplementaires || ''
    });
    
    try {
      const { data: types, error } = await supabase
        .from('ticket_types')
        .select('*')
        .eq('evenement_id', event.id)
        .order('prix', { ascending: true });
      
      if (error) throw error;
      
      if (types && types.length > 0) {
        setEditTicketTypes(types.map(type => ({ 
          ...type, 
          isNew: false, 
          tempImage: null, 
          tempImagePreview: null,
          avantages: type.avantages || []
        })));
      } else {
        setEditTicketTypes([{
          id: `temp-${Date.now()}`,
          evenement_id: event.id,
          categorie: 'simple',
          nom: 'Ticket Simple',
          description: '',
          prix: 100,
          stock: 1,
          stock_initial: 1,
          avantages: [],
          image_url: '',
          badge_couleur: '#FFD700',
          isNew: true,
          tempImage: null,
          tempImagePreview: null
        }]);
      }
      
      setShowEditModal(true);
    } catch (error) {
      console.error('Erreur chargement types:', error);
      toast.error('Erreur lors du chargement des types de tickets');
    }
  };

  // =====================================================
  // CALCUL DE L'EXPIRATION DU COMPTE
  // =====================================================
  const updateExpiration = useCallback(() => {
    if (!profile?.date_expiration) {
      setDateExpiration(null);
      setExpirationDays(0);
      setExpirationPercentage(100);
      setCompteExpire(false);
      return;
    }
    
    try {
      const timeRemaining = getTimeRemaining(profile.date_expiration);
      
      if (timeRemaining.isExpired) {
        setExpirationDays(0);
        setExpirationPercentage(0);
        setCompteExpire(true);
      } else {
        setExpirationDays(timeRemaining.days);
        const totalDays = safePlan.duree_jours || 30;
        const percentage = Math.round((timeRemaining.days / totalDays) * 100);
        setExpirationPercentage(Math.min(100, percentage));
        setCompteExpire(false);
      }
      
      setDateExpiration(new Date(profile.date_expiration));
      
    } catch (error) {
      console.error('Erreur calcul expiration:', error);
    }
  }, [profile?.date_expiration, safePlan.duree_jours]);

  useEffect(() => {
    updateExpiration();
  }, [updateExpiration]);

  useEffect(() => {
    if (!profile?.date_expiration) return;
    const interval = setInterval(() => updateExpiration(), 3600000);
    return () => clearInterval(interval);
  }, [profile?.date_expiration, updateExpiration]);

  const compressImage = async (file, maxSizeMB = 1) => {
    return new Promise((resolve, reject) => {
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
        };
        img.onerror = () => reject(new Error('Erreur de chargement image'));
      };
      reader.onerror = () => reject(new Error('Erreur de lecture fichier'));
    });
  };

  const uploadImage = async (file, folder) => {
    try {
      const compressedFile = await compressImage(file, 1);
      const fileExt = compressedFile.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      const filePath = `${folder}/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('evenements')
        .upload(filePath, compressedFile);
      
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage
        .from('evenements')
        .getPublicUrl(filePath);
      
      return publicUrl;
    } catch (error) {
      console.error('Erreur upload image:', error);
      throw error;
    }
  };

  const fetchLimites = useCallback(async () => {
    if (!profile?.id) return;
    
    try {
      const [eventsCount, agentsCount, codesCount] = await Promise.all([
        getNombreEvenementsActifs(profile.id),
        getNombreAgentsActifs(profile.id),
        getNombreCodesGeneres(profile.id)
      ]);
      
      setLimites({
        evenements: { 
          actuel: eventsCount, 
          max: safePlan.evenements_max === 999999 ? '∞' : (safePlan.evenements_max || 2) 
        },
        agents: { 
          actuel: agentsCount, 
          max: safePlan.agents_max === 999999 ? '∞' : (safePlan.agents_max || 2) 
        },
        codes: { 
          actuel: codesCount, 
          max: safePlan.codes_max === 999999 ? '∞' : (safePlan.codes_max || 5) 
        }
      });
    } catch (error) {
      console.error('Erreur chargement limites:', error);
    }
  }, [profile?.id, safePlan]);

  const refreshAllData = async () => {
    if (refreshing) return;
    
    setRefreshing(true);
    const toastId = toast.loading('Rafraîchissement...');
    
    try {
      await Promise.all([
        fetchData(),
        fetchCodes(),
        fetchPromotions(),
        fetchLimites(),
        refreshPlan()
      ]);
      updateExpiration();
      toast.success('Données actualisées', { id: toastId });
    } catch (error) {
      console.error('❌ Erreur rafraîchissement:', error);
      toast.error('Erreur lors du rafraîchissement', { id: toastId });
    } finally {
      setRefreshing(false);
    }
  };

  const fetchData = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }

    if (dataFetchInProgress.current) return;
    dataFetchInProgress.current = true;

    try {
      setLoading(true);
      setError(null);

      if (profile?.est_actif === false) {
        setError('Votre compte est désactivé. Contactez l\'administrateur.');
        setLoading(false);
        return;
      }

      const now = new Date().toISOString();

      const { data: events, error: eventsError } = await supabase
        .from('evenements')
        .select('*')
        .eq('organisateur_id', profile.id)
        .gte('date_event', now)
        .order('date_event', { ascending: true });

      if (eventsError) throw eventsError;
      setEvenements(events || []);

      const { data: pastEvents, error: pastEventsError } = await supabase
        .from('evenements')
        .select('*')
        .eq('organisateur_id', profile.id)
        .lt('date_event', now)
        .order('date_event', { ascending: false });

      if (pastEventsError) throw pastEventsError;
      
      const ventesAvecEvenements = await Promise.all(
        (pastEvents || []).map(async (event) => {
          const { count, error: ventesError } = await supabase
            .from('ventes')
            .select('*', { count: 'exact', head: true })
            .eq('evenement_id', event.id);
          if (ventesError) return { ...event, totalVentes: 0 };
          return { ...event, totalVentes: count || 0 };
        })
      );
      setEvenementsPasses(ventesAvecEvenements);

      const { data: ventesData, error: ventesError } = await supabase
        .from('ventes')
        .select(`
          *,
          evenements:evenement_id (nom, affiche_url),
          ticket_types:ticket_type_id (nom, prix, categorie, badge_couleur, image_url, avantages),
          promotions:promotion_id (code_promo, nom, type, valeur)
        `)
        .eq('organisateur_id', profile.id)
        .order('created_at', { ascending: false });

      if (ventesError) throw ventesError;
      setVentes(ventesData || []);
      
      const totalVentes = ventesData?.length || 0;
      const totalRevenus = ventesData?.reduce((sum, v) => sum + (v.montant_paye || 0), 0) || 0;
      const totalScans = ventesData?.filter(v => v.is_scanned).length || 0;
      const ventesAvecPromo = ventesData?.filter(v => v.promotion_id !== null).length || 0;
      const ventesSansPromo = totalVentes - ventesAvecPromo;
      
      setStats(prev => ({
        ...prev,
        totalVentes,
        totalRevenus,
        totalScans,
        ventesAvecPromo,
        ventesSansPromo
      }));

      const { data: agentsData, error: agentsError } = await supabase
        .from('agents')
        .select('*')
        .eq('organisateur_id', profile.id)
        .order('created_at', { ascending: false });

      if (agentsError) throw agentsError;
      setAgents(agentsData || []);

      await fetchLimites();

    } catch (error) {
      console.error('❌ Erreur chargement:', error);
      setError(error.message);
    } finally {
      if (mountedRef.current) setLoading(false);
      setTimeout(() => {
        dataFetchInProgress.current = false;
      }, 500);
    }
  }, [profile?.id, safePlan, fetchLimites]);

  const fetchCodes = useCallback(async () => {
    if (!profile?.id) return;

    try {
      setCodesLoading(true);
      
      await disableExpiredCodesInDB();
      
      const { data, error } = await supabase
        .from('codes')
        .select('*')
        .eq('organisateur_id', profile.id)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (mountedRef.current) {
        const codesWithStatus = (data || []).map(code => {
          const isExpiredByDate = isCodeExpired(code.expires_at);
          const isUsed = code.utilisations_restantes <= 0;
          const isActive = code.est_actif === true && !isExpiredByDate && !isUsed;
          
          return {
            ...code,
            isExpired: isExpiredByDate,
            isUsed: isUsed,
            isActive: isActive,
            notified: false,
            status: isExpiredByDate ? 'expired' : (isUsed ? 'used' : (isActive ? 'active' : 'inactive'))
          };
        });
        
        setCodes(codesWithStatus);
        
        const totalCodes = codesWithStatus.length;
        const usedCodes = codesWithStatus.filter(c => c.isUsed).length;
        const expiredCodes = codesWithStatus.filter(c => c.isExpired).length;
        
        setStats(prev => ({
          ...prev,
          totalCodes,
          totalCodesUsed: usedCodes,
          totalCodesExpired: expiredCodes,
          ventesViaCodes: usedCodes
        }));
      }
    } catch (error) {
      console.error('❌ Erreur chargement codes:', error);
      toast.error('Erreur lors du chargement des codes');
    } finally {
      if (mountedRef.current) setCodesLoading(false);
    }
  }, [profile?.id, isCodeExpired, disableExpiredCodesInDB]);

  const fetchPromotions = useCallback(async () => {
    if (!profile?.id) return;

    try {
      setPromotionsLoading(true);
      
      const { data: eventsData, error: eventsError } = await supabase
        .from('evenements')
        .select('id')
        .eq('organisateur_id', profile.id);

      if (eventsError) throw eventsError;
      
      const eventIds = eventsData?.map(e => e.id) || [];
      
      if (eventIds.length === 0) {
        setPromotions([]);
        return;
      }

      const { data, error } = await supabase
        .from('promotions')
        .select(`
          *,
          evenements:evenement_id (nom),
          ticket_types:ticket_type_id (nom)
        `)
        .in('evenement_id', eventIds)
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (mountedRef.current) {
        setPromotions(data || []);
        const totalPromotions = data?.length || 0;
        const activePromotions = data?.filter(p => p.est_actif && new Date(p.date_fin) > new Date()).length || 0;
        setStats(prev => ({
          ...prev,
          totalPromotions,
          activePromotions
        }));
      }
    } catch (error) {
      console.error('❌ Erreur chargement promotions:', error);
    } finally {
      if (mountedRef.current) setPromotionsLoading(false);
    }
  }, [profile?.id]);

  const handleDeleteCode = async (codeId, codeValue) => {
    if (!window.confirm(`Supprimer le code "${codeValue}" ?`)) return;

    setDeletingCodeId(codeId);

    try {
      const { error } = await supabase
        .from('codes')
        .delete()
        .eq('id', codeId)
        .eq('organisateur_id', profile.id);

      if (error) throw error;
      setCodes(prev => prev.filter(c => c.id !== codeId));
      fetchCodes();
    } catch (error) {
      console.error('Erreur suppression code:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeletingCodeId(null);
    }
  };

  const copyCodeToClipboard = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success('Code copié !');
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (err) {
      toast.error('Erreur lors de la copie');
    }
  };

  const handleCodesGenerated = () => {
    fetchCodes();
    fetchData();
  };

  const handlePromotionCreated = () => {
    fetchPromotions();
    fetchData();
  };

  const handleUpgradeClick = () => {
    if (upgradeInProgress) return;
    setUpgradeInProgress(true);
    setShowUpgradeModal(false);
    handleFeatureBlocked("le passage au plan supérieur");
  };

  const markTicketAsDownloaded = async (venteId) => {
    try {
      const { error } = await supabase
        .from('ventes')
        .update({ est_telecharge: true })
        .eq('id', venteId);
      if (error) throw error;
      return true;
    } catch (error) {
      console.error('Erreur marquage:', error);
      return false;
    }
  };

  const downloadTicket = async (vente, event, ticketType) => {
    if (downloadInProgress.current) return;

    downloadInProgress.current = true;
    setDownloadingTicket(vente.id);
    
    const tempDiv = document.createElement('div');
    tempDiv.style.position = 'absolute';
    tempDiv.style.left = '-9999px';
    tempDiv.style.top = '-9999px';
    document.body.appendChild(tempDiv);
    
    try {
      const ReactDOM = await import('react-dom/client');
      const qrValue = `${window.location.origin}/verify/${vente.id}`;
      
      const root = ReactDOM.createRoot(tempDiv);
      root.render(
        <TicketDisplayAchat
          imageUrl={ticketType?.image_url}
          nom={ticketType?.nom || 'Ticket'}
          categorie={ticketType?.categorie || 'simple'}
          badgeCouleur={ticketType?.badge_couleur || '#FFD700'}
          transactionId={vente.transaction_id}
          qrValue={qrValue}
          evenementNom={event?.nom}
          evenementDate={event?.date_event}
          evenementLieu={event?.lieu}
          evenementInfos={event?.infos_supplementaires}
          acheteurNom={vente.nom_acheteur}
          acheteurWhatsapp={vente.whatsapp_acheteur}
          estUtilise={vente.is_scanned || false}
          estTelecharge={vente.est_telecharge || false}
          estScanne={vente.is_scanned || false}
          afficheUrl={event?.affiche_url}
          dateAchat={vente.created_at}
          montant={vente.montant_paye}
        />
      );
      
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const canvas = await html2canvas(tempDiv, {
        scale: device.isMobile ? 1.5 : 2,
        backgroundColor: '#000000',
        logging: false,
        allowTaint: true,
        useCORS: true
      });
      
      const link = document.createElement('a');
      link.download = `ticket-${vente.transaction_id || 'ticket'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      root.unmount();
      document.body.removeChild(tempDiv);
      
      await markTicketAsDownloaded(vente.id);
      setVentes(prev => prev.map(v => 
        v.id === vente.id ? { ...v, est_telecharge: true } : v
      ));
      toast.success(`Ticket téléchargé pour ${vente.nom_acheteur}`);
      
    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      toast.error('Erreur lors du téléchargement');
      if (tempDiv && document.body.contains(tempDiv)) {
        document.body.removeChild(tempDiv);
      }
    } finally {
      setDownloadingTicket(null);
      downloadInProgress.current = false;
    }
  };

  const handleEditInputChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTicketTypeChange = (index, field, value) => {
    const updated = [...editTicketTypes];
    updated[index][field] = value;
    setEditTicketTypes(updated);
  };

  const handleTicketImageUpload = async (index, e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setUploadingTicketImage(true);
    
    try {
      const preview = URL.createObjectURL(file);
      const updated = [...editTicketTypes];
      updated[index].tempImage = file;
      updated[index].tempImagePreview = preview;
      updated[index].image_url = '';
      setEditTicketTypes(updated);
    } catch (error) {
      console.error('Erreur upload:', error);
    } finally {
      setUploadingTicketImage(false);
    }
  };

  const removeTicketImage = (index) => {
    const updated = [...editTicketTypes];
    updated[index].tempImage = null;
    updated[index].tempImagePreview = null;
    updated[index].image_url = '';
    setEditTicketTypes(updated);
  };

  const addTicketType = () => {
    setEditTicketTypes([...editTicketTypes, {
      id: `temp-${Date.now()}`,
      evenement_id: editingEvent?.id,
      categorie: 'simple',
      nom: 'Nouveau ticket',
      description: '',
      prix: 100,
      stock: 1,
      stock_initial: 1,
      avantages: [],
      image_url: '',
      badge_couleur: '#FFD700',
      isNew: true,
      tempImage: null,
      tempImagePreview: null
    }]);
    toast.success('Nouveau type de ticket ajouté');
  };

  const addAvantage = (index) => {
    const avantage = prompt('Entrez un avantage:');
    if (!avantage) return;
    const updated = [...editTicketTypes];
    if (!updated[index].avantages) updated[index].avantages = [];
    updated[index].avantages.push(avantage);
    setEditTicketTypes(updated);
    toast.success('Avantage ajouté');
  };

  const removeAvantage = (typeIndex, avantageIndex) => {
    const updated = [...editTicketTypes];
    updated[typeIndex].avantages.splice(avantageIndex, 1);
    setEditTicketTypes(updated);
    toast.success('Avantage supprimé');
  };

  const removeTicketType = async (index, typeId) => {
    if (editTicketTypes.length <= 1) {
      toast.error('Vous devez garder au moins un type de ticket');
      return;
    }

    if (typeId && !typeId.toString().startsWith('temp-')) {
      if (!window.confirm('Supprimer ce type de ticket ?')) return;
      
      try {
        const { error } = await supabase
          .from('ticket_types')
          .delete()
          .eq('id', typeId);
        if (error) throw error;
        toast.success('Type de ticket supprimé');
      } catch (error) {
        console.error('Erreur suppression type:', error);
        toast.error('Erreur lors de la suppression');
        return;
      }
    }
    
    const updated = [...editTicketTypes];
    updated.splice(index, 1);
    setEditTicketTypes(updated);
  };

  const handleSaveEvent = async () => {
    if (!editingEvent) return;
    
    setSavingEvent(true);
    
    try {
      const { error: eventError } = await supabase
        .from('evenements')
        .update({
          nom: editFormData.nom,
          description: editFormData.description,
          lieu: editFormData.lieu,
          date_event: editFormData.date_event,
          infos_supplementaires: editFormData.infos_supplementaires
        })
        .eq('id', editingEvent.id)
        .eq('organisateur_id', profile.id);

      if (eventError) throw eventError;

      for (const type of editTicketTypes) {
        let imageUrl = type.image_url;
        
        if (type.tempImage) {
          imageUrl = await uploadImage(type.tempImage, 'tickets');
        }
        
        const typeData = {
          nom: type.nom,
          description: type.description || null,
          prix: parseInt(type.prix) || 0,
          stock: parseInt(type.stock) || 0,
          stock_initial: parseInt(type.stock) || 0,
          avantages: type.avantages || [],
          badge_couleur: type.badge_couleur || '#FFD700',
          image_url: imageUrl || null,
          categorie: type.categorie || 'simple'
        };

        if (type.isNew || type.id.toString().startsWith('temp-')) {
          const { error: insertError } = await supabase
            .from('ticket_types')
            .insert({
              ...typeData,
              evenement_id: editingEvent.id
            });
          if (insertError) throw insertError;
        } else {
          const { error: updateError } = await supabase
            .from('ticket_types')
            .update(typeData)
            .eq('id', type.id)
            .eq('evenement_id', editingEvent.id);
          if (updateError) throw updateError;
        }
      }

      toast.success('Événement modifié avec succès !');
      setShowEditModal(false);
      setEditingEvent(null);
      setEditTicketTypes([]);
      await fetchData();
      
    } catch (error) {
      console.error('❌ Erreur modification:', error);
      toast.error(error.message || 'Erreur lors de la modification');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleDeleteEvent = async (eventId, eventNom, eventDate) => {
    if (!window.confirm(`Supprimer l'événement "${eventNom}" ?\n\nCette action est irréversible.`)) return;

    setDeletingEvent(eventId);
    
    try {
      const { error } = await supabase
        .from('evenements')
        .delete()
        .eq('id', eventId)
        .eq('organisateur_id', profile.id);
      if (error) throw error;
      
      await updatePartenaireStatsApresSuppression(profile.id, eventDate);
      toast.success(`Événement "${eventNom}" supprimé`);
      await fetchData();
      
    } catch (error) {
      console.error('❌ Erreur suppression:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeletingEvent(null);
    }
  };

  const handleCreateEvent = () => {
    const maxEvents = safePlan.evenements_max === 999999 ? Infinity : (safePlan.evenements_max || 2);
    if (limites.evenements.actuel >= maxEvents) {
      handleFeatureBlocked("la création d'un nouvel événement (limite atteinte)");
      return;
    }
    navigate('/organisateur/evenement/nouveau');
  };

  const handleCreateAgent = () => {
    const maxAgents = safePlan.agents_max === 999999 ? Infinity : (safePlan.agents_max || 2);
    if (limites.agents.actuel >= maxAgents) {
      handleFeatureBlocked("l'ajout d'un nouvel agent (limite atteinte)");
      return;
    }
    navigate('/organisateur/agents');
  };

  const handleGenerateCode = () => {
    const maxCodes = safePlan.codes_max === 999999 ? Infinity : (safePlan.codes_max || 5);
    if (limites.codes.actuel >= maxCodes) {
      handleFeatureBlocked("la génération d'un nouveau code (limite atteinte)");
      return;
    }
    setShowCodeGenerator(true);
  };

  const toggleEventExpand = (eventId) => {
    setExpandedEvent(expandedEvent === eventId ? null : eventId);
  };

  const handleSignOut = async () => {
    if (isLeaving) return;
    setIsLeaving(true);
    
    try {
      await signOut();
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      setIsLeaving(false);
      window.location.href = '/';
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    return formatShortDate(date);
  };

  const formatFullDate = (date) => {
    if (!date) return '';
    return formatLongDate(date);
  };

  const formatDateTime = (date) => {
    if (!date) return '';
    return formatLocalDate(date, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getExpirationBarColor = () => {
    if (expirationDays <= 3) return 'bg-red-500';
    if (expirationDays <= 7) return 'bg-orange-500';
    if (expirationDays <= 15) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getExpirationMessage = () => {
    if (expirationDays <= 0) return '⚠️ Votre compte a expiré. Veuillez contacter l\'administrateur.';
    if (expirationDays === 1) return '⚠️ Dernier jour ! Votre compte expire aujourd\'hui.';
    if (expirationDays <= 3) return `⚠️ Urgent ! Votre compte expire dans ${expirationDays} jour${expirationDays > 1 ? 's' : ''}.`;
    if (expirationDays <= 7) return `⚠️ Attention ! Votre compte expire dans ${expirationDays} jours.`;
    if (expirationDays <= 15) return `ℹ️ Votre compte expirera dans ${expirationDays} jours.`;
    return null;
  };

  const setupRealtimeSubscriptions = () => {
    if (!profile?.id) return;

    const ventesChannel = supabase
      .channel('ventes-organisateur')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'ventes', filter: `organisateur_id=eq.${profile.id}` }, 
        () => { if (mountedRef.current) fetchData(); }
      )
      .subscribe();

    const evenementsChannel = supabase
      .channel('evenements-organisateur')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'evenements', filter: `organisateur_id=eq.${profile.id}` }, 
        () => { if (mountedRef.current) fetchData(); }
      )
      .subscribe();

    const codesChannel = supabase
      .channel('codes-organisateur')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'codes', filter: `organisateur_id=eq.${profile.id}` }, 
        () => { if (mountedRef.current) fetchCodes(); }
      )
      .subscribe();

    const promotionsChannel = supabase
      .channel('promotions-organisateur')
      .on('postgres_changes', 
        { event: '*', schema: 'public', table: 'promotions', filter: `evenement_id in (select id from evenements where organisateur_id = '${profile.id}')` }, 
        () => { if (mountedRef.current) fetchPromotions(); }
      )
      .subscribe();

    realtimeSubscriptionRef.current = ventesChannel;
  };

  useEffect(() => {
    if (!profile?.id) return;
    const checkAndRefreshCodes = () => {
      fetchCodes();
    };
    const interval = setInterval(checkAndRefreshCodes, 60000);
    return () => clearInterval(interval);
  }, [profile?.id, fetchCodes]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (realtimeSubscriptionRef.current) realtimeSubscriptionRef.current.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!initialized) return;
    
    if (profile?.id) {
      disableExpiredCodesInDB();
      fetchData();
      fetchCodes();
      fetchPromotions();
      updateExpiration();
      setupRealtimeSubscriptions();
      fetchLimites();
    } else if (!profile && !loading) {
      setLoading(false);
    }
  }, [profile?.id, initialized, fetchLimites, updateExpiration, disableExpiredCodesInDB]);

  // =====================================================
  // RENDU - CHARGEMENT
  // =====================================================
  if (!initialized) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 md:h-16 w-12 md:w-16 text-festival-yellow animate-spin" />
      </div>
    );
  }

  if (!profile && !loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="text-center">
          <AlertCircle className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-lg md:text-xl font-bold text-white mb-2">Accès non autorisé</h2>
          <p className="text-gray-400 mb-6">Vous devez être connecté pour accéder à cette page.</p>
          <button onClick={() => navigate('/login')} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Erreur de chargement</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <button onClick={() => window.location.reload()} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (networkError || isOffline) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <WifiOff className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Connexion perdue</h2>
            <p className="text-gray-400 mb-6">Vérifiez votre connexion internet et réessayez.</p>
            <button onClick={refreshAllData} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">
              <RefreshCw className="h-4 w-4 inline mr-2" />
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile?.est_actif === false) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-2xl">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Compte désactivé</h2>
            <p className="text-gray-400 mb-6">Votre compte a expiré. Veuillez contacter l'administrateur.</p>
            <button onClick={() => handleFeatureBlocked("la réactivation de votre compte")} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">
              Contacter l'administrateur
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasStatsAvancees = safePlan.statistiques_avancees || false;

  // =====================================================
  // RENDU PRINCIPAL
  // =====================================================
  return (
    <div className="min-h-screen bg-festival-black py-6 md:py-12">
      <div className="container mx-auto px-4">
        
        {/* Modal de contact pour fonctionnalités bloquées */}
        {showContactModal && (
          <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
            <div className="bg-festival-dark rounded-xl p-4 md:p-6 max-w-md w-full border border-festival-gray max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg md:text-xl font-bold text-white flex items-center gap-2">
                  <CrownIcon className="h-5 w-5 text-festival-yellow" />
                  Fonctionnalité non disponible
                </h3>
                <button onClick={() => setShowContactModal(false)} className="text-gray-400 hover:text-white p-2">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="text-center mb-6">
                <Lock className="h-12 md:h-16 w-12 md:w-16 text-festival-yellow mx-auto mb-4" />
                <p className="text-gray-300 mb-4 text-sm md:text-base">
                  {featureBlockedMessage || "Cette fonctionnalité"} n'est pas disponible dans votre plan actuel.
                </p>
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3 md:p-4 mb-4">
                  <p className="text-festival-yellow font-bold text-sm">✨ Détails de votre plan actuel</p>
                  <p className="text-xs md:text-sm text-gray-300 mt-1">Plan : {safePlan.nom || 'Basique'}</p>
                  <p className="text-xs md:text-sm text-gray-300">Événements : {safePlan.evenements_max === 999999 ? 'Illimité' : safePlan.evenements_max}</p>
                </div>
                <div className="space-y-2 md:space-y-3">
                  <button onClick={handleWhatsAppPrincipal} className="w-full bg-green-600 hover:bg-green-700 text-white py-2 md:py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition text-sm md:text-base">
                    <MessageCircle className="h-4 md:h-5 w-4 md:w-5" /> WhatsApp (07 396 519)
                  </button>
                  <button onClick={handleWhatsAppSecondaire} className="w-full bg-green-600/70 hover:bg-green-700 text-white py-2 md:py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition text-sm md:text-base">
                    <MessageCircle className="h-4 md:h-5 w-4 md:w-5" /> WhatsApp (01 765 372)
                  </button>
                  <button onClick={handleEmailContact} className="w-full bg-festival-yellow text-festival-black py-2 md:py-3 rounded-lg font-bold flex items-center justify-center gap-2 transition hover:bg-yellow-400 text-sm md:text-base">
                    <Mail className="h-4 md:h-5 w-4 md:w-5" /> fasoticket@yahoo.com
                  </button>
                </div>
              </div>
              <button onClick={() => setShowContactModal(false)} className="w-full border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">
                Fermer
              </button>
            </div>
          </div>
        )}

        {/* Barre d'expiration dynamique */}
        {dateExpiration && (
          <div className="sticky top-0 z-40 mb-4 -mt-2">
            <div className="bg-festival-dark/95 backdrop-blur-sm rounded-xl border border-festival-gray p-3 shadow-lg">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="flex-shrink-0">
                    <AlertTriangle className={`h-5 w-5 ${expirationDays <= 3 ? 'text-red-500' : expirationDays <= 7 ? 'text-orange-500' : expirationDays <= 15 ? 'text-yellow-500' : 'text-festival-yellow'}`} />
                  </div>
                  <div className="flex-1">
                    <p className="text-white text-sm font-medium">
                      {expirationDays <= 0 ? '⚠️ Votre compte a expiré' : getExpirationMessage()}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Clock className="h-3 w-3 text-gray-400" />
                      <span className="text-xs text-gray-400">
                        Expire le {dateExpiration ? formatDate(dateExpiration) : 'Non définie'} • Plan: {safePlan.nom}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="w-full sm:w-64">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span>Expiration</span>
                    <span>{expirationDays > 0 ? `${expirationDays} jours restants (${expirationPercentage}%)` : 'Expiré'}</span>
                  </div>
                  <div className="w-full bg-festival-gray rounded-full h-2 overflow-hidden">
                    <div 
                      className={`h-2 rounded-full transition-all duration-500 ${getExpirationBarColor()}`}
                      style={{ width: `${expirationPercentage}%` }}
                    />
                  </div>
                </div>
                {!isPremiumPlan() && (
                  <button
                    onClick={() => handleFeatureBlocked("le passage à un plan supérieur")}
                    className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg text-sm font-bold hover:bg-yellow-400 transition flex items-center gap-2"
                  >
                    <CrownIcon className="h-4 w-4" /> Changer de plan
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* En-tête */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 md:mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-white mb-2">
              Dashboard <span className="text-festival-yellow">{profile?.nom_structure || 'Organisateur'}</span>
            </h1>
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-gray-400 text-sm">Gérez vos événements, ventes, agents, codes et promotions</p>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-festival-yellow/20 text-festival-yellow">
                Plan : {safePlan.nom || 'Basique'}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              🌍 Heures affichées dans votre fuseau : {userTimeZone} (UTC{userUTCOffset})
            </p>
          </div>
          
          {/* Boutons d'action - Adaptés mobile */}
          <div className="flex gap-2 md:gap-3 flex-wrap w-full md:w-auto">
            <button 
              onClick={handleExportPDF} 
              disabled={exporting}
              className="bg-festival-dark text-festival-yellow px-3 md:px-4 py-2 md:py-3 rounded-lg border border-festival-yellow/30 hover:bg-festival-yellow/10 transition flex items-center gap-2 disabled:opacity-50 text-sm"
              style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              title={!safePlan.export_avance ? "Fonctionnalité non disponible" : "Exporter les ventes et événements en PDF"}
            >
              {exporting ? <Loader className="h-4 md:h-5 w-4 md:w-5 animate-spin" /> : <Download className="h-4 md:h-5 w-4 md:w-5" />}
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button onClick={refreshAllData} disabled={refreshing} className="bg-festival-dark text-gray-400 p-2 md:p-3 rounded-lg hover:text-festival-yellow transition disabled:opacity-50" style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight, minWidth: ADAPTIVE_CONFIG.buttonMinHeight }}>
              {refreshing ? <Loader className="h-4 md:h-5 w-4 md:w-5 animate-spin" /> : <RefreshCw className="h-4 md:h-5 w-4 md:w-5" />}
            </button>
            <button onClick={handleSignOut} disabled={isLeaving} className="bg-festival-red/20 text-festival-red p-2 md:p-3 rounded-lg hover:bg-festival-red/30 transition" style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight, minWidth: ADAPTIVE_CONFIG.buttonMinHeight }}>
              {isLeaving ? <Loader className="h-4 md:h-5 w-4 md:w-5 animate-spin" /> : <LogOut className="h-4 md:h-5 w-4 md:w-5" />}
            </button>
          </div>
        </div>

        {/* Onglets de navigation - Adaptés mobile */}
        <div className="flex flex-nowrap overflow-x-auto gap-1 md:gap-2 mb-6 md:mb-8 border-b border-festival-gray pb-2 hide-scrollbar">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3 md:px-6 py-2 md:py-3 rounded-lg font-medium transition flex items-center gap-1 md:gap-2 text-sm whitespace-nowrap ${
              activeTab === 'dashboard'
                ? 'bg-festival-yellow text-festival-black'
                : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'
            }`}
            style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
          >
            <LayoutDashboard className="h-4 md:h-5 w-4 md:w-5" />
            <span className={device.isMobile ? 'hidden sm:inline' : 'inline'}>Dashboard</span>
          </button>
          <button
            onClick={() => setActiveTab('reservations')}
            className={`px-3 md:px-6 py-2 md:py-3 rounded-lg font-medium transition flex items-center gap-1 md:gap-2 text-sm whitespace-nowrap ${
              activeTab === 'reservations'
                ? 'bg-festival-yellow text-festival-black'
                : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'
            }`}
            style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
          >
            <ShoppingCart className="h-4 md:h-5 w-4 md:w-5" />
            <span className={device.isMobile ? 'hidden sm:inline' : 'inline'}>Tickets Réservés</span>
          </button>
        </div>

        {/* Contenu des onglets */}
        {activeTab === 'dashboard' && (
          <>
            {/* Cartes statistiques - Adaptées mobile */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2 md:gap-4 mb-6 md:mb-8">
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <Ticket className="h-5 md:h-6 w-5 md:w-6 text-festival-yellow mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalVentes}</p>
                <p className="text-xs text-gray-400">Ventes</p>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <TrendingUp className="h-5 md:h-6 w-5 md:w-6 text-green-500 mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalRevenus.toLocaleString()} FCFA</p>
                <p className="text-xs text-gray-400">Revenus</p>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <Calendar className="h-5 md:h-6 w-5 md:w-6 text-blue-400 mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalEvenements}</p>
                <p className="text-xs text-gray-400">Événements actifs</p>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <CheckCircle className="h-5 md:h-6 w-5 md:w-6 text-purple-400 mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalScans}</p>
                <p className="text-xs text-gray-400">Scans</p>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <Users className="h-5 md:h-6 w-5 md:w-6 text-orange-400 mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalAgents}</p>
                <p className="text-xs text-gray-400">Agents</p>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray hover:border-festival-yellow/50 transition">
                <Code className="h-5 md:h-6 w-5 md:w-6 text-festival-yellow mb-1 md:mb-2" />
                <p className="text-lg md:text-2xl font-bold text-white">{stats.totalCodes}</p>
                <p className="text-xs text-gray-400">Codes générés</p>
              </div>
            </div>

            {/* Limites d'utilisation */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mb-6 md:mb-8">
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-400 text-sm">Événements</span>
                  <span className="text-festival-yellow text-sm font-bold">{limites.evenements.actuel}/{limites.evenements.max}</span>
                </div>
                <div className="w-full bg-festival-gray rounded-full h-2">
                  <div className="bg-festival-yellow h-2 rounded-full" style={{ width: `${Math.min(100, (limites.evenements.actuel / (safePlan.evenements_max === 999999 ? 100 : (safePlan.evenements_max || 2))) * 100)}%` }}></div>
                </div>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-400 text-sm">Agents</span>
                  <span className="text-festival-yellow text-sm font-bold">{limites.agents.actuel}/{limites.agents.max}</span>
                </div>
                <div className="w-full bg-festival-gray rounded-full h-2">
                  <div className="bg-festival-yellow h-2 rounded-full" style={{ width: `${Math.min(100, (limites.agents.actuel / (safePlan.agents_max === 999999 ? 100 : (safePlan.agents_max || 2))) * 100)}%` }}></div>
                </div>
              </div>
              <div className="bg-festival-dark rounded-xl p-3 md:p-4 border border-festival-gray">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-gray-400 text-sm">Codes générés</span>
                  <span className="text-festival-yellow text-sm font-bold">{limites.codes.actuel}/{limites.codes.max}</span>
                </div>
                <div className="w-full bg-festival-gray rounded-full h-2">
                  <div className="bg-festival-yellow h-2 rounded-full" style={{ width: `${Math.min(100, (limites.codes.actuel / (safePlan.codes_max === 999999 ? 100 : (safePlan.codes_max || 5))) * 100)}%` }}></div>
                </div>
              </div>
            </div>

            {/* Actions rapides - Adaptées mobile */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 md:gap-4 mb-6 md:mb-8">
              <Link to="/scanner" className="bg-gradient-to-r from-festival-yellow to-yellow-600 text-festival-black p-3 md:p-4 rounded-xl hover:opacity-90 transition group">
                <QrCode className="h-6 md:h-8 w-6 md:w-8 mx-auto mb-1 md:mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="text-center font-bold text-xs md:text-sm">Scanner</h3>
                <p className="text-center text-xs opacity-75 hidden sm:block">Validez les entrées</p>
              </Link>
              <button onClick={handleCreateAgent} className="bg-festival-dark border border-festival-gray p-3 md:p-4 rounded-xl hover:border-festival-yellow transition group">
                <UserPlus className="h-6 md:h-8 w-6 md:w-8 text-festival-yellow mx-auto mb-1 md:mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="text-center font-bold text-white text-xs md:text-sm">Agents</h3>
                <p className="text-center text-gray-400 text-xs hidden sm:block">Ajoutez des agents</p>
              </button>
              <button onClick={handleCreateEvent} className="bg-festival-dark border border-festival-gray p-3 md:p-4 rounded-xl hover:border-festival-yellow transition group">
                <PlusCircle className="h-6 md:h-8 w-6 md:w-8 text-festival-yellow mx-auto mb-1 md:mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="text-center font-bold text-white text-xs md:text-sm">Nouvel événement</h3>
                <p className="text-center text-gray-400 text-xs hidden sm:block">Créez un événement</p>
              </button>
              <button onClick={handleGenerateCode} className="bg-festival-dark border border-festival-gray p-3 md:p-4 rounded-xl hover:border-festival-yellow transition group">
                <Award className="h-6 md:h-8 w-6 md:w-8 text-festival-yellow mx-auto mb-1 md:mb-2 group-hover:scale-110 transition-transform" />
                <h3 className="text-center font-bold text-white text-xs md:text-sm">Codes</h3>
                <p className="text-center text-gray-400 text-xs hidden sm:block">Badges et tickets promo</p>
              </button>
              <button onClick={() => handleOpenPromotionManager(evenements[0])} disabled={evenements.length === 0} className={`bg-festival-dark border border-festival-gray p-3 md:p-4 rounded-xl transition group ${evenements.length === 0 ? 'opacity-50 cursor-not-allowed' : 'hover:border-festival-yellow'}`}>
                <Percent className={`h-6 md:h-8 w-6 md:w-8 mx-auto mb-1 md:mb-2 transition-transform group-hover:scale-110 ${evenements.length === 0 ? 'text-gray-500' : 'text-festival-yellow'}`} />
                <h3 className="text-center font-bold text-white text-xs md:text-sm">Promo</h3>
                <p className="text-center text-gray-400 text-xs hidden sm:block">Réductions et offres</p>
              </button>
            </div>

            {/* Liste des événements à venir */}
            <div className="bg-festival-dark rounded-xl p-4 md:p-6 border border-festival-gray mb-6 md:mb-8">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg md:text-xl font-bold text-white">Vos événements à venir</h2>
                <span className="text-sm text-gray-400">{evenements.length}/{safePlan.evenements_max === 999999 ? '∞' : (safePlan.evenements_max || 2)} événement(s)</span>
              </div>
              {evenements.length === 0 ? (
                <div className="text-center py-8 md:py-12">
                  <Calendar className="h-10 md:h-12 w-10 md:w-12 text-gray-500 mx-auto mb-4" />
                  <p className="text-gray-400 mb-4">Vous n'avez pas encore créé d'événement</p>
                  <button onClick={handleCreateEvent} className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition inline-block">
                    Créer mon premier événement
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {evenements.map((event) => {
                    const isExpanded = expandedEvent === event.id;
                    return (
                      <div key={event.id} className="flex flex-col rounded-lg border transition-all hover:shadow-lg bg-festival-black border-festival-gray hover:border-festival-yellow">
                        <div className="flex flex-col md:flex-row md:items-center justify-between p-4">
                          <div className="flex items-center gap-4 mb-3 md:mb-0">
                            <img src={event.affiche_url} alt={event.nom} className="w-12 md:w-16 h-12 md:h-16 object-cover rounded-lg" onError={(e) => { e.target.onerror = null; e.target.src = 'https://via.placeholder.com/64?text=+'; }} />
                            <div>
                              <h3 className="font-bold text-white text-sm md:text-base">{event.nom}</h3>
                              <p className="text-xs md:text-sm text-gray-400">{formatFullDate(event.date_event)} • {event.lieu}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 md:gap-3">
                            <Link to={`/ticket/${event.id}`} className="p-2 text-festival-yellow hover:text-yellow-400 transition"><Eye className="h-4 md:h-5 w-4 md:w-5" /></Link>
                            <button onClick={() => handleLoadEventForEdit(event)} className="p-2 text-blue-500 hover:text-blue-400 transition" title={!safePlan.peut_modifier_evenement ? "Fonctionnalité non disponible" : "Modifier"}>
                              <Edit className="h-4 md:h-5 w-4 md:w-5" />
                            </button>
                            <button onClick={() => handleOpenPromotionManager(event)} className="p-2 text-green-500 hover:text-green-400 transition" title={!safePlan.peut_creer_code_promo ? "Fonctionnalité non disponible" : "Gérer les promotions"}>
                              <Percent className="h-4 md:h-5 w-4 md:w-5" />
                            </button>
                            <button onClick={() => toggleEventExpand(event.id)} className="p-2 text-gray-400 hover:text-festival-yellow transition"><ChevronDown className="h-4 md:h-5 w-4 md:w-5" /></button>
                            <button onClick={() => handleDeleteEvent(event.id, event.nom, event.date_event)} disabled={deletingEvent === event.id} className="p-2 text-festival-red hover:text-red-400 transition disabled:opacity-50">
                              {deletingEvent === event.id ? <Loader className="h-4 md:h-5 w-4 md:w-5 animate-spin" /> : <Trash2 className="h-4 md:h-5 w-4 md:w-5" />}
                            </button>
                          </div>
                        </div>
                        {isExpanded && (
                          <div className="border-t border-festival-gray p-4 bg-festival-black/30">
                            <h4 className="text-sm font-bold text-festival-yellow mb-3">Détails de l'événement</h4>
                            <p className="text-gray-400 text-sm">{event.description || 'Aucune description'}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Section des codes générés */}
            <div className="bg-festival-dark rounded-xl p-4 md:p-6 border border-festival-gray mb-6 md:mb-8">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                <h2 className="text-lg md:text-xl font-bold text-white flex items-center gap-2">
                  <Code className="h-5 w-5 text-festival-yellow" />
                  Codes générés ({stats.totalCodes} codes)
                </h2>
                <button onClick={handleGenerateCode} className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold text-sm hover:bg-yellow-400 transition flex items-center gap-2" style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}>
                  <PlusCircle className="h-4 w-4" /> Générer un code
                </button>
              </div>

              {codesLoading ? (
                <div className="text-center py-8"><Loader className="h-8 w-8 text-festival-yellow animate-spin mx-auto" /></div>
              ) : codes.length === 0 ? (
                <div className="text-center py-8">
                  <Code className="h-10 md:h-12 w-10 md:w-12 text-gray-500 mx-auto mb-3" />
                  <p className="text-gray-400">Aucun code généré</p>
                  <button onClick={handleGenerateCode} className="mt-3 text-festival-yellow text-sm hover:underline">Générer mon premier code</button>
                </div>
              ) : (
                <div className="space-y-3">
                  {(showFullCodesList ? codes : codes.slice(0, 5)).map((code) => {
                    const isExpired = code.isExpired === true;
                    const isUsed = code.isUsed === true;
                    const isActive = code.isActive === true;
                    const usedCount = code.utilisations_max - code.utilisations_restantes;
                    
                    return (
                      <div key={code.id} className={`flex flex-col md:flex-row md:items-center justify-between p-3 md:p-4 bg-festival-black rounded-lg border transition ${isActive ? 'border-festival-gray hover:border-festival-yellow/50' : isExpired ? 'border-red-500/30 bg-red-500/5' : 'border-gray-500/30 bg-gray-500/5'}`}>
                        <div className="flex-1 mb-3 md:mb-0">
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            {code.type === 'badge' ? <Award className="h-4 w-4 text-purple-400" /> : <Ticket className="h-4 w-4 text-orange-400" />}
                            <span className="font-bold text-white">{code.nom}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${code.type === 'badge' ? 'bg-purple-500/20 text-purple-400' : 'bg-orange-500/20 text-orange-400'}`}>
                              {code.type === 'badge' ? 'Badge' : 'Ticket'}
                            </span>
                            {isActive && <span className="text-xs bg-green-500/20 text-green-500 px-2 py-0.5 rounded-full">Actif</span>}
                            {isExpired && <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full flex items-center gap-1"><CalendarClock className="h-3 w-3" /> Expiré</span>}
                            {isUsed && !isExpired && <span className="text-xs bg-gray-500/20 text-gray-400 px-2 py-0.5 rounded-full">Utilisé</span>}
                          </div>
                          <p className="text-festival-yellow font-mono text-sm mb-2 break-all">{code.code}</p>
                          {code.utilisateur_nom && <p className="text-sm text-gray-300 mb-1">Pour: <span className="text-festival-yellow">{code.utilisateur_nom}</span></p>}
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                            {code.role && <span>Rôle: {code.role}</span>}
                            <span>Utilisations: {usedCount}/{code.utilisations_max}</span>
                            {code.expires_at && <span className={isExpired ? 'text-red-400 font-bold' : ''}>Expire le: {formatDate(code.expires_at)}</span>}
                            <span>Créé le: {formatDate(code.created_at)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => copyCodeToClipboard(code.code)} className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition">
                            {copiedCode === code.code ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4 text-gray-400" />}
                          </button>
                          <button onClick={() => handleDeleteCode(code.id, code.code)} disabled={deletingCodeId === code.id} className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50">
                            {deletingCodeId === code.id ? <Loader className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {codes.length > 5 && (
                    <div className="text-center pt-2">
                      <button onClick={() => setShowFullCodesList(!showFullCodesList)} className="text-festival-yellow text-sm hover:underline flex items-center gap-1 mx-auto">
                        {showFullCodesList ? <>Voir moins <ChevronUp className="h-4 w-4" /></> : <>Voir tous les codes ({codes.length - 5} supplémentaires) <ChevronDown className="h-4 w-4" /></>}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section Dernières ventes */}
            <div className="bg-festival-dark rounded-xl p-4 md:p-6 border border-festival-gray mb-6 md:mb-8">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg md:text-xl font-bold text-white">Dernières ventes</h2>
                {!hasStatsAvancees && (
                  <span className="text-xs bg-festival-yellow/20 text-festival-yellow px-3 py-1 rounded-full flex items-center gap-1 cursor-pointer" onClick={() => handleFeatureBlocked("les statistiques avancées")}>
                    <Lock className="h-3 w-3" /> Verrouillé
                  </span>
                )}
                {hasStatsAvancees && (
                  <button onClick={() => setShowStatsDetail(!showStatsDetail)} className="text-festival-yellow text-sm hover:underline flex items-center gap-1">
                    <BarChart3 className="h-4 w-4" />
                    {showStatsDetail ? 'Masquer détails' : 'Voir détails'}
                  </button>
                )}
              </div>
              
              {!hasStatsAvancees ? (
                <div className="text-center py-8">
                  <Lock className="h-10 md:h-12 w-10 md:w-12 text-gray-500 mx-auto mb-3" />
                  <h3 className="text-lg font-bold text-white mb-2">Détails des ventes verrouillés</h3>
                  <p className="text-gray-400 mb-4">Les détails complets de vos ventes sont disponibles uniquement avec les statistiques avancées.</p>
                  <button onClick={() => handleFeatureBlocked("les statistiques avancées")} className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition">
                    Contacter l'administrateur
                  </button>
                </div>
              ) : ventes.length === 0 ? (
                <div className="text-center py-8">
                  <Ticket className="h-10 md:h-12 w-10 md:w-12 text-gray-500 mx-auto mb-4" />
                  <p className="text-gray-400">Aucune vente pour le moment</p>
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1000px] md:min-w-full">
                      <thead>
                        <tr className="text-left text-gray-400 border-b border-festival-gray">
                          <th className="pb-3 text-sm">Date</th>
                          <th className="pb-3 text-sm">Acheteur</th>
                          <th className="pb-3 text-sm">WhatsApp</th>
                          <th className="pb-3 text-sm">Événement</th>
                          <th className="pb-3 text-sm">Type</th>
                          <th className="pb-3 text-sm">Montant</th>
                          <th className="pb-3 text-sm">Statut</th>
                          <th className="pb-3 text-sm">Téléchargé</th>
                          <th className="pb-3 text-sm">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventes.slice(0, device.isMobile ? 10 : 20).map((vente) => {
                          const event = evenements.find(e => e.id === vente.evenement_id) || evenementsPasses.find(e => e.id === vente.evenement_id);
                          const ticketLink = `${window.location.origin}/verify/${vente.id}`;
                          return (
                            <tr key={vente.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/10">
                              <td className="py-3 text-gray-400 text-sm">{formatDateTime(vente.created_at)}</td>
                              <td className="py-3"><p className="text-white font-medium">{vente.nom_acheteur}</p></td>
                              <td className="py-3"><p className="text-sm text-gray-400">{vente.whatsapp_acheteur}</p></td>
                              <td className="py-3 text-gray-300 text-sm">{event?.nom || '-'}</td>
                              <td className="py-3"><span className="text-xs text-festival-yellow">{vente.ticket_types?.nom || '-'}</span></td>
                              <td className="py-3"><span className="text-festival-yellow font-bold text-sm">{vente.montant_paye?.toLocaleString() || 0} FCFA</span></td>
                              <td className="py-3">
                                {vente.is_scanned ? (
                                  <span className="bg-green-500/20 text-green-500 px-2 py-1 rounded-full text-xs font-bold">Scanné</span>
                                ) : (
                                  <span className="bg-yellow-500/20 text-yellow-500 px-2 py-1 rounded-full text-xs font-bold">En attente</span>
                                )}
                              </td>
                              <td className="py-3">
                                {vente.est_telecharge ? (
                                  <span className="bg-green-500/20 text-green-500 px-2 py-1 rounded-full text-xs font-bold">Oui</span>
                                ) : (
                                  <span className="bg-gray-500/20 text-gray-400 px-2 py-1 rounded-full text-xs font-bold">Non</span>
                                )}
                              </td>
                              <td className="py-3">
                                <div className="flex items-center gap-2">
                                  <button onClick={() => downloadTicket(vente, event, vente.ticket_types)} disabled={downloadingTicket === vente.id} className="p-2 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition disabled:opacity-50" title="Télécharger le ticket">
                                    {downloadingTicket === vente.id ? <Loader className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                  </button>
                                  <button onClick={() => { navigator.clipboard.writeText(ticketLink); toast.success('Lien copié !'); }} className="p-2 bg-blue-500/20 text-blue-500 rounded-lg hover:bg-blue-500/30 transition" title="Copier le lien">
                                    <Copy className="h-4 w-4" />
                                  </button>
                                  <button onClick={() => { const phone = vente.whatsapp_acheteur?.replace(/\s/g, ''); const message = encodeURIComponent(`Bonjour ${vente.nom_acheteur},\n\nVoici votre ticket pour l'événement "${event?.nom || 'votre événement'}" :\n\n${ticketLink}\n\n⚠️ Une fois téléchargé, vous ne pourrez plus le retélécharger.\n\nPrésentez le QR code à l'entrée.\n\nMerci !`); window.open(`https://wa.me/${phone}?text=${message}`, '_blank'); }} className="p-2 bg-green-500/20 text-green-500 rounded-lg hover:bg-green-500/30 transition" title="Envoyer par WhatsApp">
                                    <MessageCircle className="h-4 w-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  
                  {hasStatsAvancees && showStatsDetail && (
                    <div className="mt-4 p-4 bg-festival-black rounded-lg">
                      <h3 className="text-white font-bold mb-3">Statistiques détaillées</h3>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div><p className="text-gray-400">Avec promotion</p><p className="text-festival-yellow font-bold">{stats.ventesAvecPromo}</p></div>
                        <div><p className="text-gray-400">Sans promotion</p><p className="text-festival-yellow font-bold">{stats.ventesSansPromo}</p></div>
                        <div><p className="text-gray-400">Tickets scannés</p><p className="text-green-500 font-bold">{stats.totalScans}</p></div>
                        <div><p className="text-gray-400">Tickets non scannés</p><p className="text-yellow-500 font-bold">{stats.totalVentes - stats.totalScans}</p></div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        {activeTab === 'reservations' && (
          <TicketsReservesTab organisateurId={profile?.id} />
        )}

        {/* Modals */}
        <CodeGenerator isOpen={showCodeGenerator} onClose={() => setShowCodeGenerator(false)} organisateurId={profile?.id} onCodesGenerated={handleCodesGenerated} />
        <PromotionManager isOpen={showPromotionManager} onClose={() => setShowPromotionManager(false)} event={selectedEventForPromo} organisateurId={profile?.id} onPromotionCreated={handlePromotionCreated} />

        {/* Modal d'édition d'événement */}
        {showEditModal && editingEvent && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-festival-dark rounded-xl p-4 md:p-6 w-full max-w-5xl max-h-[90vh] overflow-y-auto border border-festival-gray">
              <div className="flex justify-between items-center mb-4 sticky top-0 bg-festival-dark pb-4 border-b border-festival-gray">
                <h2 className="text-xl md:text-2xl font-bold text-white">Modifier : {editingEvent.nom}</h2>
                <button onClick={() => { setShowEditModal(false); setEditingEvent(null); setEditTicketTypes([]); }} className="text-gray-400 hover:text-white p-2">
                  <X className="h-5 md:h-6 w-5 md:w-6" />
                </button>
              </div>

              <div className="mb-6">
                <h3 className="text-lg font-bold text-festival-yellow mb-4">Informations générales</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div><label className="block text-gray-300 mb-2">Nom de l'événement *</label><input type="text" name="nom" value={editFormData.nom} onChange={handleEditInputChange} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                  <div><label className="block text-gray-300 mb-2">Lieu *</label><input type="text" name="lieu" value={editFormData.lieu} onChange={handleEditInputChange} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                  <div><label className="block text-gray-300 mb-2">Date et heure *</label><input type="datetime-local" name="date_event" value={editFormData.date_event} onChange={handleEditInputChange} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                  <div><label className="block text-gray-300 mb-2">Infos supplémentaires</label><input type="text" name="infos_supplementaires" value={editFormData.infos_supplementaires} onChange={handleEditInputChange} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div>
                  <div className="md:col-span-2"><label className="block text-gray-300 mb-2">Description</label><textarea name="description" value={editFormData.description} onChange={handleEditInputChange} rows="3" className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div>
                </div>
              </div>

              <div className="mb-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-bold text-festival-yellow">Types de tickets</h3>
                  <button type="button" onClick={addTicketType} className="bg-festival-yellow text-festival-black px-3 py-1 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-1 text-sm"><PlusCircle className="h-4 w-4" /> Ajouter un type</button>
                </div>

                {editTicketTypes.length === 0 ? (
                  <div className="text-center py-8 bg-festival-black rounded-lg border border-festival-gray"><Ticket className="h-12 w-12 text-gray-500 mx-auto mb-3" /><p className="text-gray-400">Aucun type de ticket</p><button onClick={addTicketType} className="mt-3 text-festival-yellow text-sm hover:underline">Ajouter un type</button></div>
                ) : (
                  <div className="space-y-4">
                    {editTicketTypes.map((type, index) => (
                      <div key={type.id} className="bg-festival-black rounded-lg p-4 border border-festival-gray relative">
                        {editTicketTypes.length > 1 && (
                          <button type="button" onClick={() => removeTicketType(index, type.id)} className="absolute -top-3 -right-3 bg-festival-red text-white p-1.5 rounded-full hover:bg-red-600 transition z-10"><Trash2 className="h-4 w-4" /></button>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-gray-300 mb-2 text-sm">Catégorie</label>
                            <select value={type.categorie} onChange={(e) => handleTicketTypeChange(index, 'categorie', e.target.value)} className="w-full bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none">
                              <option value="simple">Simple</option>
                              <option value="vip">VIP</option>
                              {safePlan.type_vvip && <option value="vvip">VVIP</option>}
                              {safePlan.type_stand && <option value="stand">Stand</option>}
                              {safePlan.type_salon && <option value="salon">Salon</option>}
                              {safePlan.type_personnalise && <option value="personnalise">Personnalisé</option>}
                            </select>
                          </div>
                          <div><label className="block text-gray-300 mb-2 text-sm">Nom *</label><input type="text" value={type.nom} onChange={(e) => handleTicketTypeChange(index, 'nom', e.target.value)} className="w-full bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                          <div><label className="block text-gray-300 mb-2 text-sm">Prix (FCFA) *</label><input type="number" value={type.prix} onChange={(e) => handleTicketTypeChange(index, 'prix', e.target.value)} min="0" className="w-full bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                          <div><label className="block text-gray-300 mb-2 text-sm">Stock *</label><input type="number" value={type.stock} onChange={(e) => handleTicketTypeChange(index, 'stock', e.target.value)} min="0" className="w-full bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                          <div className="md:col-span-2"><label className="block text-gray-300 mb-2 text-sm">Description</label><input type="text" value={type.description || ''} onChange={(e) => handleTicketTypeChange(index, 'description', e.target.value)} className="w-full bg-festival-dark text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div>
                          <div><label className="block text-gray-300 mb-2 text-sm">Couleur du badge</label><input type="color" value={type.badge_couleur} onChange={(e) => handleTicketTypeChange(index, 'badge_couleur', e.target.value)} className="w-full h-10 bg-festival-dark rounded-lg border border-festival-gray cursor-pointer" /></div>
                          <div className="md:col-span-3">
                            <label className="block text-gray-300 mb-2 text-sm">Image du ticket</label>
                            <div className="border-2 border-dashed border-festival-gray rounded-lg p-4 text-center hover:border-festival-yellow transition relative">
                              {type.tempImagePreview || type.image_url ? (
                                <div className="relative inline-block"><img src={type.tempImagePreview || type.image_url} alt={type.nom} className="max-h-32 mx-auto rounded-lg object-contain" /><button type="button" onClick={() => removeTicketImage(index)} className="absolute -top-2 -right-2 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"><X className="h-3 w-3" /></button></div>
                              ) : (
                                <><Upload className="h-8 w-8 text-gray-500 mx-auto mb-2" /><p className="text-xs text-gray-400">Cliquez pour uploader une image</p><p className="text-xs text-gray-500 mt-1">PNG, JPG (max 2 Mo)</p><input type="file" accept="image/*" onChange={(e) => handleTicketImageUpload(index, e)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" disabled={uploadingTicketImage} /></>
                              )}
                              {uploadingTicketImage && <p className="text-xs text-festival-yellow mt-2 flex items-center justify-center gap-1"><Loader className="h-3 w-3 animate-spin" /> Compression...</p>}
                            </div>
                          </div>
                        </div>
                        <div className="mt-4 pt-4 border-t border-festival-gray">
                          <div className="flex justify-between items-center mb-2"><label className="text-gray-300 text-sm">Avantages</label><button type="button" onClick={() => addAvantage(index)} className="text-festival-yellow text-xs flex items-center gap-1 hover:underline"><PlusCircle className="h-3 w-3" /> Ajouter un avantage</button></div>
                          <div className="flex flex-wrap gap-2">
                            {type.avantages?.map((av, idx) => (<div key={idx} className="bg-festival-dark rounded-full px-3 py-1 text-xs text-gray-300 flex items-center gap-1"><Gift className="h-3 w-3 text-festival-yellow" />{av}<button type="button" onClick={() => removeAvantage(index, idx)} className="text-festival-red hover:text-red-400 ml-1"><X className="h-3 w-3" /></button></div>))}
                            {(!type.avantages || type.avantages.length === 0) && <p className="text-xs text-gray-500">Aucun avantage</p>}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex gap-4 justify-end pt-4 border-t border-festival-gray">
                <button onClick={() => { setShowEditModal(false); setEditingEvent(null); setEditTicketTypes([]); }} className="px-6 py-3 rounded-lg border border-festival-gray text-gray-300 hover:bg-festival-gray transition">Annuler</button>
                <button onClick={handleSaveEvent} disabled={savingEvent} className="px-6 py-3 rounded-lg bg-festival-yellow text-festival-black font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-2">
                  {savingEvent ? <><Loader className="h-5 w-5 animate-spin" /> Enregistrement...</> : <><Save className="h-5 w-5" /> Enregistrer</>}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}