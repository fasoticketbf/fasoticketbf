import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, verifierLimite, getNombreAgentsActifs } from '../lib/supabase';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { useAuth } from '../context/AuthContext';
import { 
  UserPlus, Users, QrCode, Trash2, RefreshCw, 
  Mail, Calendar, Loader, AlertCircle,
  ArrowLeft, Search, Key, Clock, Shield, X, Lock, Crown
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function GestionAgents() {
  const { profile, plan, upgradeToPremium } = useAuth();
  const navigate = useNavigate();
  
  // États
  const [loading, setLoading] = useState(true);
  const [agents, setAgents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [limiteAtteinte, setLimiteAtteinte] = useState(false);
  const [agentsActuels, setAgentsActuels] = useState(0);
  const [maxAgents, setMaxAgents] = useState(5);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [newAgent, setNewAgent] = useState({
    nom_complet: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  // Effet initial
  useEffect(() => {
    if (profile?.role !== 'organisateur' && profile?.role !== 'admin') {
      toast.error('Accès non autorisé');
      navigate('/');
      return;
    }
    
    fetchAgents();
    verifierLimiteAgents();
  }, [profile?.id, plan]);

  // =====================================================
  // VÉRIFICATION DES LIMITES
  // =====================================================
  const verifierLimiteAgents = async () => {
    if (profile?.id) {
      const actuel = await getNombreAgentsActifs(profile.id);
      setAgentsActuels(actuel);
      const max = plan?.agents_max === 999999 ? 999999 : (plan?.agents_max || 2);
      setMaxAgents(max);
      setLimiteAtteinte(actuel >= max);
    }
  };

  // =====================================================
  // CHARGEMENT DES AGENTS
  // =====================================================
  const fetchAgents = async () => {
    try {
      setLoading(true);
      
      let query = supabase
        .from('agents')
        .select('*')
        .order('created_at', { ascending: false });

      if (profile?.role === 'organisateur') {
        query = query.eq('organisateur_id', profile.id);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      console.log('Agents chargés:', data?.length || 0);
      setAgents(data || []);
      await verifierLimiteAgents();
    } catch (error) {
      console.error('Erreur chargement agents:', error);
      toast.error('Erreur lors du chargement des agents');
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // AJOUT D'UN AGENT
  // =====================================================
  const handleAddAgent = async (e) => {
    e.preventDefault();

    if (limiteAtteinte && maxAgents !== 999999) {
      toast.error(`Vous avez atteint la limite de ${maxAgents} agents.`);
      setShowUpgradeModal(true);
      return;
    }

    if (!newAgent.nom_complet || !newAgent.email || !newAgent.password) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }

    if (newAgent.password !== newAgent.confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }

    if (newAgent.password.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newAgent.email)) {
      toast.error('Email invalide');
      return;
    }

    setCreatingAgent(true);

    try {
      console.log('Création agent avec email:', newAgent.email);

      // Vérifier si l'email existe déjà dans la table agents
      const { data: existingAgent } = await supabase
        .from('agents')
        .select('email')
        .eq('email', newAgent.email.trim())
        .maybeSingle();

      if (existingAgent) {
        toast.error('Cet email est déjà utilisé par un agent');
        setCreatingAgent(false);
        return;
      }

      // Vérifier si l'email existe dans profiles
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('email')
        .eq('email', newAgent.email.trim())
        .maybeSingle();

      if (existingProfile) {
        toast.error('Cet email est déjà utilisé par un organisateur ou un admin');
        setCreatingAgent(false);
        return;
      }

      // Créer l'utilisateur avec role = 'agent'
      const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: newAgent.email.trim(),
        password: newAgent.password.trim(),
        email_confirm: true,
        user_metadata: {
          role: 'agent',
          nom_complet: newAgent.nom_complet
        }
      });

      if (authError) {
        console.error('Erreur Auth:', authError);
        
        if (authError.message?.includes('already exists')) {
          toast.error('Cet email est déjà utilisé');
        } else {
          throw authError;
        }
        setCreatingAgent(false);
        return;
      }

      if (authData?.user) {
        console.log('Utilisateur Auth créé:', authData.user.id);

        // Insérer UNIQUEMENT dans la table agents
        const { error: agentError } = await supabase
          .from('agents')
          .insert({
            id: authData.user.id,
            organisateur_id: profile.id,
            nom_complet: newAgent.nom_complet.trim(),
            email: newAgent.email.trim(),
            est_actif: true,
            total_scans: 0,
            created_at: new Date().toISOString()
          });

        if (agentError) {
          console.error('Erreur insertion agent:', agentError);
          
          // Nettoyer en cas d'erreur
          try {
            await supabaseAdmin.auth.admin.deleteUser(authData.user.id);
          } catch (cleanupError) {
            console.error('Erreur nettoyage:', cleanupError);
          }
          
          throw agentError;
        }

        toast.success('Agent ajouté avec succès !');
        setShowAddAgent(false);
        setNewAgent({
          nom_complet: '',
          email: '',
          password: '',
          confirmPassword: ''
        });
        fetchAgents();
      }
    } catch (error) {
      console.error('Erreur création agent:', error);
      toast.error(error.message || 'Erreur lors de la création');
    } finally {
      setCreatingAgent(false);
    }
  };

  // =====================================================
  // ACTIVER/DÉSACTIVER UN AGENT
  // =====================================================
  const toggleAgentStatus = async (agentId, currentStatus) => {
    try {
      const { error } = await supabase
        .from('agents')
        .update({ est_actif: !currentStatus })
        .eq('id', agentId);

      if (error) throw error;

      toast.success(`Agent ${!currentStatus ? 'activé' : 'désactivé'}`);
      fetchAgents();
    } catch (error) {
      console.error('Erreur changement statut:', error);
      toast.error('Erreur lors de la modification');
    }
  };

  // =====================================================
  // RÉINITIALISER LE MOT DE PASSE
  // =====================================================
  const resetAgentPassword = async (agentId) => {
    if (!newPassword || newPassword.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    try {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(agentId, {
        password: newPassword
      });

      if (error) throw error;

      toast.success('Mot de passe réinitialisé');
      setShowPasswordReset(false);
      setResettingPassword(null);
      setNewPassword('');
    } catch (error) {
      console.error('Erreur reset password:', error);
      toast.error('Erreur lors de la réinitialisation');
    }
  };

  // =====================================================
  // SUPPRIMER UN AGENT (version robuste)
  // =====================================================
  const deleteAgent = async (agentId, agentEmail) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer l'agent "${agentEmail}" ?`)) {
      return;
    }

    setDeletingId(agentId);

    try {
      console.log('Suppression agent:', agentId);
      
      // 1. Essayer d'abord la fonction RPC
      const { data: rpcData, error: rpcError } = await supabase.rpc('delete_agent_complet', {
        p_agent_id: agentId
      });

      if (rpcError) {
        console.warn('RPC non disponible, suppression manuelle:', rpcError.message);
        
        // 2. Fallback : suppression manuelle
        const { error: agentError } = await supabase
          .from('agents')
          .delete()
          .eq('id', agentId)
          .eq('organisateur_id', profile.id);

        if (agentError) {
          throw agentError;
        }

        // 3. Essayer de supprimer de auth.users (peut échouer, on ignore)
        try {
          await supabaseAdmin.auth.admin.deleteUser(agentId);
        } catch (authErr) {
          console.warn('Suppression auth.user ignorée (utilisateur peut avoir des dépendances):', authErr.message);
        }
        
        toast.success('Agent supprimé avec succès');
      } else if (rpcData?.success) {
        toast.success(rpcData.message || 'Agent supprimé avec succès');
      } else {
        throw new Error(rpcData?.error || 'Erreur inconnue');
      }

      // Rafraîchir la liste
      fetchAgents();
    } catch (error) {
      console.error('Erreur suppression:', error);
      toast.error('Erreur lors de la suppression: ' + error.message);
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================================
  // UPGRADE VERS UN PLAN SUPÉRIEUR
  // =====================================================
  const handleUpgradeClick = () => {
    setShowUpgradeModal(false);
    upgradeToPremium();
  };

  // =====================================================
  // FILTRAGE DES AGENTS
  // =====================================================
  const filteredAgents = agents.filter(agent =>
    agent.nom_complet?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    agent.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // =====================================================
  // RENDU - ÉTAT DE CHARGEMENT
  // =====================================================
  if (loading) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin" />
      </div>
    );
  }

  // =====================================================
  // RENDU PRINCIPAL
  // =====================================================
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
                  Limite d'agents atteinte
                </h3>
                <button onClick={() => setShowUpgradeModal(false)} className="text-gray-400 hover:text-white">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="text-center mb-6">
                <Lock className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
                <p className="text-gray-300 mb-4">
                  Vous avez atteint la limite de {maxAgents === 999999 ? 'illimitée' : maxAgents} agents avec votre plan {plan?.nom || 'actuel'}.
                </p>
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-4">
                  <p className="text-festival-yellow font-bold">✨ Détails de votre plan</p>
                  <p className="text-sm text-gray-300 mt-1">Plan : {plan?.nom || 'Basique'}</p>
                  <p className="text-sm text-gray-300">Agents maximum : {maxAgents === 999999 ? 'Illimité' : maxAgents}</p>
                  <p className="text-sm text-gray-300">Agents utilisés : {agentsActuels}</p>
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

        {/* Modal de réinitialisation de mot de passe */}
        {showPasswordReset && (
          <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
              <h3 className="text-xl font-bold text-white mb-4">Réinitialiser le mot de passe</h3>
              <p className="text-gray-400 mb-4">
                Entrez le nouveau mot de passe pour cet agent
              </p>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nouveau mot de passe (min 6 caractères)"
                className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none mb-4"
                minLength={6}
              />
              <div className="flex gap-3">
                <button
                  onClick={() => resetAgentPassword(resettingPassword)}
                  className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
                >
                  Confirmer
                </button>
                <button
                  onClick={() => {
                    setShowPasswordReset(false);
                    setResettingPassword(null);
                    setNewPassword('');
                  }}
                  className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        )}

        {/* En-tête */}
        <button
          onClick={() => navigate(profile?.role === 'admin' ? '/admin/dashboard' : '/organisateur/dashboard')}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-4"
        >
          <ArrowLeft className="h-5 w-5" />
          Retour
        </button>

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Gestion des <span className="text-festival-yellow">agents</span>
            </h1>
            <p className="text-gray-400">
              {profile?.role === 'organisateur' 
                ? `Maximum ${maxAgents === 999999 ? 'illimité' : maxAgents} agents - Ils peuvent uniquement scanner les tickets`
                : `Gestion de tous les agents`}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Utilisés: {agentsActuels}/{maxAgents === 999999 ? '∞' : maxAgents} agents
            </p>
          </div>
          <button
            onClick={() => {
              if (limiteAtteinte && maxAgents !== 999999) {
                setShowUpgradeModal(true);
              } else {
                setShowAddAgent(!showAddAgent);
              }
            }}
            disabled={profile?.role === 'organisateur' && agents.length >= maxAgents && maxAgents !== 999999}
            className={`flex items-center gap-2 px-6 py-3 rounded-lg font-bold transition ${
              profile?.role === 'organisateur' && agents.length >= maxAgents && maxAgents !== 999999
                ? 'bg-gray-600 text-gray-400 cursor-not-allowed'
                : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
            }`}
          >
            <UserPlus className="h-5 w-5" />
            Ajouter un agent {profile?.role === 'organisateur' && `(${agents.length}/${maxAgents === 999999 ? '∞' : maxAgents})`}
          </button>
        </div>

        {/* Formulaire d'ajout d'agent */}
        {showAddAgent && (
          <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray mb-8">
            <h2 className="text-xl font-bold text-festival-yellow mb-4">
              Nouvel agent
            </h2>
            
            <form onSubmit={handleAddAgent} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-gray-300 mb-2">
                    Nom complet <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={newAgent.nom_complet}
                    onChange={(e) => setNewAgent({...newAgent, nom_complet: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="Jean Dupont"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">
                    Email <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="email"
                    value={newAgent.email}
                    onChange={(e) => setNewAgent({...newAgent, email: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="agent@email.com"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">
                    Mot de passe <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="password"
                    value={newAgent.password}
                    onChange={(e) => setNewAgent({...newAgent, password: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="••••••"
                    required
                    minLength={6}
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">
                    Confirmer <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="password"
                    value={newAgent.confirmPassword}
                    onChange={(e) => setNewAgent({...newAgent, confirmPassword: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="••••••"
                    required
                  />
                </div>
              </div>

              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3">
                <p className="text-sm text-gray-300 flex items-center gap-2">
                  <Shield className="h-4 w-4 text-festival-yellow" />
                  L'agent pourra se connecter avec son email et mot de passe pour scanner les tickets.
                </p>
              </div>

              <div className="flex gap-4 pt-4">
                <button
                  type="submit"
                  disabled={creatingAgent}
                  className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-2"
                >
                  {creatingAgent ? (
                    <>
                      <Loader className="h-4 w-4 animate-spin" />
                      Création...
                    </>
                  ) : (
                    'Ajouter'
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddAgent(false)}
                  className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition"
                >
                  Annuler
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Barre de recherche */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
            <input
              type="text"
              placeholder="Rechercher un agent par nom ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-festival-dark text-white pl-12 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            />
          </div>
        </div>

        {/* Liste des agents */}
        {filteredAgents.length === 0 ? (
          <div className="bg-festival-dark rounded-xl p-12 border border-festival-gray text-center">
            <Users className="h-16 w-16 text-gray-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-white mb-2">Aucun agent</h3>
            <p className="text-gray-400 mb-6">
              {agents.length === 0 
                ? "Vous n'avez pas encore ajouté d'agent."
                : "Aucun agent ne correspond à votre recherche."}
            </p>
            {agents.length === 0 && (
              <button
                onClick={() => {
                  if (limiteAtteinte && maxAgents !== 999999) {
                    setShowUpgradeModal(true);
                  } else {
                    setShowAddAgent(true);
                  }
                }}
                className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
              >
                Ajouter un agent
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAgents.map((agent) => (
              <div
                key={agent.id}
                className="bg-festival-dark rounded-xl p-6 border border-festival-gray hover:border-festival-yellow transition"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-festival-yellow/20 rounded-full flex items-center justify-center">
                      <span className="text-xl text-festival-yellow font-bold">
                        {agent.nom_complet?.charAt(0) || 'A'}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{agent.nom_complet}</h3>
                      <p className="text-sm text-gray-400">{agent.email}</p>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                    agent.est_actif 
                      ? 'bg-green-500/20 text-green-500'
                      : 'bg-festival-red/20 text-festival-red'
                  }`}>
                    {agent.est_actif ? 'Actif' : 'Inactif'}
                  </span>
                </div>

                <div className="space-y-3 mb-4">
                  <div className="flex items-center gap-2 text-sm">
                    <QrCode className="h-4 w-4 text-festival-yellow" />
                    <span className="text-gray-400">{agent.total_scans || 0} scans effectués</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-festival-yellow" />
                    <span className="text-gray-400">
                      Ajouté le {new Date(agent.created_at).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  {agent.last_scan_at && (
                    <div className="flex items-center gap-2 text-sm">
                      <Clock className="h-4 w-4 text-festival-yellow" />
                      <span className="text-gray-400">
                        Dernier scan: {new Date(agent.last_scan_at).toLocaleDateString('fr-FR')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 pt-4 border-t border-festival-gray">
                  <button
                    onClick={() => toggleAgentStatus(agent.id, agent.est_actif)}
                    className={`flex-1 py-2 rounded-lg font-bold text-sm transition ${
                      agent.est_actif 
                        ? 'bg-festival-red/20 text-festival-red hover:bg-festival-red/30'
                        : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
                    }`}
                  >
                    {agent.est_actif ? 'Désactiver' : 'Activer'}
                  </button>
                  <button
                    onClick={() => {
                      setResettingPassword(agent.id);
                      setShowPasswordReset(true);
                    }}
                    className="flex-1 bg-blue-500/20 text-blue-500 py-2 rounded-lg font-bold text-sm hover:bg-blue-500/30 transition"
                  >
                    <Key className="h-4 w-4 inline mr-1" />
                    Reset
                  </button>
                  <button
                    onClick={() => deleteAgent(agent.id, agent.email)}
                    disabled={deletingId === agent.id}
                    className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                    title="Supprimer"
                  >
                    {deletingId === agent.id ? (
                      <Loader className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}