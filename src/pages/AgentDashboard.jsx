import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  QrCode, History, LogOut, User, Calendar, Clock,
  CheckCircle, XCircle, ArrowLeft, Loader, Shield, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function AgentDashboard() {
  const { profile, signOut, user, initialized } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [agentInfo, setAgentInfo] = useState(null);
  const [recentScans, setRecentScans] = useState([]);
  const [stats, setStats] = useState({
    totalScans: 0,
    scansToday: 0,
    successRate: 100
  });
  const [dataLoaded, setDataLoaded] = useState(false);

  useEffect(() => {
    console.log('AgentDashboard monté, profile:', profile);
    
    if (profile && profile.role !== 'agent') {
      console.log('Rôle incorrect, redirection');
      navigate('/');
      return;
    }
    
    if (user && !profile && !loading) {
      navigate('/login');
      return;
    }
    
    if (profile?.id && !dataLoaded) {
      fetchAgentData();
    } else if (!profile && !loading && initialized) {
      setLoading(false);
      navigate('/login');
    } else if (profile && !loading) {
      setLoading(false);
    }
  }, [profile, user, loading, initialized, dataLoaded]);

  const fetchAgentData = async () => {
    try {
      setLoading(true);
      
      console.log('Chargement agent:', profile.id);
      console.log('Organisateur ID associé:', profile.organisateur_id);
      
      // Récupérer les informations de l'agent
      const { data: agentResult, error: agentError } = await supabase
        .from('agents')
        .select('*')
        .eq('id', profile.id)
        .single();
      
      if (agentError) {
        console.error('Erreur agent:', agentError);
        if (agentError.code === 'PGRST116') {
          toast.error('Profil agent non trouvé');
          navigate('/login');
          return;
        }
        throw agentError;
      }
      
      setAgentInfo(agentResult);
      
      // Récupérer l'organisateur_id depuis le profil agent
      const organisateurId = agentResult.organisateur_id || profile.organisateur_id;
      
      if (!organisateurId) {
        console.warn('Aucun organisateur associé à cet agent');
        setRecentScans([]);
        setStats({
          totalScans: agentResult.total_scans || 0,
          scansToday: 0,
          successRate: 100
        });
        setDataLoaded(true);
        setLoading(false);
        return;
      }
      
      console.log('Recherche des scans pour organisateur:', organisateurId);
      
      // Récupérer les ventes de l'organisateur (scannées)
      const { data: scansResult, error: scansError } = await supabase
        .from('ventes')
        .select(`
          id,
          nom_acheteur,
          is_scanned,
          scanned_at,
          created_at,
          evenement_id,
          evenements:evenement_id (nom)
        `)
        .eq('organisateur_id', organisateurId)
        .eq('is_scanned', true)
        .order('scanned_at', { ascending: false })
        .limit(10);
      
      if (scansError) {
        console.error('Erreur chargement scans:', scansError);
      } else {
        console.log('Scans trouvés:', scansResult?.length || 0);
        setRecentScans(scansResult || []);
        
        // Calculer les stats
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const scansToday = scansResult?.filter(scan => 
          scan.scanned_at && new Date(scan.scanned_at) >= today
        ).length || 0;
        
        setStats({
          totalScans: agentResult.total_scans || 0,
          scansToday: scansToday,
          successRate: 100
        });
      }
      
      setDataLoaded(true);
      
    } catch (error) {
      console.error('Erreur chargement agent:', error);
      toast.error(error.message || 'Erreur lors du chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      window.location.href = '/';
    }
  };

  if (!initialized || loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-12 w-12 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Accès non autorisé</h2>
          <p className="text-gray-400 mb-6">Vous devez être connecté en tant qu'agent.</p>
          <button 
            onClick={() => navigate('/login')} 
            className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  if (profile?.role !== 'agent') {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Accès réservé aux agents</h2>
          <p className="text-gray-400 mb-6">Vous n'avez pas les droits pour accéder à cette page.</p>
          <button 
            onClick={() => navigate('/')} 
            className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Retour à l'accueil
          </button>
        </div>
      </div>
    );
  }

  const organisateurNom = agentInfo?.organisateur_nom || profile?.organisateur_nom || 'Organisateur';

  return (
    <div className="min-h-screen bg-festival-black py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-gray mb-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 bg-festival-yellow/20 rounded-full flex items-center justify-center">
              <span className="text-2xl text-festival-yellow font-bold">
                {agentInfo?.nom_complet?.charAt(0) || profile?.nom_complet?.charAt(0) || 'A'}
              </span>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">
                Bonjour, {agentInfo?.nom_complet || profile?.nom_complet || 'Agent'}
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <Shield className="h-4 w-4 text-festival-yellow" />
                <p className="text-gray-400">Agent de scan - {organisateurNom}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="bg-festival-black p-4 rounded-lg border border-festival-gray text-center">
              <p className="text-2xl font-bold text-festival-yellow">{stats.totalScans}</p>
              <p className="text-xs text-gray-400">Total scans</p>
            </div>
            <div className="bg-festival-black p-4 rounded-lg border border-festival-gray text-center">
              <p className="text-2xl font-bold text-green-500">{stats.scansToday}</p>
              <p className="text-xs text-gray-400">Aujourd'hui</p>
            </div>
            <div className="bg-festival-black p-4 rounded-lg border border-festival-gray text-center">
              <p className="text-2xl font-bold text-blue-500">{stats.successRate}%</p>
              <p className="text-xs text-gray-400">Réussite</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <button
            onClick={() => navigate('/scanner')}
            className="bg-gradient-to-r from-festival-yellow to-yellow-600 text-festival-black p-8 rounded-xl hover:opacity-90 transition text-center group"
          >
            <QrCode className="h-16 w-16 mx-auto mb-4 group-hover:scale-110 transition-transform" />
            <h2 className="text-2xl font-bold mb-2">Scanner un ticket</h2>
            <p className="text-sm opacity-75">Utilisez la caméra ou uploader une image</p>
          </button>

          <div className="bg-festival-dark p-8 rounded-xl border border-festival-gray">
            <History className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2 text-center">Mon activité</h2>
            <p className="text-gray-400 text-center mb-4">
              {recentScans.length} scan(s) récent(s)
            </p>
            
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {recentScans.length === 0 ? (
                <p className="text-center text-gray-500 text-sm py-4">
                  Aucun scan pour le moment
                </p>
              ) : (
                recentScans.map(scan => (
                  <div key={scan.id} className="flex items-center justify-between p-2 bg-festival-black rounded-lg">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-green-500" />
                      <span className="text-sm text-white">{scan.nom_acheteur}</span>
                    </div>
                    <span className="text-xs text-gray-400">
                      {scan.scanned_at ? new Date(scan.scanned_at).toLocaleTimeString('fr-FR') : '-'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
          <h3 className="text-lg font-bold text-white mb-4">Informations du compte</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center py-2 border-b border-festival-gray">
              <span className="text-gray-400">Email</span>
              <span className="text-white">{agentInfo?.email || profile?.email}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-festival-gray">
              <span className="text-gray-400">Membre depuis</span>
              <span className="text-white">
                {agentInfo?.created_at ? new Date(agentInfo.created_at).toLocaleDateString('fr-FR') : '-'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-festival-gray">
              <span className="text-gray-400">Dernier scan</span>
              <span className="text-white">
                {agentInfo?.last_scan_at 
                  ? new Date(agentInfo.last_scan_at).toLocaleDateString('fr-FR')
                  : 'Jamais'}
              </span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-400">Statut</span>
              <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                agentInfo?.est_actif !== false 
                  ? 'bg-green-500/20 text-green-500'
                  : 'bg-festival-red/20 text-festival-red'
              }`}>
                {agentInfo?.est_actif !== false ? 'Actif' : 'Inactif'}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          className="w-full bg-festival-red/20 text-festival-red py-4 rounded-lg font-bold hover:bg-festival-red/30 transition flex items-center justify-center gap-2 text-lg"
        >
          <LogOut className="h-5 w-5" />
          Se déconnecter
        </button>
      </div>
    </div>
  );
}