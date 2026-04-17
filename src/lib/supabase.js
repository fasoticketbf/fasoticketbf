import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('❌ Erreur: Variables Supabase manquantes dans .env')
  throw new Error('Configuration Supabase invalide')
}

try {
  new URL(supabaseUrl)
} catch {
  throw new Error('URL Supabase invalide')
}

// =====================================================
// CACHE POUR LES REQUÊTES RÉPÉTÉES
// =====================================================
const cache = new Map();
const CACHE_TTL = 60000;

export const invalidateCache = (key = null) => {
  if (key) {
    cache.delete(key);
  } else {
    cache.clear();
  }
};

const getCached = (key) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < cached.ttl) {
    return cached.data;
  }
  cache.delete(key);
  return null;
};

const setCached = (key, data, ttl = CACHE_TTL) => {
  cache.set(key, { data, timestamp: Date.now(), ttl });
};

// =====================================================
// CONFIGURATION AVANCÉE DU CLIENT SUPABASE
// =====================================================
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'fasoticket-auth',
    storage: window.localStorage,
    flowType: 'pkce',
    debug: false
  },
  db: {
    schema: 'public'
  },
  global: {
    headers: {
      'x-application-name': 'fasoticket',
      'x-client-info': 'fasoticket-web'
    },
    fetch: (url, options) => {
      const isUpload = url.includes('/storage/') && options?.method === 'POST';
      const timeoutDuration = isUpload ? 60000 : 30000;
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutDuration);
      
      return fetch(url, {
        ...options,
        signal: controller.signal
      }).finally(() => clearTimeout(timeoutId));
    }
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    },
    reconnectAfterMs: (tries) => {
      return Math.min(1000 * Math.pow(2, tries), 30000);
    }
  }
});

