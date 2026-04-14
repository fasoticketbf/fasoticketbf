import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { useAuth } from '../context/AuthContext';
import { 
  Users, Calendar, Ticket, TrendingUp, UserPlus, Trash2,
  CheckCircle, Download, Search, RefreshCw, Phone, AlertCircle,
  Clock, RotateCcw, Eye, Smartphone, Mail, Loader, Filter, X,
  Star, Plus, Edit, Image as ImageIcon, Upload, Shield,
  MessageCircle, Award, Code, LayoutDashboard, Key, Save, WifiOff,
  LogOut, Palette, Tag, DollarSign, Crown, Calendar as CalendarIcon,
  Building2, MapPin, Settings, Bus, CreditCard, Globe, Truck,
  ChevronDown, ChevronUp, Bell, Sparkles, Store, Route, Headphones,
  FileSpreadsheet, FileText, TrendingUp as TrendingUpIcon, Zap,
  GraduationCap, History, WifiOff as WifiOffIcon, QrCode, EyeOff,
  Percent, Power, PowerOff, Lock, Unlock, AlertTriangle, Check
} from 'lucide-react';
import toast from 'react-hot-toast';
import AdminAvisTab from '../components/AdminAvisTab';
import AdminCodesTab from '../components/AdminCodesTab';
import ConfigPaiement from '../components/ConfigPaiement';
import ThemeManager from '../components/ThemeManager';
import PlansManager from '../components/PlansManager';
import generateAdminReportPDF from '../components/ExportAdminPDF';

// Composants Transport
import TransportSocietesTab from '../components/TransportSocietesTab';
import TransportTrajetsTab from '../components/TransportTrajetsTab';
import TransportConfigTab from '../components/TransportConfigTab';

// =====================================================
// CONSTANTES
// =====================================================
const MASTER_ADMIN_EMAIL = 'ttahirou220@yahoo.com';
const MIN_EMAIL_CHANGE_DAYS = 15;

// Icônes pour les avantages
const AVANTAGES_ICONES = {
  staff: Users,
  guichets: Store,
  trajets_illimites: Route,
  horaires_illimites: Clock,
  ventes_illimitees: Ticket,
  support_24_7: Headphones,
  tableau_bord_temps_reel: TrendingUp,
  gestion_avis: MessageCircle,
  export_csv: FileSpreadsheet,
  export_excel: FileSpreadsheet,
  export_pdf: FileText,
  statistiques_avancees: TrendingUpIcon,
  gps_bus: MapPin,
  communication_interne: MessageCircle,
  marketing_sms: Smartphone,
  marketing_email: MessageCircle,
  personnalisation_ticket: Ticket,
  multi_villes: MapPin,
  paiement_orange: Smartphone,
  paiement_moov: Smartphone,
  commission_reduite: Percent,
  badge_premium: Award,
  priorite_support: Zap,
  formation_gratuite: GraduationCap,
  api_acces: Code,
  rapports_personnalises: FileText,
  alerte_stock: Bell,
  historique_illimite: History,
  mode_hors_ligne: WifiOffIcon,
  scan_qr_rapide: QrCode,
  annulation_gratuite: RotateCcw,
  remboursement_automatique: RotateCcw
};

// =====================================================
// FONCTION DE COMPRESSION D'IMAGE
// =====================================================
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

