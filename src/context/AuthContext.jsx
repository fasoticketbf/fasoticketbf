import React, { createContext, useState, useEffect, useContext, useRef, useCallback } from 'react';
import { supabase, getPlanActuel, isCompteExpire, executeWithRetry } from '../lib/supabase';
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
  // ========== ÉTATS ==========
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [compteExpire, setCompteExpire] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [connectionQuality, setConnectionQuality] = useState('unknown');
  
  // ========== REFS ==========
  const refreshIntervalRef = useRef(null);
  const inactivityTimeoutRef = useRef(null);
  const lastActivityRef = useRef(Date.now());
  const initDoneRef = useRef(false);
  const profileSubscriptionRef = useRef(null);
  const signOutInProgress = useRef(false);
  const sessionRefreshTimeoutRef = useRef(null);
  const mountedRef = useRef(true);
  const connectionCheckIntervalRef = useRef(null);
  const tokenRefreshRetryRef = useRef(0);

  // =====================================================
  // DÉTECTION DE LA QUALITÉ DE CONNEXION
  // =====================================================
  const checkConnectionQuality = useCallback(async () => {
    if (!navigator.onLine) {
      setConnectionQuality('offline');
      return;
    }
    
    const startTime = performance.now();
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      const response = await fetch('/favicon.ico', {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      const latency = performance.now() - startTime;
      
      if (latency < 300) setConnectionQuality('excellent');
      else if (latency < 800) setConnectionQuality('good');
      else if (latency < 2000) setConnectionQuality('fair');
      else setConnectionQuality('slow');
      
    } catch (error) {
      setConnectionQuality('unstable');
    }
  }, []);

  // =====================================================
  // NETTOYAGE COMPLET
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    
    const handleOffline = () => {
      setIsOffline(true);
      setNetworkError(true);
      setConnectionQuality('offline');
    };
    
    const handleOnline = () => {
      setIsOffline(false);
      setNetworkError(false);
      checkConnectionQuality();
      if (user) {
        refreshSession();
      }
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    // Vérification périodique de la connexion
    connectionCheckIntervalRef.current = setInterval(() => {
      if (navigator.onLine) {
        checkConnectionQuality();
      }
      setIsOffline(!navigator.onLine);
    }, 30000);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
      if (inactivityTimeoutRef.current) clearInterval(inactivityTimeoutRef.current);
      if (connectionCheckIntervalRef.current) clearInterval(connectionCheckIntervalRef.current);
      if (sessionRefreshTimeoutRef.current) clearTimeout(sessionRefreshTimeoutRef.current);
      if (profileSubscriptionRef.current) profileSubscriptionRef.current.unsubscribe();
    };
  }, [user, checkConnectionQuality]);

  // =====================================================
  // RAFRAÎCHIR LE PLAN
  // =====================================================
  const refreshPlan = useCallback(async () => {
    if (!user?.id || profile?.role !== 'organisateur') return null;
    
    try {
      const newPlan = await executeWithRetry(
        async () => await getPlanActuel(user.id),
        { maxRetries: 2, useCache: false }
      );
      setPlan(newPlan);
      
      const expire = await executeWithRetry(
        async () => await isCompteExpire(user.id),
        { maxRetries: 2 }
      );
      setCompteExpire(expire);
      
      return newPlan;
    } catch (error) {
      console.error('❌ Erreur rafraîchissement plan:', error);
      return null;
    }
  }, [user?.id, profile?.role]);

  // =====================================================
  // RENOUVELER LE COMPTE
  // =====================================================
  const renouvelerCompte = useCallback(() => {
    toast.error('Pour réactiver votre compte, veuillez contacter l\'administrateur via WhatsApp au 07 396 519', { duration: 8000 });
    window.open('https://wa.me/22607396519', '_blank');
  }, []);

  // =====================================================
  // UPGRADE VERS UN PLAN SUPÉRIEUR
  // =====================================================
  const upgradeToPremium = useCallback(() => {
    toast.info('Pour changer de plan, veuillez contacter l\'administrateur via WhatsApp au 07 396 519', { duration: 8000 });
    window.open('https://wa.me/22607396519', '_blank');
  }, []);

  // =====================================================
  // GESTION DE L'INACTIVITÉ
  // =====================================================
  const resetInactivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const checkInactivity = useCallback(() => {
    const inactiveTime = Date.now() - lastActivityRef.current;
    if (inactiveTime > 1800000 && user) {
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
  // RAFRAÎCHISSEMENT DE LA SESSION
  // =====================================================
  const refreshSession = useCallback(async () => {
    if (!navigator.onLine) return false;
    
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) throw error;
      
      if (data.session?.user) {
        setUser(data.session.user);
        setSessionExpired(false);
        tokenRefreshRetryRef.current = 0;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Erreur rafraîchissement session:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setNetworkError(true);
      }
      
      tokenRefreshRetryRef.current += 1;
      
      if (tokenRefreshRetryRef.current < 3) {
        sessionRefreshTimeoutRef.current = setTimeout(() => {
          refreshSession();
        }, 2000 * tokenRefreshRetryRef.current);
      } else {
        setSessionExpired(true);
        toast.error('Session expirée, veuillez vous reconnecter');
      }
      
      return false;
    }
  }, []);

  const setupAutoRefresh = useCallback(() => {
    if (refreshIntervalRef.current) clearInterval(refreshIntervalRef.current);
    
    refreshIntervalRef.current = setInterval(async () => {
      if (!navigator.onLine) return;
      await refreshSession();
    }, 4 * 60 * 1000);
  }, [refreshSession]);

  // =====================================================
  // CHARGEMENT DU PLAN
  // =====================================================
  const loadPlan = useCallback(async (userId, userRole) => {
    if (userRole === 'organisateur' && userId) {
      try {
        const planData = await executeWithRetry(
          async () => await getPlanActuel(userId),
          { maxRetries: 3, baseDelay: 1000 }
        );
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
  // VÉRIFICATION EXPIRATION COMPTE
  // =====================================================
  const verifierExpirationCompte = useCallback(async (profil) => {
    if (profil?.role === 'organisateur' && profil?.id) {
      try {
        const expire = await executeWithRetry(
          async () => await isCompteExpire(profil.id),
          { maxRetries: 2 }
        );
        setCompteExpire(expire);
        return expire;
      } catch (error) {
        console.error('Erreur vérification expiration:', error);
      }
    }
    setCompteExpire(false);
    return false;
  }, []);

  // =====================================================
  // CHARGEMENT DU PROFIL
  // =====================================================
  const loadProfile = useCallback(async (userId) => {
    if (!userId) return null;
    
    try {
      const result = await executeWithRetry(async () => {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        
        if (profileError) throw profileError;
        
        if (profileData) {
          return { type: 'profile', data: profileData };
        }
        
        const { data: agentData, error: agentError } = await supabase
          .from('agents')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        
        if (agentError) throw agentError;
        
        if (agentData) {
          return { 
            type: 'agent', 
            data: {
              id: agentData.id,
              email: agentData.email,
              role: 'agent',
              nom_complet: agentData.nom_complet,
              est_actif: agentData.est_actif,
              created_at: agentData.created_at,
              organisateur_id: agentData.organisateur_id,
              total_scans: agentData.total_scans || 0,
              last_scan_at: agentData.last_scan_at
            }
          };
        }
        
        return null;
      }, { maxRetries: 3 });
      
      if (result) {
        await verifierExpirationCompte(result.data);
        await loadPlan(userId, result.data.role);
        return result.data;
      }
      
      return null;
      
    } catch (error) {
      console.error('❌ Erreur chargement profil:', error);
      return null;
    }
  }, [verifierExpirationCompte, loadPlan]);

  // =====================================================
  // ÉCOUTE DES CHANGEMENTS DE PROFIL
  // =====================================================
  const setupProfileRealtimeSubscription = useCallback(() => {
    if (!user?.id) return;
    
    if (profileSubscriptionRef.current) {
      profileSubscriptionRef.current.unsubscribe();
    }
    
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
          if (payload.new) {
            setProfile(prev => ({ ...prev, ...payload.new }));
          }
          
          if (payload.new?.plan_id !== payload.old?.plan_id) {
            const newPlan = await refreshPlan();
            if (newPlan && newPlan.nom !== 'Basique') {
              toast.success(`✨ Votre compte a été mis à jour vers le plan ${newPlan.nom} !`, { duration: 5000 });
            }
          }
          
          if (payload.new?.date_expiration !== payload.old?.date_expiration) {
            await refreshPlan();
          }
        }
      )
      .subscribe();
  }, [user?.id, refreshPlan]);

  // =====================================================
  // VÉRIFIER DISPONIBILITÉ FONCTIONNALITÉ
  // =====================================================
  const isFeatureAvailable = useCallback((feature) => {
    if (!plan) return false;
    
    switch (feature) {
      case 'modifier_evenement': return plan.peut_modifier_evenement;
      case 'creer_code_promo': return plan.peut_creer_code_promo;
      case 'voir_dernieres_ventes': return plan.statistiques_avancees;
      case 'export_pdf': return plan.export_avance;
      case 'type_ticket_personnalise': return plan.types_tickets?.includes('personnalise');
      case 'type_ticket_vvip': return plan.types_tickets?.includes('vvip');
      case 'type_ticket_stand': return plan.types_tickets?.includes('stand');
      case 'type_ticket_salon': return plan.types_tickets?.includes('salon');
      default: return true;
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
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) throw sessionError;
        
        if (session?.user) {
          setUser(session.user);
          resetInactivityTimer();
          
          const profil = await loadProfile(session.user.id);
          if (profil) {
            setProfile(profil);
          }
          
          setupAutoRefresh();
        }
        
        setNetworkError(!navigator.onLine);
        await checkConnectionQuality();
        
      } catch (error) {
        console.error('❌ Erreur initialisation:', error);
        setAuthError(error.message);
        if (error.message?.includes('network') || error.message?.includes('fetch')) {
          setNetworkError(true);
        }
      } finally {
        setLoading(false);
        setInitialized(true);
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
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
  }, [loadProfile, setupAutoRefresh, resetInactivityTimer, refreshPlan, checkConnectionQuality]);

  // =====================================================
  // ÉCOUTE DES CHANGEMENTS APRÈS CONNEXION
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
      
      if (!navigator.onLine) {
        throw new Error('Pas de connexion internet');
      }
      
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password: password.trim()
      });

      if (error) throw error;

      if (data?.user) {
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
            setTimeout(() => renouvelerCompte(), 2000);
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
      
      let message = 'Erreur lors de la connexion';
      if (error.message === 'Invalid login credentials') {
        message = 'Email ou mot de passe incorrect';
      } else if (error.message === 'Pas de connexion internet') {
        message = 'Pas de connexion internet. Vérifiez votre réseau.';
      } else if (error.message?.includes('network') || error.message?.includes('fetch')) {
        message = 'Problème de connexion. Vérifiez votre réseau.';
        setNetworkError(true);
      }
      
      toast.error(message);
      setLoading(false);
      return { success: false, error: message };
    }
  };

  // =====================================================
  // DÉCONNEXION
  // =====================================================
  const signOut = async () => {
    if (signOutInProgress.current) return;
    
    signOutInProgress.current = true;
    
    try {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
        refreshIntervalRef.current = null;
      }
      
      if (inactivityTimeoutRef.current) {
        clearInterval(inactivityTimeoutRef.current);
        inactivityTimeoutRef.current = null;
      }
      
      if (profileSubscriptionRef.current) {
        profileSubscriptionRef.current.unsubscribe();
        profileSubscriptionRef.current = null;
      }
      
      supabase.removeAllChannels();
      
      setUser(null);
      setProfile(null);
      setPlan(null);
      setSessionExpired(false);
      setCompteExpire(false);
      setInitialized(true);
      setLoading(false);
      
      try {
        await supabase.auth.signOut();
      } catch (signOutError) {
        console.warn('⚠️ Erreur lors de signOut:', signOutError);
      }
      
      toast.success('Déconnexion réussie');
      
      setTimeout(() => {
        window.location.href = '/';
      }, 100);
      
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      toast.error('Erreur lors de la déconnexion');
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
  // VALEUR DU CONTEXTE
  // =====================================================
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
    isOffline,
    connectionQuality,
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