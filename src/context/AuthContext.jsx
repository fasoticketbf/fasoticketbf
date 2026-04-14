import React, { createContext, useState, useEffect, useContext, useRef, useCallback } from 'react';
import { supabase, getPlanActuel, isCompteExpire } from '../lib/supabase';
import toast from 'react-hot-toast';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [compteExpire, setCompteExpire] = useState(false);
  
  const refreshIntervalRef = useRef(null);
  const inactivityTimeoutRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const initDoneRef = useRef(false);
  const profileSubscriptionRef = useRef(null);
  const signOutInProgress = useRef(false);

  // =====================================================
  // FONCTION POUR RAFRAÎCHIR LE PLAN EN TEMPS RÉEL
  // =====================================================
  const refreshPlan = useCallback(async () => {
    if (!user?.id || profile?.role !== 'organisateur') return null;
    
    try {
      console.log('🔄 Rafraîchissement du plan pour:', user.id);
      const newPlan = await getPlanActuel(user.id);
      setPlan(newPlan);
      
      const expire = await isCompteExpire(user.id);
      setCompteExpire(expire);
      
      console.log('✅ Plan mis à jour:', newPlan);
      return newPlan;
    } catch (error) {
      console.error('❌ Erreur rafraîchissement plan:', error);
      return null;
    }
  }, [user?.id, profile?.role]);

  // =====================================================
  // RENOUVELER LE COMPTE - CONTACT ADMIN
  // =====================================================
  const renouvelerCompte = useCallback(() => {
    toast.error('Pour réactiver votre compte, veuillez contacter l\'administrateur via WhatsApp au 07 396 519', { duration: 8000 });
    window.open('https://wa.me/22607396519', '_blank');
  }, []);

  // =====================================================
  // UPGRADE VERS UN PLAN SUPÉRIEUR - CONTACT ADMIN
  // =====================================================
  const upgradeToPremium = useCallback(() => {
    toast.info('Pour changer de plan, veuillez contacter l\'administrateur via WhatsApp au 07 396 519', { duration: 8000 });
    window.open('https://wa.me/22607396519', '_blank');
  }, []);

  // =====================================================
  // NETTOYAGE
  // =====================================================
  useEffect(() => {
    return () => {
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (inactivityTimeoutRef.current) clearInterval(inactivityTimeoutRef.current);
      if (profileSubscriptionRef.current) profileSubscriptionRef.current.unsubscribe();
    };
  }, []);

  // =====================================================
  // GESTION DE L'INACTIVITÉ
  // =====================================================
  const resetInactivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const checkInactivity = useCallback(() => {
    const inactiveTime = Date.now() - lastActivityRef.current;
    if (inactiveTime > 300000 && user) {
      console.log('⏰ Inactivité détectée, déconnexion automatique');
      signOut();
    }
  }, [user]);

  useEffect(() => {
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach(event => window.addEventListener(event, resetInactivityTimer));
    
    inactivityTimeoutRef.current = setInterval(checkInactivity, 60000);
    
    return () => {
      events.forEach(event => window.removeEventListener(event, resetInactivityTimer));
      if (inactivityTimeoutRef.current) clearInterval(inactivityTimeoutRef.current);
    };
  }, [resetInactivityTimer, checkInactivity]);

  // =====================================================
  // RAFRAÎCHISSEMENT AUTOMATIQUE DE LA SESSION
  // =====================================================
  const setupAutoRefresh = useCallback(() => {
    if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
    
    refreshIntervalRef.current = setInterval(async () => {
      try {
        const { data, error } = await supabase.auth.refreshSession();
        if (error) throw error;
        
        if (data.session?.user) {
          setUser(data.session.user);
          setSessionExpired(false);
          console.log('🔄 Session rafraîchie');
        } else if (user) {
          setSessionExpired(true);
          toast.error('Session expirée, veuillez vous reconnecter');
        }
      } catch (error) {
        console.error('Erreur rafraîchissement:', error);
      }
    }, 4 * 60 * 1000);
  }, [user]);

  // =====================================================
  // CHARGEMENT DU PLAN DE L'ORGANISATEUR
  // =====================================================
  const loadPlan = useCallback(async (userId, userRole) => {
    if (userRole === 'organisateur' && userId) {
      try {
        const planData = await getPlanActuel(userId);
        setPlan(planData);
        return planData;
      } catch (error) {
        console.error('Erreur chargement plan:', error);
        setPlan(null);
      }
    } else {
      setPlan(null);
    }
  }, []);

  // =====================================================
  // VÉRIFICATION SI LE COMPTE ORGANISATEUR EST EXPIRÉ
  // =====================================================
  const verifierExpirationCompte = useCallback(async (profil) => {
    if (profil?.role === 'organisateur' && profil?.id) {
      const expire = await isCompteExpire(profil.id);
      setCompteExpire(expire);
      return expire;
    }
    setCompteExpire(false);
    return false;
  }, []);

  // =====================================================
  // CHARGEMENT DU PROFIL (CORRIGÉ - AGENTS SÉPARÉS)
  // =====================================================
  const loadProfile = useCallback(async (userId) => {
    if (!userId) return null;
    
    try {
      // 1. D'abord, chercher dans la table profiles (admin et organisateurs)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      
      if (profileError) {
        console.error('Erreur chargement profile:', profileError);
      }
      
      if (profileData) {
        console.log('✅ Profil chargé depuis profiles:', profileData.role);
        await verifierExpirationCompte(profileData);
        await loadPlan(userId, profileData.role);
        return profileData;
      }
      
      // 2. Ensuite, chercher dans la table agents
      const { data: agentData, error: agentError } = await supabase
        .from('agents')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      
      if (agentError) {
        console.error('Erreur chargement agent:', agentError);
      }
      
      if (agentData) {
        console.log('✅ Agent chargé depuis agents');
        return {
          id: agentData.id,
          email: agentData.email,
          role: 'agent',
          nom_complet: agentData.nom_complet,
          est_actif: agentData.est_actif,
          created_at: agentData.created_at,
          organisateur_id: agentData.organisateur_id,
          total_scans: agentData.total_scans || 0,
          last_scan_at: agentData.last_scan_at
        };
      }
      
      // 3. Aucun profil trouvé
      console.warn('⚠️ Aucun profil trouvé pour l\'utilisateur:', userId);
      return null;
      
    } catch (error) {
      console.error('❌ Erreur chargement profil:', error);
      return null;
    }
  }, [verifierExpirationCompte, loadPlan]);

  // =====================================================
  // MISE EN PLACE DE L'ÉCOUTE DES CHANGEMENTS DE PROFIL
  // =====================================================
  const setupProfileRealtimeSubscription = useCallback(() => {
    if (!user?.id) return;
    
    if (profileSubscriptionRef.current) {
      profileSubscriptionRef.current.unsubscribe();
    }
    
    console.log('📡 Mise en place de l\'écoute des changements de profil pour:', user.id);
    
    // Écouter les changements sur la table profiles
    profileSubscriptionRef.current = supabase
      .channel(`profile-changes-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        },
        async (payload) => {
          console.log('🔄 Changement détecté sur le profil:', payload);
          
          if (payload.new) {
            setProfile(prev => ({ ...prev, ...payload.new }));
          }
          
          if (payload.new?.plan_id !== payload.old?.plan_id) {
            console.log('🔄 Le plan a changé, mise à jour en temps réel...');
            const newPlan = await refreshPlan();
            
            if (newPlan && newPlan.nom !== 'Basique') {
              toast.success(`✨ Votre compte a été mis à jour vers le plan ${newPlan.nom} !`, { duration: 5000 });
            }
          }
          
          if (payload.new?.date_expiration !== payload.old?.date_expiration) {
            console.log('🔄 La date d\'expiration a changé, mise à jour...');
            await refreshPlan();
          }
        }
      )
      .subscribe((status) => {
        console.log('📡 Statut de la souscription profil:', status);
      });
  }, [user?.id, refreshPlan]);

  // =====================================================
  // VÉRIFIER SI UNE FONCTIONNALITÉ EST DISPONIBLE
  // =====================================================
  const isFeatureAvailable = useCallback((feature) => {
    if (!plan) return false;
    
    switch (feature) {
      case 'modifier_evenement':
        return plan.peut_modifier_evenement;
      case 'creer_code_promo':
        return plan.peut_creer_code_promo;
      case 'voir_dernieres_ventes':
        return plan.statistiques_avancees;
      case 'export_pdf':
        return plan.export_avance;
      case 'type_ticket_personnalise':
        return plan.types_tickets?.includes('personnalise');
      case 'type_ticket_vvip':
        return plan.types_tickets?.includes('vvip');
      case 'type_ticket_stand':
        return plan.types_tickets?.includes('stand');
      case 'type_ticket_salon':
        return plan.types_tickets?.includes('salon');
      default:
        return true;
    }
  }, [plan]);

  // =====================================================
  // INITIALISATION
  // =====================================================
  useEffect(() => {
    if (initDoneRef.current) return;
    initDoneRef.current = true;

    const initAuth = async () => {
      try {
        console.log('🚀 Initialisation Auth...');
        
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) throw sessionError;
        
        if (session?.user) {
          console.log('📱 Utilisateur connecté:', session.user.email);
          setUser(session.user);
          resetInactivityTimer();
          
          const profil = await loadProfile(session.user.id);
          if (profil) {
            setProfile(profil);
          }
          
          setupAutoRefresh();
        } else {
          console.log('📱 Aucun utilisateur connecté');
        }
        
      } catch (error) {
        console.error('❌ Erreur initialisation:', error);
        setAuthError(error.message);
      } finally {
        setLoading(false);
        setInitialized(true);
        console.log('✅ Auth initialisé - loading: false, initialized: true');
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('🔄 Auth event:', event);
        
        if (event === 'SIGNED_OUT') {
          setUser(null);
          setProfile(null);
          setPlan(null);
          setSessionExpired(false);
          setCompteExpire(false);
          if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
          if (profileSubscriptionRef.current) profileSubscriptionRef.current.unsubscribe();
        } else if (event === 'SIGNED_IN' && session?.user) {
          setUser(session.user);
          setSessionExpired(false);
          resetInactivityTimer();
          
          const profil = await loadProfile(session.user.id);
          if (profil) {
            setProfile(profil);
          }
          
          setupAutoRefresh();
        } else if (event === 'TOKEN_REFRESHED' && session?.user) {
          setUser(session.user);
          setSessionExpired(false);
          resetInactivityTimer();
        } else if (event === 'USER_UPDATED' && session?.user) {
          console.log('🔄 Utilisateur mis à jour, rechargement du profil...');
          const profil = await loadProfile(session.user.id);
          if (profil) {
            setProfile(profil);
          }
          await refreshPlan();
        }
      }
    );

    return () => {
      subscription?.unsubscribe();
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (profileSubscriptionRef.current) profileSubscriptionRef.current.unsubscribe();
    };
  }, [loadProfile, setupAutoRefresh, resetInactivityTimer, refreshPlan]);

  // =====================================================
  // MISE EN PLACE DE L'ÉCOUTE DES CHANGEMENTS APRÈS CONNEXION
  // =====================================================
  useEffect(() => {
    if (user && profile) {
      setupProfileRealtimeSubscription();
    }
  }, [user, profile, setupProfileRealtimeSubscription]);

  // =====================================================
  // CONNEXION
  // =====================================================
  const signIn = async (email, password) => {
    try {
      setLoading(true);
      setAuthError(null);
      setSessionExpired(false);
      setCompteExpire(false);
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password.trim()
      });

      if (error) throw error;

      if (data?.user) {
        console.log('🔐 Utilisateur authentifié:', data.user.id);
        resetInactivityTimer();
        
        const profil = await loadProfile(data.user.id);
        
        if (profil) {
          setProfile(profil);
          setUser(data.user);
          setupAutoRefresh();
          setupProfileRealtimeSubscription();
          setInitialized(true);
          setLoading(false);
          
          const expire = await verifierExpirationCompte(profil);
          
          if (expire && profil.role === 'organisateur') {
            toast.warning('Votre compte a expiré. Veuillez contacter l\'administrateur.', { duration: 5000 });
            setTimeout(() => {
              renouvelerCompte();
            }, 2000);
            return { success: true, role: profil.role, compteExpire: true };
          }
          
          toast.success('Connexion réussie !');
          return { success: true, role: profil.role, compteExpire: false };
        } else {
          toast.error('Profil non trouvé');
          await supabase.auth.signOut();
          setLoading(false);
          return { success: false, error: 'Profil non trouvé' };
        }
      }
      
      setLoading(false);
      return { success: false, error: 'Erreur de connexion' };
      
    } catch (error) {
      console.error('Erreur connexion:', error);
      const message = error.message === 'Invalid login credentials' 
        ? 'Email ou mot de passe incorrect' 
        : 'Erreur lors de la connexion';
      toast.error(message);
      setLoading(false);
      return { success: false, error: message };
    }
  };

  // =====================================================
  // DÉCONNEXION - CORRIGÉE POUR ÉVITER L'ERREUR "Lock broken"
  // =====================================================
  const signOut = async () => {
    if (signOutInProgress.current) {
      console.log('🚪 Déconnexion déjà en cours, ignorée');
      return;
    }
    
    signOutInProgress.current = true;
    console.log('🚪 Déconnexion...');
    
    try {
      // Nettoyer les timers d'abord
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
      
      if (inactivityTimeoutRef.current) {
        clearInterval(inactivityTimeoutRef.current);
        inactivityTimeoutRef.current = null;
      }
      
      // Se désabonner des canaux Realtime
      if (profileSubscriptionRef.current) {
        profileSubscriptionRef.current.unsubscribe();
        profileSubscriptionRef.current = null;
      }
      
      // Supprimer toutes les souscriptions Supabase
      supabase.removeAllChannels();
      
      // Mettre à jour l'état local d'abord
      setUser(null);
      setProfile(null);
      setPlan(null);
      setSessionExpired(false);
      setCompteExpire(false);
      setInitialized(true);
      setLoading(false);
      
      // Déconnexion Supabase
      try {
        await supabase.auth.signOut();
      } catch (signOutError) {
        console.warn('⚠️ Erreur lors de signOut Supabase (ignorée):', signOutError);
      }
      
      toast.success('Déconnexion réussie');
      
      // Redirection après un court délai pour éviter les conflits
      setTimeout(() => {
        window.location.href = '/';
      }, 100);
      
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      toast.error('Erreur lors de la déconnexion');
      
      // Même en cas d'erreur, on redirige
      setTimeout(() => {
        window.location.href = '/';
      }, 100);
    } finally {
      setTimeout(() => {
        signOutInProgress.current = false;
      }, 500);
    }
  };

  // =====================================================
  // RAFRAÎCHISSEMENT MANUEL
  // =====================================================
  const refreshSession = async () => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) throw error;
      if (data.session?.user) {
        setUser(data.session.user);
        setSessionExpired(false);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur rafraîchissement:', error);
      return false;
    }
  };

  const value = {
    user,
    profile,
    plan,
    loading,
    initialized,
    authError,
    sessionExpired,
    networkError,
    compteExpire,
    signIn,
    signOut,
    refreshSession,
    renouvelerCompte,
    upgradeToPremium,
    isFeatureAvailable,
    refreshPlan,
    isAdmin: profile?.role === 'admin',
    isOrganisateur: profile?.role === 'organisateur',
    isAgent: profile?.role === 'agent'
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};