// =====================================================
// COMPOSANT DE CONFIGURATION DES AVANTAGES TRANSPORT
// =====================================================
function TransportAvantagesConfigInline() {
  const [avantages, setAvantages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('basique');
  const [prixPlans, setPrixPlans] = useState({ basique: 100000, premium: 175000 });
  const [editingPrix, setEditingPrix] = useState(false);
  const [tempPrix, setTempPrix] = useState({ basique: 100000, premium: 175000 });
  const [togglingId, setTogglingId] = useState(null);
  
  const fetchInProgress = useRef(false);
  const toggleInProgress = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchAvantages();
    fetchPrixPlans();
    
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchPrixPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('transport_prix_plans')
        .select('*')
        .maybeSingle();
      
      if (error) throw error;
      
      if (mountedRef.current && data) {
        setPrixPlans({
          basique: data.prix_basique || 100000,
          premium: data.prix_premium || 175000
        });
        setTempPrix({
          basique: data.prix_basique || 100000,
          premium: data.prix_premium || 175000
        });
      }
    } catch (error) {
      console.error('Erreur chargement prix:', error);
    }
  };

  const fetchAvantages = async () => {
    if (fetchInProgress.current) return;
    fetchInProgress.current = true;
    
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('transport_avantages_plans')
        .select('*')
        .order('ordre', { ascending: true });
      
      if (error) throw error;
      
      if (mountedRef.current) {
        setAvantages(data || []);
      }
    } catch (error) {
      console.error('Erreur chargement avantages:', error);
      if (mountedRef.current) {
        toast.error('Erreur lors du chargement des avantages');
      }
    } finally {
      setLoading(false);
      setTimeout(() => {
        fetchInProgress.current = false;
      }, 500);
    }
  };

  const handleToggleAvantage = async (avantageId, estActif) => {
    if (toggleInProgress.current || togglingId) {
      toast.info('Opération en cours, veuillez patienter...');
      return;
    }
    
    toggleInProgress.current = true;
    setTogglingId(avantageId);
    
    const previousState = [...avantages];
    const newEstActif = !estActif;
    
    try {
      setAvantages(prev => prev.map(a => 
        a.id === avantageId ? { ...a, est_actif: newEstActif } : a
      ));
      
      const { error } = await supabaseAdmin
        .from('transport_avantages_plans')
        .update({ 
          est_actif: newEstActif, 
          updated_at: new Date().toISOString() 
        })
        .eq('id', avantageId);
      
      if (error) {
        if (mountedRef.current) {
          setAvantages(previousState);
        }
        
        console.error('Erreur Supabase:', error);
        
        if (error.code === '42501') {
          toast.error('Erreur de permission. Vérifiez la clé service_role.');
        } else {
          toast.error('Erreur: ' + error.message);
        }
        return;
      }
      
      if (mountedRef.current) {
        toast.success(`Avantage ${newEstActif ? 'activé' : 'désactivé'}`);
      }
      
    } catch (error) {
      console.error('Exception:', error);
      if (mountedRef.current) {
        setAvantages(previousState);
      }
      toast.error('Erreur inattendue: ' + error.message);
    } finally {
      setTimeout(() => {
        toggleInProgress.current = false;
        setTogglingId(null);
      }, 1000);
    }
  };

  const handleSavePrix = async () => {
    if (saving) return;
    
    setSaving(true);
    
    try {
      const { error } = await supabaseAdmin
        .from('transport_prix_plans')
        .upsert({
          id: 1,
          prix_basique: tempPrix.basique,
          prix_premium: tempPrix.premium,
          updated_at: new Date().toISOString()
        });
      
      if (error) throw error;
      
      setPrixPlans(tempPrix);
      setEditingPrix(false);
      
      if (mountedRef.current) {
        toast.success('Prix mis à jour avec succès');
      }
    } catch (error) {
      console.error('Erreur sauvegarde prix:', error);
      toast.error('Erreur: ' + error.message);
    } finally {
      setSaving(false);
    }
  };

  const avantagesBasique = useMemo(() => {
    return avantages
      .filter(a => a.plan_type === 'basique')
      .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
  }, [avantages]);
  
  const avantagesPremium = useMemo(() => {
    return avantages
      .filter(a => a.plan_type === 'premium')
      .sort((a, b) => (a.ordre || 0) - (b.ordre || 0));
  }, [avantages]);
  
  const avantagesAffiches = activeTab === 'basique' ? avantagesBasique : avantagesPremium;

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-festival-yellow" />
            Prix des abonnements
          </h3>
          {!editingPrix ? (
            <button 
              onClick={() => { setTempPrix(prixPlans); setEditingPrix(true); }} 
              className="text-festival-yellow hover:text-yellow-400 transition flex items-center gap-1"
            >
              <Edit className="h-4 w-4" /> Modifier
            </button>
          ) : (
            <div className="flex gap-2">
              <button 
                onClick={handleSavePrix} 
                disabled={saving}
                className="bg-green-500/20 text-green-500 px-3 py-1 rounded-lg hover:bg-green-500/30 transition flex items-center gap-1"
              >
                {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} 
                Enregistrer
              </button>
              <button 
                onClick={() => { setTempPrix(prixPlans); setEditingPrix(false); }} 
                className="text-gray-400 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-festival-black rounded-lg p-4 border border-blue-500/30">
            <h4 className="text-blue-400 font-bold mb-2">Plan Basique</h4>
            {editingPrix ? (
              <div className="flex items-center gap-2">
                <input 
                  type="number" 
                  value={tempPrix.basique} 
                  onChange={(e) => setTempPrix({ ...tempPrix, basique: parseInt(e.target.value) || 0 })} 
                  className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" 
                  min="0" 
                  step="1000" 
                />
                <span className="text-gray-400">FCFA</span>
              </div>
            ) : (
              <p className="text-2xl font-bold text-blue-400">
                {prixPlans.basique.toLocaleString()} FCFA
              </p>
            )}
            <p className="text-xs text-gray-500 mt-1">par mois</p>
          </div>
          
          <div className="bg-festival-black rounded-lg p-4 border border-purple-500/30">
            <h4 className="text-purple-400 font-bold mb-2 flex items-center gap-2">
              Plan Premium <Crown className="h-4 w-4" />
            </h4>
            {editingPrix ? (
              <div className="flex items-center gap-2">
                <input 
                  type="number" 
                  value={tempPrix.premium} 
                  onChange={(e) => setTempPrix({ ...tempPrix, premium: parseInt(e.target.value) || 0 })} 
                  className="w-full bg-festival-dark text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" 
                  min="0" 
                  step="1000" 
                />
                <span className="text-gray-400">FCFA</span>
              </div>
            ) : (
              <p className="text-2xl font-bold text-purple-400">
                {prixPlans.premium.toLocaleString()} FCFA
              </p>
            )}
            <p className="text-xs text-gray-500 mt-1">par mois</p>
          </div>
        </div>
      </div>

      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4">Configuration des avantages par plan</h3>
        <p className="text-gray-400 text-sm mb-6">
          Activez ou désactivez les avantages pour chaque plan. Les modifications sont appliquées immédiatement.
        </p>

        <div className="flex gap-4 mb-6">
          <button 
            onClick={() => setActiveTab('basique')} 
            className={`px-6 py-3 rounded-lg font-bold transition flex items-center gap-2 ${
              activeTab === 'basique' 
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' 
                : 'bg-festival-black text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            <Ticket className="h-5 w-5" /> 
            Plan Basique ({avantagesBasique.filter(a => a.est_actif).length} actifs)
          </button>
          <button 
            onClick={() => setActiveTab('premium')} 
            className={`px-6 py-3 rounded-lg font-bold transition flex items-center gap-2 ${
              activeTab === 'premium' 
                ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' 
                : 'bg-festival-black text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            <Award className="h-5 w-5" /> 
            Plan Premium ({avantagesPremium.filter(a => a.est_actif).length} actifs)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto p-2">
          {avantagesAffiches.map((avantage) => {
            const IconComponent = AVANTAGES_ICONES[avantage.avantage_key] || CheckCircle;
            const isToggling = togglingId === avantage.id;
            
            return (
              <div 
                key={avantage.id} 
                className={`bg-festival-black rounded-lg p-4 border transition ${
                  avantage.est_actif 
                    ? 'border-green-500/30 bg-green-500/5' 
                    : 'border-festival-gray opacity-60'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <div className={`p-2 rounded-lg ${
                      avantage.est_actif 
                        ? (activeTab === 'basique' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400')
                        : 'bg-gray-500/20 text-gray-400'
                    }`}>
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-sm">{avantage.avantage_nom}</h4>
                      {avantage.avantage_description && (
                        <p className="text-xs text-gray-400 mt-1">{avantage.avantage_description}</p>
                      )}
                    </div>
                  </div>
                  
                  <button 
                    onClick={() => handleToggleAvantage(avantage.id, avantage.est_actif)} 
                    disabled={isToggling}
                    className={`p-2 rounded-lg transition ml-2 disabled:opacity-50 ${
                      avantage.est_actif 
                        ? 'bg-green-500/20 text-green-500 hover:bg-green-500/30' 
                        : 'bg-gray-500/20 text-gray-400 hover:bg-gray-500/30'
                    }`}
                    title={avantage.est_actif ? 'Désactiver' : 'Activer'}
                  >
                    {isToggling ? (
                      <Loader className="h-4 w-4 animate-spin" />
                    ) : avantage.est_actif ? (
                      <Power className="h-4 w-4" />
                    ) : (
                      <PowerOff className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 p-4 bg-festival-black rounded-lg border border-festival-gray">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-400 text-sm">
                Avantages actifs pour le plan <span className="text-festival-yellow capitalize">{activeTab}</span>
              </p>
              <p className="text-2xl font-bold text-white">
                {avantagesAffiches.filter(a => a.est_actif).length} / {avantagesAffiches.length}
              </p>
            </div>
            <button
              onClick={fetchAvantages}
              className="text-festival-yellow hover:text-yellow-400 transition flex items-center gap-1"
            >
              <RefreshCw className="h-4 w-4" />
              Rafraîchir
            </button>
          </div>
        </div>
      </div>

      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <Bell className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">Fonctionnement :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li><span className="text-green-500 font-bold">Activé</span> : l'avantage est visible et fonctionnel</li>
              <li><span className="text-gray-400 font-bold">Désactivé</span> : l'avantage n'apparaît plus</li>
              <li>Les modifications sont appliquées immédiatement</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

// =====================================================
// COMPOSANT PRINCIPAL DASHBOARD ADMIN
// =====================================================
export default function DashboardAdmin() {
  const { profile, user, signOut, initialized } = useAuth();
  const navigate = useNavigate();
  
  const [activeTab, setActiveTab] = useState('dashboard');
  const [transportSubTab, setTransportSubTab] = useState('societes');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [users, setUsers] = useState([]);
  const [evenements, setEvenements] = useState([]);
  const [agents, setAgents] = useState([]);
  const [ticketTypes, setTicketTypes] = useState([]);
  const [expirationStatus, setExpirationStatus] = useState([]);
  const [sponsors, setSponsors] = useState([]);
  const [abonnements, setAbonnements] = useState([]);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalOrganisateurs: 0,
    totalEvenements: 0,
    totalAgents: 0,
    totalVentesPlans: 0,
    totalRevenusPlans: 0,
    expiredCount: 0,
    expiringSoonCount: 0,
    totalAvis: 0,
    pendingAvis: 0
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPlan, setFilterPlan] = useState('');
  const [showAddUser, setShowAddUser] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  const [reactivatingUser, setReactivatingUser] = useState(null);
  const [showReactivation, setShowReactivation] = useState(false);
  const [reactivationDuree, setReactivationDuree] = useState('30');
  const [showUserDetails, setShowUserDetails] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [plans, setPlans] = useState([]);
  
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileForm, setProfileForm] = useState({ email: '', newPassword: '', confirmPassword: '' });
  const [profileLoading, setProfileLoading] = useState(false);
  const [lastEmailChange, setLastEmailChange] = useState(null);
  const [daysSinceLastChange, setDaysSinceLastChange] = useState(null);
  
  const [showSponsorModal, setShowSponsorModal] = useState(false);
  const [editingSponsor, setEditingSponsor] = useState(null);
  const [sponsorForm, setSponsorForm] = useState({ nom: '', logo_url: '', site_web: '', est_actif: true, ordre: 0 });
  const [sponsorLogoFile, setSponsorLogoFile] = useState(null);
  const [sponsorLogoPreview, setSponsorLogoPreview] = useState(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingSponsor, setSavingSponsor] = useState(false);

  const [showChangePlanModal, setShowChangePlanModal] = useState(false);
  const [selectedUserForPlan, setSelectedUserForPlan] = useState(null);
  const [newPlanId, setNewPlanId] = useState('');
  const [changingPlan, setChangingPlan] = useState(false);

  const [showExtendModal, setShowExtendModal] = useState(false);
  const [selectedUserForExtend, setSelectedUserForExtend] = useState(null);
  const [extendDays, setExtendDays] = useState(30);
  const [extending, setExtending] = useState(false);

  const [newUser, setNewUser] = useState({
    email: '', password: '', confirmPassword: '', nom_complet: '', nom_structure: '',
    telephone: '', num_orange: '', nom_paiement: '', num_moov: '', nom_paiement_moov: '',
    duree: '30', role: 'organisateur', plan_id: ''
  });

  const [transportActive, setTransportActive] = useState(false);

  const mountedRef = useRef(true);
  const dataFetchInProgress = useRef(false);
  const actionInProgress = useRef(false);

  // =====================================================
  // EFFECTS
  // =====================================================
  useEffect(() => { 
    mountedRef.current = true; 
    return () => { mountedRef.current = false; }; 
  }, []);
  
  useEffect(() => { 
    if (!initialized) return; 
    if (user && profile) { 
      fetchAllData(); 
      checkExpiredOrganisateurs(); 
      fetchStatsForTabs(); 
      fetchPlans(); 
      fetchTransportConfig(); 
      setupRealtimeSubscriptions(); 
    } 
  }, [user, profile, initialized]);
  
  useEffect(() => { 
    const handleOffline = () => { 
      setNetworkError(true); 
      toast.error('Connexion internet perdue.'); 
    }; 
    const handleOnline = () => { 
      setNetworkError(false); 
      toast.success('Connexion rétablie'); 
      fetchAllData(); 
    }; 
    window.addEventListener('offline', handleOffline); 
    window.addEventListener('online', handleOnline); 
    return () => { 
      window.removeEventListener('offline', handleOffline); 
      window.removeEventListener('online', handleOnline); 
    }; 
  }, []);

  useEffect(() => { 
    if (isCurrentUserMasterAdmin()) return; 
    const fetchLastEmailChange = async () => { 
      if (!user?.id) return; 
      try { 
        const { data, error } = await supabase.from('profiles').select('last_email_change, created_at').eq('id', user.id).single(); 
        if (error) throw error; 
        const lastChange = data?.last_email_change || data?.created_at; 
        if (lastChange) { 
          setLastEmailChange(lastChange); 
          const daysDiff = Math.floor((Date.now() - new Date(lastChange)) / (1000 * 60 * 60 * 24)); 
          setDaysSinceLastChange(daysDiff); 
        } 
      } catch (error) { 
        console.error('Erreur chargement last_email_change:', error); 
      } 
    }; 
    fetchLastEmailChange(); 
  }, [user?.id]);

  // =====================================================
  // FETCH FUNCTIONS
  // =====================================================
  const fetchPlans = async () => { 
    try { 
      const { data, error } = await supabase.from('plans').select('*').order('ordre', { ascending: true }); 
      if (error) throw error; 
      setPlans(data || []); 
    } catch (error) { 
      console.error('Erreur chargement plans:', error); 
    } 
  };
  
  const fetchTransportConfig = async () => { 
    try { 
      const { data, error } = await supabase.from('config_transport').select('est_actif').eq('id', 1).single(); 
      if (error && error.code !== 'PGRST116') throw error; 
      if (mountedRef.current) setTransportActive(data?.est_actif || false); 
    } catch (error) { 
      console.error('Erreur chargement config transport:', error); 
    } 
  };

  const setupRealtimeSubscriptions = () => { 
    if (!user?.id) return; 
    const usersChannel = supabase.channel('admin-users').on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => { if (mountedRef.current) fetchAllData(); }).subscribe(); 
    const eventsChannel = supabase.channel('admin-events').on('postgres_changes', { event: '*', schema: 'public', table: 'evenements' }, () => { if (mountedRef.current) fetchAllData(); }).subscribe(); 
    const abonnementsChannel = supabase.channel('admin-abonnements').on('postgres_changes', { event: '*', schema: 'public', table: 'abonnements_organisateurs' }, () => { if (mountedRef.current) fetchAllData(); }).subscribe(); 
    return () => { usersChannel.unsubscribe(); eventsChannel.unsubscribe(); abonnementsChannel.unsubscribe(); }; 
  };

  const fetchStatsForTabs = async () => { 
    try { 
      const [avisResult] = await Promise.all([supabase.from('avis').select('*')]); 
      const avisData = avisResult.data || []; 
      setStats(prev => ({ ...prev, totalAvis: avisData.length, pendingAvis: avisData.filter(a => !a.est_approuve).length })); 
    } catch (error) { 
      console.error('Erreur chargement stats onglets:', error); 
    } 
  };

  const refreshAllData = async () => { 
    if (refreshing) return; 
    setRefreshing(true); 
    const toastId = toast.loading('Rafraîchissement en cours...'); 
    try { 
      await Promise.all([fetchAllData(), fetchPlans(), checkExpiredOrganisateurs(), fetchStatsForTabs(), fetchTransportConfig()]); 
      toast.success('Données actualisées', { id: toastId }); 
    } catch (error) { 
      toast.error('Erreur lors du rafraîchissement', { id: toastId }); 
    } finally { 
      setRefreshing(false); 
    } 
  };

  const fetchAllData = useCallback(async (retryAttempt = 0) => { 
    if (!user?.id) return; 
    if (dataFetchInProgress.current) return; 
    dataFetchInProgress.current = true; 
    try { 
      setLoading(true); 
      setError(null); 
      const [profilesResult, eventsResult, typesResult, agentsResult, sponsorsResult, abonnementsResult] = await Promise.all([
        supabase.from('profiles').select('*').neq('role', 'agent').order('created_at', { ascending: false }), 
        supabase.from('evenements').select(`*, profiles:organisateur_id (nom_structure, email, telephone, num_orange)`).order('created_at', { ascending: false }), 
        supabase.from('ticket_types').select(`*, evenements:evenement_id (nom, organisateur_id)`).order('created_at', { ascending: false }), 
        supabase.from('agents').select(`*, profiles:organisateur_id (email, nom_structure)`).order('created_at', { ascending: false }), 
        supabase.from('sponsors').select('*').order('ordre', { ascending: true }), 
        supabase.from('abonnements_organisateurs').select('*').order('created_at', { ascending: false })
      ]); 
      if (profilesResult.error) throw profilesResult.error; 
      if (eventsResult.error) throw eventsResult.error; 
      if (typesResult.error) throw typesResult.error; 
      if (agentsResult.error) throw agentsResult.error; 
      if (mountedRef.current) { 
        setUsers(profilesResult.data || []); 
        setEvenements(eventsResult.data || []); 
        setTicketTypes(typesResult.data || []); 
        setAgents(agentsResult.data || []); 
        setSponsors(sponsorsResult.data || []); 
        setAbonnements(abonnementsResult.data || []); 
        const ventesPlans = abonnementsResult.data?.filter(a => a.statut === 'actif' || a.statut === 'payé').length || 0; 
        const revenusPlans = abonnementsResult.data?.reduce((sum, a) => sum + (a.montant_paye || 0), 0) || 0; 
        setStats(prev => ({ ...prev, totalUsers: profilesResult.data?.length || 0, totalOrganisateurs: profilesResult.data?.filter(p => p.role === 'organisateur').length || 0, totalEvenements: eventsResult.data?.length || 0, totalAgents: agentsResult.data?.length || 0, totalVentesPlans: ventesPlans, totalRevenusPlans: revenusPlans })); 
      } 
    } catch (error) { 
      if (error.message?.includes('network') || error.message?.includes('fetch')) { 
        setNetworkError(true); 
        if (retryAttempt < 2) { 
          setTimeout(() => fetchAllData(retryAttempt + 1), 2000); 
          return; 
        } 
      } 
      setError(error.message); 
      toast.error('Erreur lors du chargement des données'); 
    } finally { 
      if (mountedRef.current) setLoading(false); 
      setTimeout(() => { dataFetchInProgress.current = false; }, 500); 
    } 
  }, [user?.id]);

  const checkExpiredOrganisateurs = async () => { 
    try { 
      const { data, error } = await supabase.rpc('check_and_update_expired_organisateurs'); 
      if (error) { 
        console.log('Fonction non disponible'); 
        return; 
      } 
      setExpirationStatus(data || []); 
      const expired = data?.filter(d => d.user_status === 'expiré') || []; 
      const expiringSoon = data?.filter(d => d.user_status === 'bientôt expiré') || []; 
      setStats(prev => ({ ...prev, expiredCount: expired.length, expiringSoonCount: expiringSoon.length })); 
      if (expired.length > 0) toast.success(`${expired.length} organisateur(s) désactivé(s) automatiquement`); 
    } catch (error) { 
      console.error('Erreur vérification expiration:', error); 
    } 
  };

  // =====================================================
  // HANDLER FUNCTIONS
  // =====================================================
  const handleDeleteEvent = async (eventId, eventNom) => { 
    if (!window.confirm(`Supprimer l'événement "${eventNom}" ?`)) return; 
    setDeletingEvent(eventId); 
    try { 
      const { error } = await supabase.from('evenements').delete().eq('id', eventId); 
      if (error) throw error; 
      toast.success(`Événement "${eventNom}" supprimé`); 
      fetchAllData(); 
    } catch (error) { 
      toast.error('Erreur lors de la suppression'); 
    } finally { 
      setDeletingEvent(null); 
    } 
  };

  const deleteUser = async (userId, userEmail, userRole) => { 
    if (isMasterAdmin(userEmail)) { 
      toast.error('❌ Impossible de supprimer l\'administrateur principal'); 
      return; 
    } 
    if (userRole === 'admin' && !isCurrentUserMasterAdmin()) { 
      toast.error('❌ Seul l\'administrateur principal peut supprimer un autre administrateur'); 
      return; 
    } 
    if (!window.confirm(`Supprimer définitivement l'utilisateur "${userEmail}" ?`)) return; 
    const deletingToast = toast.loading(`Suppression de ${userEmail} en cours...`); 
    try { 
      await supabase.from('agents').delete().eq('organisateur_id', userId); 
      await supabase.from('codes').delete().eq('organisateur_id', userId); 
      const { data: eventIds } = await supabase.from('evenements').select('id').eq('organisateur_id', userId); 
      if (eventIds && eventIds.length > 0) { 
        const eventIdList = eventIds.map(e => e.id); 
        await supabase.from('promotions').delete().in('evenement_id', eventIdList); 
        await supabase.from('ticket_types').delete().in('evenement_id', eventIdList); 
        await supabase.from('ventes').delete().in('evenement_id', eventIdList); 
      } 
      await supabase.from('evenements').delete().eq('organisateur_id', userId); 
      const { error: profileError } = await supabase.from('profiles').delete().eq('id', userId); 
      if (profileError) throw profileError; 
      try { 
        await supabaseAdmin.auth.admin.deleteUser(userId); 
        toast.success(`Utilisateur "${userEmail}" supprimé définitivement`, { id: deletingToast }); 
      } catch (authErr) { 
        toast.warning('Utilisateur supprimé du profil mais erreur sur l\'authentification.', { id: deletingToast }); 
      } 
      await refreshAllData(); 
    } catch (error) { 
      toast.error(error.message || 'Erreur lors de la suppression', { id: deletingToast }); 
    } 
  };

  const handleChangePlan = async () => { 
    if (!selectedUserForPlan || !newPlanId) { 
      toast.error('Veuillez sélectionner un plan'); 
      return; 
    } 
    setChangingPlan(true); 
    try { 
      const selectedPlan = plans.find(p => p.id === newPlanId); 
      if (!selectedPlan) throw new Error('Plan non trouvé'); 
      const oldPlanId = selectedUserForPlan.plan_id; 
      const oldPlan = plans.find(p => p.id === oldPlanId); 
      let nouvelleExpiration = new Date(); 
      nouvelleExpiration.setDate(nouvelleExpiration.getDate() + selectedPlan.duree_jours); 
      const { error: updateError } = await supabase.from('profiles').update({ plan_id: newPlanId, date_expiration: nouvelleExpiration.toISOString(), updated_at: new Date().toISOString() }).eq('id', selectedUserForPlan.id); 
      if (updateError) throw updateError; 
      await supabase.from('abonnements_organisateurs').update({ statut: 'inactif', updated_at: new Date().toISOString() }).eq('organisateur_id', selectedUserForPlan.id).eq('statut', 'actif'); 
      await supabase.from('abonnements_organisateurs').insert({ organisateur_id: selectedUserForPlan.id, plan: selectedPlan.nom.toLowerCase(), date_debut: new Date().toISOString(), date_fin: nouvelleExpiration.toISOString(), montant_paye: selectedPlan.prix, statut: 'actif', ancien_plan: oldPlan?.nom?.toLowerCase() || null, type_changement: oldPlan?.nom === 'Premium' && selectedPlan.nom === 'Basique' ? 'downgrade' : 'upgrade' }); 
      toast.success(`✅ Plan changé pour ${selectedUserForPlan.email} : ${oldPlan?.nom || 'Aucun'} → ${selectedPlan.nom}`); 
      setShowChangePlanModal(false); 
      setSelectedUserForPlan(null); 
      setNewPlanId(''); 
      await refreshAllData(); 
    } catch (error) { 
      toast.error(error.message || 'Erreur lors du changement de plan'); 
    } finally { 
      setChangingPlan(false); 
    } 
  };

  const handleExtendAbonnement = async () => { 
    if (!selectedUserForExtend || !extendDays) { 
      toast.error('Veuillez spécifier une durée'); 
      return; 
    } 
    setExtending(true); 
    try { 
      const { data: userData, error: fetchError } = await supabase.from('profiles').select('date_expiration').eq('id', selectedUserForExtend.id).single(); 
      if (fetchError) throw fetchError; 
      const currentExpiration = userData.date_expiration ? new Date(userData.date_expiration) : new Date(); 
      if (currentExpiration < new Date()) { 
        currentExpiration.setDate(currentExpiration.getDate() + extendDays); 
      } else { 
        currentExpiration.setDate(currentExpiration.getDate() + extendDays); 
      } 
      const { error } = await supabase.from('profiles').update({ date_expiration: currentExpiration.toISOString(), est_actif: true, updated_at: new Date().toISOString() }).eq('id', selectedUserForExtend.id); 
      if (error) throw error; 
      await supabase.from('abonnements_organisateurs').insert({ organisateur_id: selectedUserForExtend.id, plan: selectedUserForExtend.plan_id ? (plans.find(p => p.id === selectedUserForExtend.plan_id)?.nom.toLowerCase() || 'basique') : 'basique', date_debut: new Date().toISOString(), date_fin: currentExpiration.toISOString(), montant_paye: 0, statut: 'actif', type_changement: 'extension' }); 
      toast.success(`Abonnement prolongé de ${extendDays} jours pour ${selectedUserForExtend.email}`); 
      setShowExtendModal(false); 
      setSelectedUserForExtend(null); 
      setExtendDays(30); 
      refreshAllData(); 
    } catch (error) { 
      toast.error('Erreur lors de la prolongation'); 
    } finally { 
      setExtending(false); 
    } 
  };

  const handleAddUser = async (e) => { 
    e.preventDefault(); 
    if (actionInProgress.current) { 
      toast.info('Opération en cours, veuillez patienter...'); 
      return; 
    }
    actionInProgress.current = true;
    
    if (newUser.role === 'organisateur') { 
      if (!newUser.email || !newUser.password || !newUser.nom_structure || !newUser.telephone || !newUser.num_orange || !newUser.nom_paiement) { 
        toast.error('Veuillez remplir tous les champs obligatoires'); 
        actionInProgress.current = false;
        return; 
      } 
    } else { 
      if (!newUser.email || !newUser.password || !newUser.nom_complet) { 
        toast.error('Veuillez remplir tous les champs obligatoires'); 
        actionInProgress.current = false;
        return; 
      } 
    } 
    if (newUser.password !== newUser.confirmPassword) { 
      toast.error('Les mots de passe ne correspondent pas'); 
      actionInProgress.current = false;
      return; 
    } 
    if (newUser.password.length < 6) { 
      toast.error('Le mot de passe doit contenir au moins 6 caractères'); 
      actionInProgress.current = false;
      return; 
    } 
    setCreatingUser(true); 
    try { 
      const dateExpiration = new Date(); 
      const selectedPlan = plans.find(p => p.id === newUser.plan_id); 
      const dureeJours = selectedPlan ? selectedPlan.duree_jours : 30; 
      dateExpiration.setDate(dateExpiration.getDate() + dureeJours); 
      const userMetadata = { role: newUser.role, ...(newUser.role === 'organisateur' ? { nom_structure: newUser.nom_structure } : { nom_complet: newUser.nom_complet }) }; 
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({ email: newUser.email.trim(), password: newUser.password.trim(), email_confirm: true, user_metadata: userMetadata }); 
      if (authError) throw authError; 
      if (authData?.user) { 
        const profileData = { id: authData.user.id, email: newUser.email.trim(), role: newUser.role, est_actif: true, plan_id: newUser.plan_id || null }; 
        if (newUser.role === 'organisateur') { 
          profileData.nom_structure = newUser.nom_structure.trim(); 
          profileData.telephone = newUser.telephone?.trim() || null; 
          profileData.num_orange = newUser.num_orange?.trim() || null; 
          profileData.nom_paiement = newUser.nom_paiement?.trim() || null; 
          profileData.num_moov = newUser.num_moov?.trim() || null; 
          profileData.nom_paiement_moov = newUser.nom_paiement_moov?.trim() || null; 
          profileData.date_expiration = dateExpiration.toISOString(); 
        } else { 
          profileData.nom_complet = newUser.nom_complet.trim(); 
        } 
        const { error: profileError } = await supabase.from('profiles').insert(profileData); 
        if (profileError) throw profileError; 
        if (newUser.role === 'organisateur') { 
          const { data: existingPartner } = await supabase.from('partenaires').select('id').eq('organisateur_id', authData.user.id).maybeSingle(); 
          if (!existingPartner) { 
            await supabase.from('partenaires').insert({ organisateur_id: authData.user.id, nom_structure: newUser.nom_structure.trim(), nombre_evenements: 0, premier_evenement: null, dernier_evenement: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }); 
          } 
        } 
        if (selectedPlan) { 
          await supabase.from('abonnements_organisateurs').insert({ organisateur_id: authData.user.id, plan: selectedPlan.nom.toLowerCase(), date_debut: new Date().toISOString(), date_fin: dateExpiration.toISOString(), montant_paye: selectedPlan.prix, statut: 'actif' }); 
        } 
        toast.success(`${newUser.role === 'admin' ? 'Admin' : 'Organisateur'} créé avec succès !`); 
        setShowAddUser(false); 
        resetNewUserForm(); 
        refreshAllData(); 
      } 
    } catch (error) { 
      toast.error(error.message || 'Erreur lors de la création'); 
    } finally { 
      setCreatingUser(false); 
      setTimeout(() => { actionInProgress.current = false; }, 1000);
    } 
  };

  const resetNewUserForm = () => { 
    setNewUser({ email: '', password: '', confirmPassword: '', nom_complet: '', nom_structure: '', telephone: '', num_orange: '', nom_paiement: '', num_moov: '', nom_paiement_moov: '', duree: '30', role: 'organisateur', plan_id: '' }); 
  };

  const handleReactivation = async () => { 
    if (!reactivatingUser || !reactivationDuree) { 
      toast.error('Veuillez spécifier une durée'); 
      return; 
    } 
    try { 
      const { error } = await supabase.from('profiles').update({ est_actif: true, date_expiration: new Date(Date.now() + parseInt(reactivationDuree) * 24 * 60 * 60 * 1000).toISOString() }).eq('id', reactivatingUser); 
      if (error) throw error; 
      toast.success('Organisateur réactivé avec succès'); 
      setShowReactivation(false); 
      setReactivatingUser(null); 
      setReactivationDuree('30'); 
      refreshAllData(); 
    } catch (error) { 
      toast.error('Erreur lors de la réactivation'); 
    } 
  };

  const isCurrentUserMasterAdmin = () => user?.email === MASTER_ADMIN_EMAIL;
  const isMasterAdmin = (email) => email === MASTER_ADMIN_EMAIL;

  const handleProfileUpdate = async (e) => { 
    e.preventDefault(); 
    if (!isCurrentUserMasterAdmin()) { 
      if (profileForm.email && profileForm.email !== user?.email) { 
        if (daysSinceLastChange !== null && daysSinceLastChange < MIN_EMAIL_CHANGE_DAYS) { 
          toast.error(`Vous devez attendre encore ${MIN_EMAIL_CHANGE_DAYS - daysSinceLastChange} jours avant de pouvoir changer votre email`); 
          return; 
        } 
      } 
    } 
    if (profileForm.newPassword && profileForm.newPassword !== profileForm.confirmPassword) { 
      toast.error('Les mots de passe ne correspondent pas'); 
      return; 
    } 
    if (profileForm.newPassword && profileForm.newPassword.length < 6) { 
      toast.error('Le mot de passe doit contenir au moins 6 caractères'); 
      return; 
    } 
    setProfileLoading(true); 
    try { 
      if (profileForm.email && profileForm.email !== user?.email) { 
        const { error: emailError } = await supabase.auth.updateUser({ email: profileForm.email.trim() }); 
        if (emailError) throw emailError; 
        const { error: profileError } = await supabase.from('profiles').update({ email: profileForm.email.trim(), last_email_change: new Date().toISOString() }).eq('id', user.id); 
        if (profileError) throw profileError; 
        toast.success('Email modifié avec succès ! Veuillez vous reconnecter.'); 
        setTimeout(() => signOut(), 2000); 
      } 
      if (profileForm.newPassword) { 
        const { error: passwordError } = await supabase.auth.updateUser({ password: profileForm.newPassword }); 
        if (passwordError) throw passwordError; 
        toast.success('Mot de passe modifié avec succès !'); 
      } 
      setShowProfileModal(false); 
      setProfileForm({ email: '', newPassword: '', confirmPassword: '' }); 
    } catch (error) { 
      toast.error(error.message || 'Erreur lors de la mise à jour'); 
    } finally { 
      setProfileLoading(false); 
    } 
  };

  const handleSponsorLogoUpload = async (e) => { 
    const file = e.target.files[0]; 
    if (!file) return; 
    if (file.size > 2 * 1024 * 1024) { 
      toast.error('Le logo ne doit pas dépasser 2 Mo'); 
      return; 
    } 
    if (!file.type.startsWith('image/')) { 
      toast.error('Veuillez uploader une image'); 
      return; 
    } 
    setSponsorLogoFile(file); 
    setSponsorLogoPreview(URL.createObjectURL(file)); 
  };

  const uploadSponsorLogo = async (file) => { 
    try { 
      const compressedFile = await compressImage(file, 1); 
      const fileExt = compressedFile.name.split('.').pop(); 
      const fileName = `sponsor-${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`; 
      const filePath = `sponsors/${fileName}`; 
      const { error: uploadError } = await supabase.storage.from('evenements').upload(filePath, compressedFile); 
      if (uploadError) throw uploadError; 
      const { data: { publicUrl } } = supabase.storage.from('evenements').getPublicUrl(filePath); 
      return publicUrl; 
    } catch (error) { 
      throw error; 
    } 
  };

  const handleAddSponsor = () => { 
    setEditingSponsor(null); 
    setSponsorForm({ nom: '', logo_url: '', site_web: '', est_actif: true, ordre: sponsors.length }); 
    setSponsorLogoFile(null); 
    setSponsorLogoPreview(null); 
    setShowSponsorModal(true); 
  };
  
  const handleEditSponsor = (sponsor) => { 
    setEditingSponsor(sponsor); 
    setSponsorForm({ nom: sponsor.nom, logo_url: sponsor.logo_url || '', site_web: sponsor.site_web || '', est_actif: sponsor.est_actif, ordre: sponsor.ordre }); 
    setSponsorLogoFile(null); 
    setSponsorLogoPreview(sponsor.logo_url || null); 
    setShowSponsorModal(true); 
  };

  const handleSaveSponsor = async () => { 
    if (!sponsorForm.nom) { 
      toast.error('Le nom du sponsor est requis'); 
      return; 
    } 
    setSavingSponsor(true); 
    try { 
      let logoUrl = sponsorForm.logo_url; 
      if (sponsorLogoFile) { 
        setUploadingLogo(true); 
        logoUrl = await uploadSponsorLogo(sponsorLogoFile); 
        setUploadingLogo(false); 
      } 
      if (editingSponsor) { 
        const { error } = await supabase.from('sponsors').update({ nom: sponsorForm.nom, logo_url: logoUrl, site_web: sponsorForm.site_web || null, est_actif: sponsorForm.est_actif, ordre: sponsorForm.ordre, updated_at: new Date().toISOString() }).eq('id', editingSponsor.id); 
        if (error) throw error; 
        toast.success('Sponsor modifié'); 
      } else { 
        const { error } = await supabase.from('sponsors').insert({ nom: sponsorForm.nom, logo_url: logoUrl, site_web: sponsorForm.site_web || null, est_actif: sponsorForm.est_actif, ordre: sponsorForm.ordre }); 
        if (error) throw error; 
        toast.success('Sponsor ajouté'); 
      } 
      setShowSponsorModal(false); 
      setSponsorLogoFile(null); 
      setSponsorLogoPreview(null); 
      refreshAllData(); 
    } catch (error) { 
      toast.error('Erreur lors de la sauvegarde'); 
    } finally { 
      setSavingSponsor(false); 
      setUploadingLogo(false); 
    } 
  };

  const handleDeleteSponsor = async (sponsorId, sponsorNom) => { 
    if (!window.confirm(`Supprimer le sponsor "${sponsorNom}" ?`)) return; 
    try { 
      const { error } = await supabase.from('sponsors').delete().eq('id', sponsorId); 
      if (error) throw error; 
      toast.success('Sponsor supprimé'); 
      refreshAllData(); 
    } catch (error) { 
      toast.error('Erreur lors de la suppression'); 
    } 
  };

  const handleExportPDF = async () => { 
    if (exporting) { 
      toast.info('Export en cours...'); 
      return; 
    } 
    setExporting(true); 
    const loadingToast = toast.loading('Génération du rapport PDF administrateur...'); 
    try { 
      const adminNom = profile?.nom_complet || profile?.nom_structure || user?.email?.split('@')[0] || 'Administrateur'; 
      await generateAdminReportPDF(evenements, users, stats, abonnements, adminNom); 
      toast.success('Rapport PDF généré avec succès !', { id: loadingToast }); 
    } catch (error) { 
      toast.error(`Erreur: ${error.message || 'Erreur lors de la génération'}`, { id: loadingToast }); 
    } finally { 
      setExporting(false); 
    } 
  };

  const handleSignOut = async () => { 
    if (isLeaving) return; 
    setIsLeaving(true); 
    try { 
      await signOut(); 
    } catch (error) { 
      setIsLeaving(false); 
      window.location.href = '/'; 
    } 
  };

  const getPlanName = (planId) => { 
    if (!planId) return '-'; 
    const plan = plans.find(p => p.id === planId); 
    return plan?.nom || '-'; 
  };

  const filteredUsers = users.filter(userItem => { 
    const matchesSearch = userItem.email?.toLowerCase().includes(searchTerm.toLowerCase()) || userItem.nom_structure?.toLowerCase().includes(searchTerm.toLowerCase()) || userItem.nom_complet?.toLowerCase().includes(searchTerm.toLowerCase()) || userItem.telephone?.includes(searchTerm); 
    const matchesRole = !filterRole || userItem.role === filterRole; 
    const matchesPlan = !filterPlan || userItem.plan_id === filterPlan; 
    const matchesStatus = filterStatus === '' || (filterStatus === 'actif' && userItem.est_actif && !userItem.is_blocked) || (filterStatus === 'inactif' && !userItem.est_actif) || (filterStatus === 'bloque' && userItem.is_blocked); 
    return matchesSearch && matchesRole && matchesPlan && matchesStatus; 
  });

  // =====================================================
  // RENDU
  // =====================================================
  if (!initialized || (loading && !users.length)) { 
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement du dashboard...</p>
        </div>
      </div>
    ); 
  }
  
  if (networkError) { 
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Connexion perdue</h2>
          <p className="text-gray-400 mb-6">Vérifiez votre connexion internet et réessayez.</p>
          <button onClick={() => window.location.reload()} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Réessayer</button>
        </div>
      </div>
    ); 
  }
  
  if (error) { 
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white text-center mb-2">Erreur de chargement</h2>
          <p className="text-gray-400 text-center mb-6">{error}</p>
          <button onClick={() => refreshAllData()} className="w-full bg-festival-yellow text-festival-black py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Réessayer</button>
        </div>
      </div>
    ); 
  }

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4">
        {/* En-tête */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">Dashboard <span className="text-festival-yellow">Administrateur</span></h1>
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-gray-400">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              {profile?.nom_complet && <><span className="text-gray-500">•</span><p className="text-festival-yellow font-medium">👤 {profile.nom_complet}</p></>}
            </div>
            {stats.expiredCount > 0 && <p className="text-festival-red text-sm mt-2">⚠️ {stats.expiredCount} organisateur(s) expiré(s)</p>}
          </div>
          <div className="flex gap-3 flex-wrap">
            {!isCurrentUserMasterAdmin() && <button onClick={() => { setProfileForm({ email: user?.email || '', newPassword: '', confirmPassword: '' }); setShowProfileModal(true); }} className="bg-festival-dark text-festival-yellow px-4 py-2 rounded-lg border border-festival-yellow/30 hover:bg-festival-yellow/10 transition flex items-center gap-2"><Key className="h-4 w-4" />Mon profil</button>}
            <button onClick={handleExportPDF} disabled={exporting} className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2">{exporting ? <Loader className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}Export PDF</button>
            <button onClick={() => setShowAddUser(!showAddUser)} className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2"><UserPlus className="h-5 w-5" />Nouvel utilisateur</button>
            <button onClick={refreshAllData} disabled={refreshing} className="bg-festival-dark text-gray-400 p-3 rounded-lg hover:text-festival-yellow transition disabled:opacity-50" title="Rafraîchir">{refreshing ? <Loader className="h-5 w-5 animate-spin" /> : <RefreshCw className="h-5 w-5" />}</button>
            <button onClick={handleSignOut} disabled={isLeaving} className="bg-festival-red/20 text-festival-red p-3 rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50" title="Déconnexion">{isLeaving ? <Loader className="h-5 w-5 animate-spin" /> : <LogOut className="h-5 w-5" />}</button>
          </div>
        </div>

        {/* Formulaire d'ajout d'utilisateur */}
        {showAddUser && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
            <h2 className="text-xl font-bold text-festival-yellow mb-4">Créer un utilisateur</h2>
            <form onSubmit={handleAddUser} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><label className="block text-gray-300 mb-2">Email *</label><input type="email" value={newUser.email} onChange={(e) => setNewUser({...newUser, email: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                <div><label className="block text-gray-300 mb-2">Rôle *</label><select value={newUser.role} onChange={(e) => { setNewUser({...newUser, role: e.target.value}); if (e.target.value === 'admin') { setNewUser(prev => ({ ...prev, nom_structure: '', telephone: '', num_orange: '', nom_paiement: '', num_moov: '', nom_paiement_moov: '', duree: '30' })); } else { setNewUser(prev => ({ ...prev, nom_complet: '' })); } }} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value="organisateur">Organisateur</option><option value="admin">Administrateur</option></select></div>
                {newUser.role === 'admin' && <div className="md:col-span-2"><label className="block text-gray-300 mb-2">Nom complet *</label><input type="text" value={newUser.nom_complet} onChange={(e) => setNewUser({...newUser, nom_complet: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required placeholder="Nom et prénom de l'administrateur" /></div>}
                {newUser.role === 'organisateur' && (<>
                  <div><label className="block text-gray-300 mb-2">Plan *</label><select value={newUser.plan_id} onChange={(e) => setNewUser({...newUser, plan_id: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required><option value="">Sélectionner un plan</option>{plans.filter(p => p.est_actif).map(plan => (<option key={plan.id} value={plan.id}>{plan.nom} - {plan.prix.toLocaleString()} FCFA / {plan.duree_jours} jours</option>))}</select></div>
                  <div><label className="block text-gray-300 mb-2">Structure *</label><input type="text" value={newUser.nom_structure} onChange={(e) => setNewUser({...newUser, nom_structure: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
                  <div><label className="block text-gray-300 mb-2">Téléphone *</label><input type="tel" value={newUser.telephone} onChange={(e) => setNewUser({...newUser, telephone: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required placeholder="70 12 34 56" /></div>
                  <div className="col-span-2 border-t border-festival-gray pt-4 mt-2"><h3 className="text-lg font-bold text-festival-yellow mb-4">Informations de paiement *</h3></div>
                  <div><label className="block text-gray-300 mb-2">Orange Money *</label><input type="text" value={newUser.num_orange} onChange={(e) => setNewUser({...newUser, num_orange: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required placeholder="70010203" /></div>
                  <div><label className="block text-gray-300 mb-2">Nom associé (Orange) *</label><input type="text" value={newUser.nom_paiement} onChange={(e) => setNewUser({...newUser, nom_paiement: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required placeholder="IBRAHIM" /></div>
                  <div><label className="block text-gray-300 mb-2">Moov Money</label><input type="text" value={newUser.num_moov} onChange={(e) => setNewUser({...newUser, num_moov: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" placeholder="80010203" /></div>
                  <div><label className="block text-gray-300 mb-2">Nom associé (Moov)</label><input type="text" value={newUser.nom_paiement_moov} onChange={(e) => setNewUser({...newUser, nom_paiement_moov: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" placeholder="NOM" /></div>
                </>)}
                <div><label className="block text-gray-300 mb-2">Mot de passe *</label><input type="password" value={newUser.password} onChange={(e) => setNewUser({...newUser, password: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required minLength={6} /></div>
                <div><label className="block text-gray-300 mb-2">Confirmer *</label><input type="password" value={newUser.confirmPassword} onChange={(e) => setNewUser({...newUser, confirmPassword: e.target.value})} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div>
              </div>
              <div className="flex gap-4 pt-4">
                <button type="submit" disabled={creatingUser} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50">{creatingUser ? 'Création...' : 'Créer'}</button>
                <button type="button" onClick={() => setShowAddUser(false)} className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition">Annuler</button>
              </div>
            </form>
          </div>
        )}

        {/* Statistiques */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Users className="h-6 w-6 text-festival-yellow mb-2" /><p className="text-2xl font-bold text-white">{stats.totalUsers}</p><p className="text-xs text-gray-400">Total utilisateurs</p></div>
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Users className="h-6 w-6 text-blue-400 mb-2" /><p className="text-2xl font-bold text-white">{stats.totalOrganisateurs}</p><p className="text-xs text-gray-400">Organisateurs</p></div>
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Calendar className="h-6 w-6 text-purple-400 mb-2" /><p className="text-2xl font-bold text-white">{stats.totalEvenements}</p><p className="text-xs text-gray-400">Événements</p></div>
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Users className="h-6 w-6 text-green-400 mb-2" /><p className="text-2xl font-bold text-white">{stats.totalAgents}</p><p className="text-xs text-gray-400">Agents</p></div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Ticket className="h-6 w-6 text-festival-yellow mb-2" /><p className="text-2xl font-bold text-white">{stats.totalVentesPlans}</p><p className="text-xs text-gray-400">Plans vendus</p></div>
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><TrendingUp className="h-6 w-6 text-green-500 mb-2" /><p className="text-2xl font-bold text-white">{stats.totalRevenusPlans.toLocaleString()} FCFA</p><p className="text-xs text-gray-400">Revenus des plans</p></div>
          <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray"><Clock className="h-6 w-6 text-orange-400 mb-2" /><p className="text-2xl font-bold text-white">{stats.expiredCount}</p><p className="text-xs text-gray-400">Comptes expirés</p></div>
        </div>

        {/* Onglets de navigation */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-festival-gray pb-2">
          <button onClick={() => setActiveTab('dashboard')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'dashboard' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><LayoutDashboard className="h-5 w-5" />Dashboard</button>
          <button onClick={() => setActiveTab('transport')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'transport' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Truck className="h-5 w-5" />Transport {!transportActive && <span className="ml-1 px-2 py-0.5 bg-gray-500/20 text-gray-400 rounded-full text-xs">Inactif</span>}</button>
          <button onClick={() => setActiveTab('plans')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'plans' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Crown className="h-5 w-5" />Plans</button>
          <button onClick={() => setActiveTab('config-paiement')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'config-paiement' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Tag className="h-5 w-5" />Config Paiement</button>
          <button onClick={() => setActiveTab('themes')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'themes' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Palette className="h-5 w-5" />Thèmes</button>
          <button onClick={() => setActiveTab('avis')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'avis' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><MessageCircle className="h-5 w-5" />Avis {stats.pendingAvis > 0 && <span className="ml-1 px-2 py-0.5 bg-festival-red text-white text-xs rounded-full">{stats.pendingAvis}</span>}</button>
          <button onClick={() => setActiveTab('codes')} className={`px-6 py-3 rounded-lg font-medium transition flex items-center gap-2 ${activeTab === 'codes' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Code className="h-5 w-5" />Codes</button>
        </div>

        {/* Contenu des onglets */}
        {activeTab === 'dashboard' && (<>
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            <div className="flex-1 relative"><Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" /><input type="text" placeholder="Rechercher par email, structure, nom ou téléphone..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div>
            <div className="flex gap-4">
              <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)} className="bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value="">Tous les rôles</option><option value="admin">Admin</option><option value="organisateur">Organisateur</option></select>
              <select value={filterPlan} onChange={(e) => setFilterPlan(e.target.value)} className="bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value="">Tous les plans</option>{plans.filter(p => p.est_actif).map(plan => (<option key={plan.id} value={plan.id}>{plan.nom}</option>))}</select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value="">Tous les statuts</option><option value="actif">Actif</option><option value="inactif">Inactif</option><option value="bloque">Bloqué</option></select>
            </div>
          </div>
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
            <h2 className="text-xl font-bold text-white mb-4">Gestion des utilisateurs ({filteredUsers.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="text-left text-gray-400 border-b border-festival-gray"><th className="pb-3 pl-2">Utilisateur</th><th className="pb-3">Structure/Nom</th><th className="pb-3">Rôle</th><th className="pb-3">Plan</th><th className="pb-3">Contact</th><th className="pb-3">Expiration</th><th className="pb-3">Statut</th><th className="pb-3">Actions</th></tr></thead>
                <tbody>
                  {filteredUsers.length === 0 ? (<tr><td colSpan="8" className="py-8 text-center text-gray-500">Aucun utilisateur trouvé</td></tr>) : (filteredUsers.map((userItem) => { 
                    const now = new Date(); 
                    const expirationDate = userItem.date_expiration ? new Date(userItem.date_expiration) : null; 
                    const isExpired = expirationDate && expirationDate < now; 
                    const isExpiringSoon = expirationDate && expirationDate > now && expirationDate < new Date(now.setDate(now.getDate() + 7)); 
                    let statusColor = 'bg-green-500/20 text-green-500'; 
                    let statusText = 'Actif'; 
                    if (userItem.is_blocked) { statusColor = 'bg-festival-red/20 text-festival-red'; statusText = 'Bloqué'; } 
                    else if (!userItem.est_actif) { statusColor = 'bg-gray-500/20 text-gray-500'; statusText = 'Inactif'; } 
                    else if (isExpired) { statusColor = 'bg-festival-red/20 text-festival-red'; statusText = 'Expiré'; } 
                    else if (isExpiringSoon) { statusColor = 'bg-yellow-500/20 text-yellow-500'; statusText = 'Bientôt expiré'; } 
                    const isMaster = isMasterAdmin(userItem.email); 
                    const canDelete = !isMaster && (userItem.role !== 'admin' || isCurrentUserMasterAdmin()); 
                    return (<tr key={userItem.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/20"><td className="py-4 pl-2"><p className="text-white font-medium">{userItem.email}</p><p className="text-xs text-gray-500">ID: {userItem.id.substring(0, 8)}...</p></td><td className="py-4 text-white">{userItem.nom_structure || userItem.nom_complet || '-'}</td><td className="py-4"><span className={`px-3 py-1 rounded-full text-xs font-bold ${userItem.role === 'admin' ? 'bg-festival-yellow/20 text-festival-yellow' : 'bg-blue-500/20 text-blue-400'}`}>{userItem.role}</span></td><td className="py-4">{userItem.role === 'admin' ? (<span className="text-gray-500 text-sm">-</span>) : (<span className="text-festival-yellow text-sm">{getPlanName(userItem.plan_id)}</span>)}</td><td className="py-4">{userItem.telephone && <p className="text-sm text-gray-300 flex items-center gap-1"><Phone className="h-3 w-3" />{userItem.telephone}</p>}</td><td className="py-4">{userItem.role === 'organisateur' && userItem.date_expiration ? (<div><p className={`text-sm ${isExpired ? 'text-festival-red' : isExpiringSoon ? 'text-yellow-500' : 'text-gray-300'}`}>{new Date(userItem.date_expiration).toLocaleDateString('fr-FR')}</p>{isExpiringSoon && !isExpired && <span className="text-xs text-yellow-500">Bientôt</span>}</div>) : <span className="text-gray-500">-</span>}</td><td className="py-4"><span className={`px-3 py-1 rounded-full text-xs font-bold ${statusColor}`}>{statusText}</span></td><td className="py-4"><div className="flex items-center gap-2"><button onClick={() => setShowUserDetails(userItem)} className="p-2 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition" title="Voir détails"><Eye className="h-4 w-4" /></button><button onClick={() => { setSelectedUserForPlan(userItem); setNewPlanId(''); setShowChangePlanModal(true); }} className="p-2 bg-blue-500/20 text-blue-500 rounded-lg hover:bg-blue-500/30 transition" title="Changer de plan"><Crown className="h-4 w-4" /></button><button onClick={() => { setSelectedUserForExtend(userItem); setExtendDays(30); setShowExtendModal(true); }} className="p-2 bg-green-500/20 text-green-500 rounded-lg hover:bg-green-500/30 transition" title="Prolonger"><CalendarIcon className="h-4 w-4" /></button>{userItem.role === 'organisateur' && (isExpired || !userItem.est_actif) && (<button onClick={() => { setReactivatingUser(userItem.id); setShowReactivation(true); }} className="p-2 bg-orange-500/20 text-orange-500 rounded-lg hover:bg-orange-500/30 transition" title="Réactiver"><RotateCcw className="h-4 w-4" /></button>)}{canDelete && (<button onClick={() => deleteUser(userItem.id, userItem.email, userItem.role)} className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition" title="Supprimer"><Trash2 className="h-4 w-4" /></button>)}{isMaster && <span className="text-xs text-festival-yellow px-2 py-1" title="Administrateur principal"><Shield className="h-4 w-4" /></span>}</div></td></tr>); 
                  }))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
            <div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold text-white flex items-center gap-2"><Star className="h-5 w-5 text-festival-yellow" />Gestion des sponsors</h2><button onClick={handleAddSponsor} className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2"><Plus className="h-4 w-4" />Ajouter un sponsor</button></div>
            {sponsors.length === 0 ? <p className="text-gray-500 text-center py-8">Aucun sponsor</p> : (<div className="overflow-x-auto"><table className="w-full"><thead><tr className="text-left text-gray-400 border-b border-festival-gray"><th className="pb-3">Ordre</th><th className="pb-3">Logo</th><th className="pb-3">Nom</th><th className="pb-3">Site web</th><th className="pb-3">Statut</th><th className="pb-3">Actions</th></tr></thead><tbody>{sponsors.map((sponsor) => (<tr key={sponsor.id} className="border-b border-festival-gray/50 hover:bg-festival-gray/10"><td className="py-3 text-gray-400">{sponsor.ordre}</td><td className="py-3">{sponsor.logo_url ? <img src={sponsor.logo_url} alt={sponsor.nom} className="w-8 h-8 rounded-full object-cover" /> : <div className="w-8 h-8 rounded-full bg-festival-yellow/20 flex items-center justify-center"><ImageIcon className="h-4 w-4 text-festival-yellow" /></div>}</td><td className="py-3 text-white">{sponsor.nom}</td><td className="py-3">{sponsor.site_web ? <a href={sponsor.site_web} target="_blank" rel="noopener noreferrer" className="text-festival-yellow hover:underline text-sm">Voir</a> : <span className="text-gray-500 text-sm">-</span>}</td><td className="py-3"><span className={`px-2 py-1 rounded-full text-xs font-bold ${sponsor.est_actif ? 'bg-green-500/20 text-green-500' : 'bg-gray-500/20 text-gray-500'}`}>{sponsor.est_actif ? 'Actif' : 'Inactif'}</span></td><td className="py-3"><div className="flex items-center gap-2"><button onClick={() => handleEditSponsor(sponsor)} className="p-1 text-blue-500 hover:text-blue-400 transition" title="Modifier"><Edit className="h-4 w-4" /></button><button onClick={() => handleDeleteSponsor(sponsor.id, sponsor.nom)} className="p-1 text-festival-red hover:text-red-400 transition" title="Supprimer"><Trash2 className="h-4 w-4" /></button></div></td></tr>))}</tbody></table></div>)}
          </div>
          {showSponsorModal && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 w-full max-w-md border border-festival-gray"><h3 className="text-xl font-bold text-white mb-4">{editingSponsor ? 'Modifier le sponsor' : 'Ajouter un sponsor'}</h3><div className="space-y-4"><div><label className="block text-gray-300 mb-2">Nom *</label><input type="text" value={sponsorForm.nom} onChange={(e) => setSponsorForm({...sponsorForm, nom: e.target.value})} className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" required /></div><div><label className="block text-gray-300 mb-2">Logo (image)</label><div className="border-2 border-dashed border-festival-gray rounded-lg p-4 text-center hover:border-festival-yellow transition relative">{sponsorLogoPreview ? (<div className="relative"><img src={sponsorLogoPreview} alt="Logo aperçu" className="max-h-24 mx-auto rounded-lg" /><button type="button" onClick={() => { setSponsorLogoFile(null); setSponsorLogoPreview(null); setSponsorForm({...sponsorForm, logo_url: ''}); }} className="absolute top-1 right-1 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"><X className="h-3 w-3" /></button></div>) : (<><Upload className="h-8 w-8 text-gray-500 mx-auto mb-2" /><p className="text-xs text-gray-400">Cliquez pour uploader le logo</p><p className="text-xs text-gray-500 mt-1">PNG, JPG (max 2 Mo)</p><input type="file" accept="image/*" onChange={handleSponsorLogoUpload} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" /></>)}</div></div><div><label className="block text-gray-300 mb-2">Site web</label><input type="url" value={sponsorForm.site_web} onChange={(e) => setSponsorForm({...sponsorForm, site_web: e.target.value})} placeholder="https://exemple.com" className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div><div><label className="block text-gray-300 mb-2">Ordre d'affichage</label><input type="number" value={sponsorForm.ordre} onChange={(e) => setSponsorForm({...sponsorForm, ordre: parseInt(e.target.value) || 0})} className="w-full bg-festival-black text-white px-4 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div><div className="flex items-center gap-3"><input type="checkbox" id="est_actif" checked={sponsorForm.est_actif} onChange={(e) => setSponsorForm({...sponsorForm, est_actif: e.target.checked})} className="w-4 h-4" /><label htmlFor="est_actif" className="text-gray-300">Actif</label></div></div><div className="flex gap-3 mt-6"><button onClick={handleSaveSponsor} disabled={savingSponsor || uploadingLogo} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50">{savingSponsor || uploadingLogo ? 'Enregistrement...' : 'Enregistrer'}</button><button onClick={() => { setShowSponsorModal(false); setSponsorLogoFile(null); setSponsorLogoPreview(null); }} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">Annuler</button></div></div></div>)}
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8"><h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Calendar className="h-5 w-5 text-festival-yellow" />Derniers événements</h2>{evenements.length === 0 ? <p className="text-gray-500 text-center py-4">Aucun événement</p> : <div className="space-y-3 max-h-80 overflow-y-auto">{evenements.slice(0, 5).map((event) => { const isPassed = new Date(event.date_event) < new Date(); return (<div key={event.id} className="p-3 bg-festival-black rounded-lg border border-festival-gray"><div className="flex justify-between items-start"><div><p className={`font-bold ${isPassed ? 'text-gray-400' : 'text-white'}`}>{event.nom}{isPassed && <span className="ml-2 text-xs text-festival-red">(Passé)</span>}</p><p className="text-xs text-gray-400">{event.profiles?.nom_structure} • {new Date(event.date_event).toLocaleDateString()}</p></div><button onClick={() => handleDeleteEvent(event.id, event.nom)} disabled={deletingEvent === event.id} className="text-festival-red hover:text-red-400 transition disabled:opacity-50 p-1" title="Supprimer">{deletingEvent === event.id ? <Loader className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}</button></div></div>); })}</div>}</div>
          {expirationStatus.length > 0 && (<div className="bg-festival-dark rounded-xl p-6 border border-festival-gray"><h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Clock className="h-5 w-5 text-festival-yellow" />Statut des expirations</h2><div className="space-y-2 max-h-60 overflow-y-auto">{expirationStatus.map((item) => (<div key={item.user_id} className="flex items-center justify-between p-3 bg-festival-black rounded-lg border border-festival-gray"><div><p className="text-white font-medium">{item.user_structure || 'Sans nom'}</p><p className="text-xs text-gray-400">{item.user_email}</p></div><div className="flex items-center gap-3"><span className={`px-3 py-1 rounded-full text-xs font-bold ${item.user_status === 'actif' ? 'bg-green-500/20 text-green-500' : item.user_status === 'bientôt expiré' ? 'bg-yellow-500/20 text-yellow-500' : item.user_status === 'expiré' ? 'bg-festival-red/20 text-festival-red' : 'bg-gray-500/20 text-gray-500'}`}>{item.user_status}</span>{item.user_date_expiration && <span className="text-sm text-gray-400">{new Date(item.user_date_expiration).toLocaleDateString('fr-FR')}</span>}</div></div>))}</div></div>)}
        </>)}

        {activeTab === 'transport' && (<div className="space-y-6">
          <div className="flex flex-wrap gap-2 mb-6 border-b border-festival-gray pb-2">
            <button onClick={() => setTransportSubTab('societes')} className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${transportSubTab === 'societes' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Building2 className="h-4 w-4" />Sociétés</button>
            <button onClick={() => setTransportSubTab('trajets')} className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${transportSubTab === 'trajets' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><MapPin className="h-4 w-4" />Trajets</button>
            <button onClick={() => setTransportSubTab('avantages')} className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${transportSubTab === 'avantages' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Award className="h-4 w-4" />Avantages & Prix</button>
            <button onClick={() => setTransportSubTab('config')} className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${transportSubTab === 'config' ? 'bg-festival-yellow text-festival-black' : 'text-gray-400 hover:text-white hover:bg-festival-gray/20'}`}><Settings className="h-4 w-4" />Configuration</button>
          </div>
          {transportSubTab === 'societes' && <TransportSocietesTab />}
          {transportSubTab === 'trajets' && <TransportTrajetsTab />}
          {transportSubTab === 'avantages' && <TransportAvantagesConfigInline />}
          {transportSubTab === 'config' && <TransportConfigTab />}
        </div>)}

        {activeTab === 'plans' && <PlansManager />}
        {activeTab === 'config-paiement' && <ConfigPaiement />}
        {activeTab === 'themes' && <ThemeManager />}
        {activeTab === 'avis' && <AdminAvisTab />}
        {activeTab === 'codes' && <AdminCodesTab />}

        {/* Modals */}
        {showProfileModal && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray"><div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-white">Modifier mon profil</h3><button onClick={() => setShowProfileModal(false)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button></div><form onSubmit={handleProfileUpdate} className="space-y-4"><div><label className="block text-gray-300 mb-2">Email</label><input type="email" value={profileForm.email} onChange={(e) => setProfileForm({...profileForm, email: e.target.value})} placeholder={user?.email} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div><div><label className="block text-gray-300 mb-2">Nouveau mot de passe</label><input type="password" value={profileForm.newPassword} onChange={(e) => setProfileForm({...profileForm, newPassword: e.target.value})} placeholder="••••••" className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" minLength={6} /></div><div><label className="block text-gray-300 mb-2">Confirmer le mot de passe</label><input type="password" value={profileForm.confirmPassword} onChange={(e) => setProfileForm({...profileForm, confirmPassword: e.target.value})} placeholder="••••••" className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" /></div><div className="flex gap-3 pt-4"><button type="submit" disabled={profileLoading} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2">{profileLoading ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}Enregistrer</button><button type="button" onClick={() => setShowProfileModal(false)} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">Annuler</button></div></form></div></div>)}
        {showReactivation && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray"><h3 className="text-xl font-bold text-white mb-4">Réactiver l'organisateur</h3><p className="text-gray-400 mb-4">Spécifiez la nouvelle durée en jours</p><input type="number" value={reactivationDuree} onChange={(e) => setReactivationDuree(e.target.value)} min="1" max="365" className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none mb-4" /><div className="flex gap-3"><button onClick={handleReactivation} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition">Réactiver</button><button onClick={() => { setShowReactivation(false); setReactivatingUser(null); setReactivationDuree('30'); }} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">Annuler</button></div></div></div>)}
        {showChangePlanModal && selectedUserForPlan && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray"><div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-white">Changer de plan</h3><button onClick={() => setShowChangePlanModal(false)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button></div><div className="mb-4"><p className="text-gray-400">Organisateur : <span className="text-white">{selectedUserForPlan.email}</span></p><p className="text-gray-400">Plan actuel : <span className="text-festival-yellow">{getPlanName(selectedUserForPlan.plan_id)}</span></p></div><div className="mb-4"><label className="block text-gray-300 mb-2">Nouveau plan</label><select value={newPlanId} onChange={(e) => setNewPlanId(e.target.value)} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value="">Sélectionner un plan</option>{plans.filter(p => p.est_actif).map(plan => (<option key={plan.id} value={plan.id}>{plan.nom} - {plan.prix.toLocaleString()} FCFA / {plan.duree_jours} jours</option>))}</select></div>{selectedUserForPlan.plan_id && getPlanName(selectedUserForPlan.plan_id) === 'Premium' && newPlanId && plans.find(p => p.id === newPlanId)?.nom === 'Basique' && (<div className="mb-4 p-3 bg-festival-red/10 border border-festival-red/30 rounded-lg"><p className="text-xs text-festival-red">⚠️ Attention : Passage de Premium à Basique. L'organisateur perdra les fonctionnalités Premium.</p></div>)}<div className="flex gap-3"><button onClick={handleChangePlan} disabled={changingPlan || !newPlanId} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50">{changingPlan ? <Loader className="h-4 w-4 animate-spin" /> : 'Confirmer'}</button><button onClick={() => setShowChangePlanModal(false)} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">Annuler</button></div></div></div>)}
        {showExtendModal && selectedUserForExtend && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray"><div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-white">Prolonger l'abonnement</h3><button onClick={() => setShowExtendModal(false)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button></div><div className="mb-4"><p className="text-gray-400">Organisateur : <span className="text-white">{selectedUserForExtend.email}</span></p><p className="text-gray-400">Plan : <span className="text-festival-yellow">{getPlanName(selectedUserForExtend.plan_id)}</span></p><p className="text-gray-400">Expiration : <span className="text-white">{selectedUserForExtend.date_expiration ? new Date(selectedUserForExtend.date_expiration).toLocaleDateString('fr-FR') : 'Non définie'}</span></p></div><div className="mb-4"><label className="block text-gray-300 mb-2">Prolonger de (jours)</label><select value={extendDays} onChange={(e) => setExtendDays(parseInt(e.target.value))} className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"><option value={30}>30 jours (1 mois)</option><option value={60}>60 jours (2 mois)</option><option value={90}>90 jours (3 mois)</option><option value={180}>180 jours (6 mois)</option><option value={365}>365 jours (1 an)</option></select></div><div className="flex gap-3"><button onClick={handleExtendAbonnement} disabled={extending} className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50">{extending ? <Loader className="h-4 w-4 animate-spin" /> : 'Prolonger'}</button><button onClick={() => setShowExtendModal(false)} className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition">Annuler</button></div></div></div>)}
        {showUserDetails && (<div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"><div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray"><div className="flex justify-between items-center mb-4"><h3 className="text-xl font-bold text-white">Détails utilisateur</h3><button onClick={() => setShowUserDetails(null)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button></div><div className="space-y-3"><p><span className="text-gray-400">Email:</span> <span className="text-white">{showUserDetails.email}</span></p><p><span className="text-gray-400">Structure/Nom:</span> <span className="text-white">{showUserDetails.nom_structure || showUserDetails.nom_complet || '-'}</span></p><p><span className="text-gray-400">Rôle:</span> <span className="text-white">{showUserDetails.role}</span></p><p><span className="text-gray-400">Plan:</span> <span className="text-festival-yellow">{getPlanName(showUserDetails.plan_id)}</span></p>{showUserDetails.role === 'organisateur' && (<><p><span className="text-gray-400">Téléphone:</span> <span className="text-white">{showUserDetails.telephone || '-'}</span></p><p><span className="text-gray-400">Orange Money:</span> <span className="text-white">{showUserDetails.num_orange || '-'}</span></p><p><span className="text-gray-400">Nom paiement:</span> <span className="text-white">{showUserDetails.nom_paiement || '-'}</span></p><p><span className="text-gray-400">Date expiration:</span> <span className="text-white">{showUserDetails.date_expiration ? new Date(showUserDetails.date_expiration).toLocaleDateString('fr-FR') : '-'}</span></p></>)}<p><span className="text-gray-400">Créé le:</span> <span className="text-white">{new Date(showUserDetails.created_at).toLocaleDateString('fr-FR')}</span></p></div><div className="flex gap-3 mt-4"><button onClick={() => { setShowUserDetails(null); setSelectedUserForPlan(showUserDetails); setShowChangePlanModal(true); }} className="flex-1 bg-festival-yellow/20 text-festival-yellow py-2 rounded-lg hover:bg-festival-yellow/30 transition">Changer de plan</button><button onClick={() => { setShowUserDetails(null); setSelectedUserForExtend(showUserDetails); setShowExtendModal(true); }} className="flex-1 bg-blue-500/20 text-blue-500 py-2 rounded-lg hover:bg-blue-500/30 transition">Prolonger</button></div></div></div>)}
      </div>
    </div>
  );
}