// =====================================================
// FONCTION DE REQUÊTE AVEC RETRY AUTOMATIQUE AVANCÉ
// =====================================================
export const executeWithRetry = async (queryFn, options = {}) => {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    useCache = false,
    cacheKey = null,
    cacheTtl = CACHE_TTL,
    onRetry = null
  } = options;
  
  if (useCache && cacheKey) {
    const cached = getCached(cacheKey);
    if (cached !== null) {
      return cached;
    }
  }
  
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      if (!navigator.onLine) {
        throw new Error('NETWORK_OFFLINE');
      }
      
      const result = await queryFn();
      
      if (useCache && cacheKey) {
        setCached(cacheKey, result, cacheTtl);
      }
      
      return result;
      
    } catch (error) {
      lastError = error;
      
      if (error.message === 'NETWORK_OFFLINE') {
        throw new Error('Pas de connexion internet');
      }
      
      const isRetryable = 
        error.message?.includes('timeout') ||
        error.message?.includes('network') ||
        error.message?.includes('fetch') ||
        error.message?.includes('connection') ||
        error.message?.includes('aborted') ||
        error.name === 'AbortError' ||
        error.code === 'ECONNRESET' ||
        error.code === 'ETIMEDOUT' ||
        error.code === '57014' ||
        error.code === '23505' ||
        error.code === '40001' ||
        error.code === '40P01';
      
      console.warn(`⚠️ Tentative ${attempt}/${maxRetries} échouée:`, error.message);
      
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      
      if (onRetry) {
        onRetry(attempt, maxRetries, error);
      }
      
      const jitter = Math.random() * 500;
      const delay = baseDelay * Math.pow(2, attempt - 1) + jitter;
      console.log(`⏳ Attente ${Math.round(delay)}ms avant nouvelle tentative...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
};

// =====================================================
// FONCTIONS RPC AVEC RETRY ET CACHE
// =====================================================

export const getServerTime = async (useCache = false) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('get_server_time');
    if (error) throw error;
    return new Date(data);
  }, { useCache, cacheKey: 'server_time', cacheTtl: 10000 });
};

export const getServerTimeUTC = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('get_server_time');
    if (error) throw error;
    return data;
  });
};

export const verifierPaiementOrganisateur = async ({
  transaction_id,
  numero_depot,
  tarif_id,
  email,
  nom_structure = null,
  telephone = null,
  numero_paiement = null,
  nom_paiement = null
}) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('verifier_paiement_organisateur', {
      p_transaction_id: transaction_id,
      p_numero_depot: numero_depot,
      p_tarif_id: tarif_id,
      p_email_organisateur: email,
      p_nom_structure: nom_structure,
      p_telephone: telephone,
      p_numero_paiement: numero_paiement,
      p_nom_paiement: nom_paiement
    });

    if (error) throw error;
    return data;
  }, { maxRetries: 5, baseDelay: 2000 });
};

export const isCompteExpire = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('is_compte_expire', {
      p_organisateur_id: organisateurId
    });

    if (error) throw error;
    return data || false;
  }, { useCache: true, cacheKey: `compte_expire_${organisateurId}`, cacheTtl: 60000 });
};

export const disableExpiredCodes = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('disable_expired_codes');
    if (error) throw error;
    return data || 0;
  });
};

export const redeemCode = async (code) => {
  return executeWithRetry(async () => {
    await disableExpiredCodes();
    
    const { data, error } = await supabase.rpc('redeem_code', {
      p_code: code.trim().toUpperCase()
    });
    
    if (error) throw error;
    return data;
  }, { maxRetries: 2 });
};

export const markTicketAsDownloaded = async (ticketId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('mark_ticket_downloaded', {
      p_ticket_id: ticketId
    });
    
    if (error) throw error;
    return data || { success: false };
  });
};

export const scanTicket = async (identifier) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('scan_ticket', {
      p_identifier: identifier
    });
    
    if (error) throw error;
    return data;
  });
};

// =====================================================
// FONCTIONS RÉSERVATION
// =====================================================

export const creerCompteReservation = async (email, password, nomComplet, whatsapp) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('creer_compte_reservation', {
      p_email: email,
      p_password: password,
      p_nom_complet: nomComplet,
      p_whatsapp: whatsapp
    });
    
    if (error) throw error;
    return data;
  });
};

export const connecterClientReservation = async (email, password) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('connecter_client_reservation', {
      p_email: email,
      p_password: password
    });
    
    if (error) throw error;
    return data;
  });
};

export const getClientProfile = async (clientId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('client_reservations')
      .select('id, email, nom_complet, whatsapp, est_actif, created_at')
      .eq('id', clientId)
      .single();
    
    if (error) throw error;
    return data;
  });
};

export const creerReservation = async (clientId, evenementId, ticketTypeId, dateLimite, quantite = 1) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('creer_reservation', {
      p_client_id: clientId,
      p_evenement_id: evenementId,
      p_ticket_type_id: ticketTypeId,
      p_date_limite: dateLimite,
      p_quantite: quantite
    });
    
    if (error) throw error;
    return data;
  }, { maxRetries: 3 });
};

export const creerReservationsMultiples = async (clientId, evenementId, ticketTypeId, dateLimite, quantite) => {
  const results = [];
  
  for (let i = 0; i < quantite; i++) {
    const result = await creerReservation(clientId, evenementId, ticketTypeId, dateLimite, 1);
    results.push(result);
    
    if (!result.success) {
      break;
    }
  }
  
  return {
    success: results.every(r => r.success),
    results,
    total: results.length
  };
};

export const getReservationsClient = async (clientId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('get_reservations_client', {
      p_client_id: clientId
    });
    
    if (error) throw error;
    return data;
  }, { useCache: true, cacheKey: `reservations_${clientId}`, cacheTtl: 30000 });
};

export const getReservationsOrganisateur = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('get_reservations_organisateur', {
      p_organisateur_id: organisateurId
    });
    
    if (error) throw error;
    return data;
  });
};

export const acheterDepuisReservation = async (reservationId, transactionId, montantPaye) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('acheter_depuis_reservation', {
      p_reservation_id: reservationId,
      p_transaction_id: transactionId,
      p_montant_paye: montantPaye
    });
    
    if (error) throw error;
    return data;
  }, { maxRetries: 3 });
};

export const peutReserver = async (clientId, evenementId, ticketTypeId, quantite = 1) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('peut_reserver', {
      p_client_id: clientId,
      p_evenement_id: evenementId,
      p_ticket_type_id: ticketTypeId,
      p_quantite: quantite
    });
    
    if (error) throw error;
    return data;
  });
};

export const annulerReservationsExpirees = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('annuler_reservations_expirees');
    
    if (error) throw error;
    return data;
  });
};

export const expirerReservationsAutomatiquement = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('expirer_reservations_automatiquement');
    
    if (error) throw error;
    return data;
  });
};

export const nettoyerComptesApresEvenement = async (evenementId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('nettoyer_comptes_apres_evenement', {
      p_evenement_id: evenementId
    });
    
    if (error) throw error;
    return data;
  });
};

export const nettoyerTousComptesExpires = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('nettoyer_tous_comptes_expires');
    
    if (error) throw error;
    return data;
  });
};

// =====================================================
// MODULE TRANSPORT
// =====================================================

export const isTransportActive = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('config_transport')
      .select('est_actif')
      .eq('id', 1)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return false;
      }
      throw error;
    }
    
    return data?.est_actif || false;
  }, { useCache: true, cacheKey: 'transport_active', cacheTtl: 60000 });
};

export const getTransportConfig = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('config_transport')
      .select('*')
      .eq('id', 1)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        return {
          est_actif: false,
          titre_page: 'Transport interurbain',
          slogan: 'Voyagez en toute simplicité avec FASO TICKET',
          image_fond_url: '',
          devise_defaut: 'FCFA',
          pays_defaut: 'Burkina Faso',
          modes_paiement: ['orange_money', 'moov_money'],
          delai_min_reservation: 30,
          delai_annulation: 60,
          commission_plateforme: 5
        };
      }
      throw error;
    }
    
    return data || {
      est_actif: false,
      titre_page: 'Transport interurbain',
      slogan: 'Voyagez en toute simplicité avec FASO TICKET',
      image_fond_url: '',
      devise_defaut: 'FCFA',
      pays_defaut: 'Burkina Faso',
      modes_paiement: ['orange_money', 'moov_money'],
      delai_min_reservation: 30,
      delai_annulation: 60,
      commission_plateforme: 5
    };
  }, { useCache: true, cacheKey: 'transport_config', cacheTtl: 300000 });
};

// =====================================================
// PLANS
// =====================================================

export const getPlansForPaiement = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .eq('est_actif', true)
      .eq('est_visible_paiement', true)
      .order('prix', { ascending: true });

    if (error) throw error;
    return data || [];
  }, { useCache: true, cacheKey: 'plans_paiement', cacheTtl: 300000 });
};

export const getAllPlans = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .order('ordre', { ascending: true });

    if (error) throw error;
    return data || [];
  }, { useCache: true, cacheKey: 'all_plans', cacheTtl: 300000 });
};

export const getPlanActuel = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('plan_id, date_expiration')
      .eq('id', organisateurId)
      .single();

    if (profileError) throw profileError;

    if (!profile?.plan_id) {
      return {
        plan_id: null,
        plan: 'basique',
        nom: 'Basique',
        date_expiration: profile?.date_expiration || null,
        jours_restants: 0,
        evenements_max: 2,
        agents_max: 2,
        codes_max: 5,
        visible_a_la_une: false,
        visible_a_la_boutique: true,
        types_tickets: ['simple', 'vip'],
        peut_modifier_evenement: false,
        peut_creer_code_promo: false,
        statistiques_avancees: false,
        export_avance: false,
        peut_voir_dernieres_ventes: false,
        prix: 30000,
        duree_jours: 30,
        avantages_personnalises: []
      };
    }

    const { data: planDetails, error: planError } = await supabase
      .from('plans')
      .select('*')
      .eq('id', profile.plan_id)
      .single();

    if (planError) throw planError;

    let joursRestants = 0;
    if (profile.date_expiration) {
      const expirationDate = new Date(profile.date_expiration);
      const now = new Date();
      joursRestants = Math.max(0, Math.ceil((expirationDate - now) / (1000 * 60 * 60 * 24)));
    }

    const typesTickets = [];
    if (planDetails.type_simple) typesTickets.push('simple');
    if (planDetails.type_vip) typesTickets.push('vip');
    if (planDetails.type_vvip) typesTickets.push('vvip');
    if (planDetails.type_stand) typesTickets.push('stand');
    if (planDetails.type_salon) typesTickets.push('salon');
    if (planDetails.type_personnalise) typesTickets.push('personnalise');

    return {
      plan_id: planDetails.id,
      plan: planDetails.nom.toLowerCase(),
      nom: planDetails.nom,
      date_expiration: profile.date_expiration,
      jours_restants: joursRestants,
      evenements_max: planDetails.evenements_max === -1 || planDetails.evenements_max >= 999999 ? 999999 : planDetails.evenements_max,
      agents_max: planDetails.agents_max === -1 || planDetails.agents_max >= 999999 ? 999999 : planDetails.agents_max,
      codes_max: planDetails.codes_max === -1 || planDetails.codes_max >= 999999 ? 999999 : planDetails.codes_max,
      visible_a_la_une: planDetails.visible_a_la_une || false,
      visible_a_la_boutique: planDetails.visible_a_la_boutique !== undefined ? planDetails.visible_a_la_boutique : true,
      types_tickets: typesTickets,
      peut_modifier_evenement: planDetails.peut_modifier_evenement || false,
      peut_creer_code_promo: planDetails.peut_creer_code_promo || false,
      peut_voir_dernieres_ventes: planDetails.statistiques_avancees || false,
      statistiques_avancees: planDetails.statistiques_avancees || false,
      export_avance: planDetails.export_avance || false,
      prix: planDetails.prix,
      duree_jours: planDetails.duree_jours,
      avantages_personnalises: planDetails.avantages_personnalises || []
    };
  }, { useCache: true, cacheKey: `plan_${organisateurId}`, cacheTtl: 60000 });
};

// =====================================================
// CALCUL DU PRORATA POUR UPGRADE DE PLAN
// =====================================================
export const calculerProrataUpgrade = async (organisateurId, nouveauPlanId) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('calculer_prorata_upgrade', {
      p_organisateur_id: organisateurId,
      p_nouveau_plan_id: nouveauPlanId
    });
    
    if (error) {
      if (error.message?.includes('function') || error.code === 'PGRST202') {
        const planActuel = await getPlanActuel(organisateurId);
        const { data: nouveauPlan } = await supabase
          .from('plans')
          .select('*')
          .eq('id', nouveauPlanId)
          .single();
        
        if (!nouveauPlan) {
          return { success: false, error: 'Plan non trouvé' };
        }
        
        const joursRestants = planActuel.jours_restants || 0;
        const joursTotal = planActuel.duree_jours || 30;
        const montantDejaPaye = planActuel.prix || 0;
        const montantNouveau = nouveauPlan.prix || 0;
        
        const prorataNonUtilise = Math.round((joursRestants / joursTotal) * montantDejaPaye);
        const montantAPayer = Math.max(0, montantNouveau - prorataNonUtilise);
        
        return {
          success: true,
          montant: montantAPayer,
          prorata: prorataNonUtilise,
          message: `Prorata calculé: ${prorataNonUtilise.toLocaleString()} FCFA déjà payés. Reste à payer: ${montantAPayer.toLocaleString()} FCFA`,
          plan_actuel: planActuel.nom,
          nouveau_plan: nouveauPlan.nom,
          jours_restants: joursRestants
        };
      }
      throw error;
    }
    
    return data;
  });
};

// =====================================================
// RÉACTIVER UN COMPTE ORGANISATEUR
// =====================================================
export const reactiverCompteOrganisateur = async (email, planId, transactionId, montantPaye) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('reactiver_compte_organisateur', {
      p_email: email,
      p_plan_id: planId,
      p_transaction_id: transactionId,
      p_montant_paye: montantPaye
    });
    
    if (error) {
      if (error.message?.includes('function') || error.code === 'PGRST202') {
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id')
          .eq('email', email)
          .single();
        
        if (profileError) throw profileError;
        
        const { data: plan, error: planError } = await supabase
          .from('plans')
          .select('*')
          .eq('id', planId)
          .single();
        
        if (planError) throw planError;
        
        const dateExpiration = new Date();
        dateExpiration.setDate(dateExpiration.getDate() + plan.duree_jours);
        
        const { error: updateError } = await supabase
          .from('profiles')
          .update({
            plan_id: planId,
            date_expiration: dateExpiration.toISOString(),
            est_actif: true
          })
          .eq('id', profile.id);
        
        if (updateError) throw updateError;
        
        await supabase
          .from('paiements_organisateurs')
          .update({
            statut: 'valide',
            valide_le: new Date().toISOString(),
            organisateur_id: profile.id
          })
          .eq('transaction_id', transactionId);
        
        await supabase
          .from('abonnements_organisateurs')
          .insert({
            organisateur_id: profile.id,
            plan: plan.nom.toLowerCase(),
            date_debut: new Date().toISOString(),
            date_fin: dateExpiration.toISOString(),
            montant_paye: montantPaye,
            statut: 'actif',
            transaction_id: transactionId
          });
        
        return {
          success: true,
          message: 'Compte réactivé avec succès',
          date_expiration: dateExpiration.toISOString(),
          plan_nom: plan.nom
        };
      }
      throw error;
    }
    
    return data;
  }, { maxRetries: 3 });
};

// =====================================================
// LIMITES
// =====================================================

export const verifierLimite = async (organisateurId, type) => {
  return executeWithRetry(async () => {
    const plan = await getPlanActuel(organisateurId);
    
    let actuel = 0;
    let max = 0;
    
    switch (type) {
      case 'evenements':
        const { count: eventsCount, error: eventsError } = await supabase
          .from('evenements')
          .select('*', { count: 'exact', head: true })
          .eq('organisateur_id', organisateurId)
          .eq('est_actif', true);
        
        if (eventsError) throw eventsError;
        actuel = eventsCount || 0;
        max = plan.evenements_max === 999999 ? 999999 : plan.evenements_max;
        break;
        
      case 'agents':
        const { count: agentsCount, error: agentsError } = await supabase
          .from('agents')
          .select('*', { count: 'exact', head: true })
          .eq('organisateur_id', organisateurId)
          .eq('est_actif', true);
        
        if (agentsError) throw agentsError;
        actuel = agentsCount || 0;
        max = plan.agents_max === 999999 ? 999999 : plan.agents_max;
        break;
        
      case 'codes':
        const { count: codesCount, error: codesError } = await supabase
          .from('codes')
          .select('*', { count: 'exact', head: true })
          .eq('organisateur_id', organisateurId);
        
        if (codesError) throw codesError;
        actuel = codesCount || 0;
        max = plan.codes_max === 999999 ? 999999 : plan.codes_max;
        break;
        
      default:
        return { est_dans_limite: true, actuel: 0, max: 0 };
    }
    
    return {
      est_dans_limite: actuel < max,
      actuel,
      max,
      message: actuel >= max ? `Limite atteinte (${actuel}/${max === 999999 ? '∞' : max})` : null
    };
  });
};

export const getNombreEvenementsActifs = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { count, error } = await supabase
      .from('evenements')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId)
      .eq('est_actif', true);
    
    if (error) throw error;
    return count || 0;
  });
};

export const getNombreAgentsActifs = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { count, error } = await supabase
      .from('agents')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId)
      .eq('est_actif', true);
    
    if (error) throw error;
    return count || 0;
  });
};

export const getNombreCodesGeneres = async (organisateurId) => {
  return executeWithRetry(async () => {
    const { count, error } = await supabase
      .from('codes')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId);
    
    if (error) throw error;
    return count || 0;
  });
};

// =====================================================
// CONFIGURATION PAIEMENT
// =====================================================

export const getConfigPaiement = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('config_paiement')
      .select('*')
      .eq('id', 1)
      .single();

    if (error) throw error;
    return data || {
      numero_orange: '66987175',
      logo_url: '/logo.png',
      titre: 'BIENVENUE SUR FASOTICKET',
      slogan: 'La meilleure plateforme de billetterie en ligne'
    };
  }, { useCache: true, cacheKey: 'config_paiement', cacheTtl: 300000 });
};

export const updateConfigPaiement = async (config) => {
  return executeWithRetry(async () => {
    const { error } = await supabase
      .from('config_paiement')
      .update({
        numero_orange: config.numero_orange,
        logo_url: config.logo_url,
        titre: config.titre,
        slogan: config.slogan
      })
      .eq('id', 1);

    if (error) throw error;
    invalidateCache('config_paiement');
    invalidateCache();
    return { success: true };
  });
};

// =====================================================
// THÈMES
// =====================================================

export const getAllThemes = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('themes_saisonniers')
      .select('*')
      .order('ordre', { ascending: true });

    if (error) throw error;
    return data || [];
  }, { useCache: true, cacheKey: 'all_themes', cacheTtl: 300000 });
};

export const getThemeActif = async () => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase
      .from('themes_saisonniers')
      .select('*')
      .eq('est_actif', true)
      .maybeSingle();

    if (error) throw error;
    return data;
  }, { useCache: true, cacheKey: 'theme_actif', cacheTtl: 60000 });
};

export const activerTheme = async (themeId) => {
  return executeWithRetry(async () => {
    const { error } = await supabase
      .from('themes_saisonniers')
      .update({ est_actif: true })
      .eq('id', themeId);

    if (error) throw error;
    invalidateCache('theme_actif');
    invalidateCache('all_themes');
    return { success: true };
  });
};

export const desactiverThemeActif = async () => {
  return executeWithRetry(async () => {
    const { error } = await supabase
      .from('themes_saisonniers')
      .update({ est_actif: false })
      .eq('est_actif', true);

    if (error) throw error;
    invalidateCache('theme_actif');
    return { success: true };
  });
};

// =====================================================
// PARTENAIRES
// =====================================================

export const updatePartenaireStatsApresCreation = async (organisateurId, dateEvent) => {
  return executeWithRetry(async () => {
    const { data: partenaire, error: findError } = await supabase
      .from('partenaires')
      .select('nombre_evenements, premier_evenement, dernier_evenement')
      .eq('organisateur_id', organisateurId)
      .maybeSingle();

    if (findError) throw findError;

    if (!partenaire) {
      console.log('Partenaire non trouvé pour l\'organisateur:', organisateurId);
      return { success: false, error: 'Partenaire non trouvé' };
    }

    const nouveauNombre = (partenaire.nombre_evenements || 0) + 1;
    let nouveauPremier = partenaire.premier_evenement;
    let nouveauDernier = partenaire.dernier_evenement;

    if (!nouveauPremier || new Date(dateEvent) < new Date(nouveauPremier)) {
      nouveauPremier = dateEvent;
    }

    if (!nouveauDernier || new Date(dateEvent) > new Date(nouveauDernier)) {
      nouveauDernier = dateEvent;
    }

    const { error: updateError } = await supabase
      .from('partenaires')
      .update({
        nombre_evenements: nouveauNombre,
        premier_evenement: nouveauPremier,
        dernier_evenement: nouveauDernier
      })
      .eq('organisateur_id', organisateurId);

    if (updateError) throw updateError;

    console.log(`✅ Partenaire mis à jour: ${nouveauNombre} événements`);
    return { success: true };
  });
};

export const updatePartenaireStatsApresSuppression = async (organisateurId, dateEventSupprime) => {
  return executeWithRetry(async () => {
    const { data: eventsRestants, error: eventsError } = await supabase
      .from('evenements')
      .select('date_event')
      .eq('organisateur_id', organisateurId)
      .eq('est_actif', true);

    if (eventsError) throw eventsError;

    const { data: partenaire, error: findError } = await supabase
      .from('partenaires')
      .select('id, nombre_evenements')
      .eq('organisateur_id', organisateurId)
      .maybeSingle();

    if (findError) throw findError;

    if (!partenaire) {
      return { success: false, error: 'Partenaire non trouvé' };
    }

    let nouveauPremier = null;
    let nouveauDernier = null;

    if (eventsRestants && eventsRestants.length > 0) {
      const dates = eventsRestants.map(e => new Date(e.date_event));
      nouveauPremier = new Date(Math.min(...dates)).toISOString();
      nouveauDernier = new Date(Math.max(...dates)).toISOString();
    }

    const { error: updateError } = await supabase
      .from('partenaires')
      .update({
        premier_evenement: nouveauPremier,
        dernier_evenement: nouveauDernier
      })
      .eq('organisateur_id', organisateurId);

    if (updateError) throw updateError;

    console.log(`✅ Partenaire mis à jour après suppression`);
    return { success: true };
  });
};

// =====================================================
// PROMOTIONS
// =====================================================

export const createPromotion = async ({
  evenement_id,
  organisateur_id,
  type,
  valeur,
  date_debut,
  date_fin,
  quantite_max,
  code_promo,
  description,
  ticket_type_id
}) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('create_promotion', {
      p_evenement_id: evenement_id,
      p_organisateur_id: organisateur_id,
      p_type: type,
      p_valeur: valeur,
      p_date_debut: date_debut,
      p_date_fin: date_fin,
      p_quantite_max: quantite_max,
      p_code_promo: code_promo,
      p_description: description,
      p_ticket_type_id: ticket_type_id
    });

    if (error) throw error;
    return data;
  });
};

export const checkPromoCode = async (code, evenementId, ticketTypeId, prixOriginal) => {
  return executeWithRetry(async () => {
    const { data, error } = await supabase.rpc('check_promo_code', {
      p_code: code,
      p_evenement_id: evenementId,
      p_ticket_type_id: ticketTypeId,
      p_prix_original: prixOriginal
    });

    if (error) throw error;
    return data;
  });
};

// =====================================================
// EXPORT PAR DÉFAUT
// =====================================================

export default {
  supabase,
  executeWithRetry,
  invalidateCache,
  getServerTime,
  getServerTimeUTC,
  verifierPaiementOrganisateur,
  isCompteExpire,
  getPlanActuel,
  verifierLimite,
  getNombreEvenementsActifs,
  getNombreAgentsActifs,
  getNombreCodesGeneres,
  getPlansForPaiement,
  getAllPlans,
  getConfigPaiement,
  updateConfigPaiement,
  getAllThemes,
  getThemeActif,
  activerTheme,
  desactiverThemeActif,
  disableExpiredCodes,
  redeemCode,
  markTicketAsDownloaded,
  scanTicket,
  creerCompteReservation,
  connecterClientReservation,
  getClientProfile,
  creerReservation,
  creerReservationsMultiples,
  getReservationsClient,
  getReservationsOrganisateur,
  acheterDepuisReservation,
  peutReserver,
  annulerReservationsExpirees,
  expirerReservationsAutomatiquement,
  nettoyerComptesApresEvenement,
  nettoyerTousComptesExpires,
  isTransportActive,
  getTransportConfig,
  updatePartenaireStatsApresCreation,
  updatePartenaireStatsApresSuppression,
  createPromotion,
  checkPromoCode,
  calculerProrataUpgrade,
  reactiverCompteOrganisateur
};