import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// =====================================================
// VALIDATION DES VARIABLES D'ENVIRONNEMENT
// =====================================================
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
// CONFIGURATION DU CLIENT SUPABASE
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
    }
  }
})

// =====================================================
// RÉCUPÉRATION DE L'HEURE SERVEUR (UTC UNIVERSELLE)
// =====================================================
export const getServerTime = async () => {
  try {
    const { data, error } = await supabase.rpc('get_server_time')
    if (error) throw error
    return new Date(data)
  } catch (error) {
    console.error('❌ Erreur récupération heure serveur:', error)
    console.warn('⚠️ Utilisation de l\'heure locale comme fallback')
    return new Date()
  }
}

export const getServerTimeUTC = async () => {
  try {
    const { data, error } = await supabase.rpc('get_server_time')
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur récupération heure serveur UTC:', error)
    return new Date().toISOString()
  }
}

// =====================================================
// FONCTIONS RPC - SYSTÈME D'ABONNEMENT
// =====================================================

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
  try {
    const { data, error } = await supabase.rpc('verifier_paiement_organisateur', {
      p_transaction_id: transaction_id,
      p_numero_depot: numero_depot,
      p_tarif_id: tarif_id,
      p_email_organisateur: email,
      p_nom_structure: nom_structure,
      p_telephone: telephone,
      p_numero_paiement: numero_paiement,
      p_nom_paiement: nom_paiement
    })

    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur vérification paiement:', error)
    return { success: false, message: error.message }
  }
}

export const isCompteExpire = async (organisateurId) => {
  try {
    const { data, error } = await supabase.rpc('is_compte_expire', {
      p_organisateur_id: organisateurId
    })

    if (error) throw error
    return data || false
  } catch (error) {
    console.error('❌ Erreur vérification expiration:', error)
    return true
  }
}

// =====================================================
// FONCTIONS POUR LES CODES
// =====================================================

export const disableExpiredCodes = async () => {
  try {
    const { data, error } = await supabase.rpc('disable_expired_codes')
    if (error) throw error
    return data || 0
  } catch (error) {
    console.error('❌ Erreur désactivation codes expirés:', error)
    return 0
  }
}

export const redeemCode = async (code) => {
  try {
    await disableExpiredCodes()
    
    const { data, error } = await supabase.rpc('redeem_code', {
      p_code: code.trim().toUpperCase()
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur redeem code:', error)
    return { success: false, error: error.message }
  }
}

export const markTicketAsDownloaded = async (ticketId) => {
  try {
    const { data, error } = await supabase.rpc('mark_ticket_downloaded', {
      p_ticket_id: ticketId
    })
    
    if (error) throw error
    return data || { success: false }
  } catch (error) {
    console.error('❌ Erreur marquage ticket téléchargé:', error)
    return { success: false, error: error.message }
  }
}

// =====================================================
// FONCTIONS POUR LE SYSTÈME DE RÉSERVATION
// =====================================================

export const creerCompteReservation = async (email, password) => {
  try {
    const { data, error } = await supabase.rpc('creer_compte_reservation', {
      p_email: email,
      p_password: password
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur création compte réservation:', error)
    return { success: false, error: error.message }
  }
}

export const connecterClientReservation = async (email, password) => {
  try {
    const { data, error } = await supabase.rpc('connecter_client_reservation', {
      p_email: email,
      p_password: password
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur connexion client réservation:', error)
    return { success: false, error: error.message }
  }
}

export const creerReservation = async (clientId, evenementId, ticketTypeId, dateLimite, quantite = 1) => {
  try {
    const { data, error } = await supabase.rpc('creer_reservation', {
      p_client_id: clientId,
      p_evenement_id: evenementId,
      p_ticket_type_id: ticketTypeId,
      p_date_limite: dateLimite,
      p_quantite: quantite
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur création réservation:', error)
    return { success: false, error: error.message }
  }
}

export const getReservationsClient = async (clientId) => {
  try {
    const { data, error } = await supabase.rpc('get_reservations_client', {
      p_client_id: clientId
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur récupération réservations client:', error)
    return { success: false, reservations: [], error: error.message }
  }
}

export const getReservationsOrganisateur = async (organisateurId) => {
  try {
    const { data, error } = await supabase.rpc('get_reservations_organisateur', {
      p_organisateur_id: organisateurId
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur récupération réservations organisateur:', error)
    return { success: false, reservations: [], error: error.message }
  }
}

export const acheterDepuisReservation = async (reservationId, transactionId, montantPaye) => {
  try {
    const { data, error } = await supabase.rpc('acheter_depuis_reservation', {
      p_reservation_id: reservationId,
      p_transaction_id: transactionId,
      p_montant_paye: montantPaye
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur achat depuis réservation:', error)
    return { success: false, error: error.message }
  }
}

export const peutReserver = async (clientId, evenementId, ticketTypeId, quantite = 1) => {
  try {
    const { data, error } = await supabase.rpc('peut_reserver', {
      p_client_id: clientId,
      p_evenement_id: evenementId,
      p_ticket_type_id: ticketTypeId,
      p_quantite: quantite
    })
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur vérification réservation:', error)
    return { peut_reserver: false, raison: error.message }
  }
}

export const annulerReservationsExpirees = async () => {
  try {
    const { data, error } = await supabase.rpc('annuler_reservations_expirees')
    
    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur annulation réservations expirées:', error)
    return { success: false, error: error.message }
  }
}

// =====================================================
// FONCTIONS POUR LE MODULE TRANSPORT
// =====================================================

/**
 * Vérifie si le module Transport est activé
 */
export const isTransportActive = async () => {
  try {
    const { data, error } = await supabase
      .from('config_transport')
      .select('est_actif')
      .eq('id', 1)
      .single()
    
    if (error) {
      if (error.code === 'PGRST116') {
        return false
      }
      throw error
    }
    
    return data?.est_actif || false
  } catch (error) {
    console.error('❌ Erreur vérification activation transport:', error)
    return false
  }
}

/**
 * Récupère la configuration complète du module Transport
 */
export const getTransportConfig = async () => {
  try {
    const { data, error } = await supabase
      .from('config_transport')
      .select('*')
      .eq('id', 1)
      .single()
    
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
        }
      }
      throw error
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
    }
  } catch (error) {
    console.error('❌ Erreur récupération config transport:', error)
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
    }
  }
}

// =====================================================
// FONCTIONS POUR LES PLANS (ABONNEMENTS)
// =====================================================

export const getPlansForPaiement = async () => {
  try {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .eq('est_actif', true)
      .eq('est_visible_paiement', true)
      .order('prix', { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('❌ Erreur chargement plans:', error);
    return [];
  }
};

export const getAllPlans = async () => {
  try {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .order('ordre', { ascending: true });

    if (error) throw error;
    return data || [];
  } catch (error) {
    console.error('❌ Erreur chargement plans:', error);
    return [];
  }
};

export const ajouterPlan = async (plan) => {
  try {
    const { data, error } = await supabase
      .from('plans')
      .insert({
        nom: plan.nom,
        prix: plan.prix,
        duree_jours: plan.duree_jours,
        ordre: plan.ordre || 0,
        est_actif: plan.est_actif !== undefined ? plan.est_actif : true,
        est_visible_paiement: plan.est_visible_paiement !== undefined ? plan.est_visible_paiement : true,
        visible_a_la_une: plan.visible_a_la_une !== undefined ? plan.visible_a_la_une : false,
        visible_a_la_boutique: plan.visible_a_la_boutique !== undefined ? plan.visible_a_la_boutique : true,
        evenements_max: plan.evenements_max || 2,
        agents_max: plan.agents_max || 2,
        codes_max: plan.codes_max || 5,
        type_simple: plan.type_simple || true,
        type_vip: plan.type_vip || true,
        type_vvip: plan.type_vvip || false,
        type_stand: plan.type_stand || false,
        type_salon: plan.type_salon || false,
        type_personnalise: plan.type_personnalise || false,
        peut_creer_code_promo: plan.peut_creer_code_promo || false,
        peut_modifier_evenement: plan.peut_modifier_evenement || false,
        statistiques_avancees: plan.statistiques_avancees || false,
        export_avance: plan.export_avance || false,
        gps_bus: plan.gps_bus || false,
        communication_interne: plan.communication_interne || false,
        marketing: plan.marketing || false
      })
      .select()
      .single();

    if (error) throw error;
    return { success: true, data };
  } catch (error) {
    console.error('❌ Erreur ajout plan:', error);
    return { success: false, error: error.message };
  }
};

export const modifierPlan = async (id, plan) => {
  try {
    const { error } = await supabase
      .from('plans')
      .update({
        nom: plan.nom,
        prix: plan.prix,
        duree_jours: plan.duree_jours,
        ordre: plan.ordre,
        est_actif: plan.est_actif,
        est_visible_paiement: plan.est_visible_paiement,
        visible_a_la_une: plan.visible_a_la_une,
        visible_a_la_boutique: plan.visible_a_la_boutique,
        evenements_max: plan.evenements_max,
        agents_max: plan.agents_max,
        codes_max: plan.codes_max,
        type_simple: plan.type_simple,
        type_vip: plan.type_vip,
        type_vvip: plan.type_vvip,
        type_stand: plan.type_stand,
        type_salon: plan.type_salon,
        type_personnalise: plan.type_personnalise,
        peut_creer_code_promo: plan.peut_creer_code_promo,
        peut_modifier_evenement: plan.peut_modifier_evenement,
        statistiques_avancees: plan.statistiques_avancees,
        export_avance: plan.export_avance,
        gps_bus: plan.gps_bus,
        communication_interne: plan.communication_interne,
        marketing: plan.marketing,
        updated_at: new Date().toISOString()
      })
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error('❌ Erreur modification plan:', error);
    return { success: false, error: error.message };
  }
};

export const supprimerPlan = async (id) => {
  try {
    await supabase
      .from('profiles')
      .update({ plan_id: null })
      .eq('plan_id', id);

    const { error } = await supabase
      .from('plans')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error('❌ Erreur suppression plan:', error);
    return { success: false, error: error.message };
  }
};

// =====================================================
// RÉCUPÉRATION DU PLAN ACTUEL
// =====================================================
export const getPlanActuel = async (organisateurId) => {
  try {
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

  } catch (error) {
    console.error('❌ Erreur getPlanActuel:', error);
    return {
      plan_id: null,
      plan: 'basique',
      nom: 'Basique',
      date_expiration: null,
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
};

// =====================================================
// FONCTIONS POUR LA GESTION DES PLANS ET UPGRADE
// =====================================================

export const calculerProrataUpgrade = async (organisateurId, nouveauPlanId) => {
  try {
    const { data, error } = await supabase.rpc('calculer_prorata_upgrade', {
      p_organisateur_id: organisateurId,
      p_nouveau_plan_id: nouveauPlanId
    });
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('❌ Erreur calcul prorata:', error);
    return { success: false, error: error.message };
  }
};

export const upgradePlanOrganisateur = async (organisateurId, nouveauPlanId, transactionId, montantPaye) => {
  try {
    const { data, error } = await supabase.rpc('upgrade_plan_organisateur', {
      p_organisateur_id: organisateurId,
      p_nouveau_plan_id: nouveauPlanId,
      p_transaction_id: transactionId,
      p_montant_paye: montantPaye
    });
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('❌ Erreur upgrade plan:', error);
    return { success: false, error: error.message };
  }
};

export const reactiverCompteOrganisateur = async (email, planId, transactionId, montantPaye) => {
  try {
    const { data, error } = await supabase.rpc('reactiver_compte_organisateur', {
      p_email: email,
      p_plan_id: planId,
      p_transaction_id: transactionId,
      p_montant_paye: montantPaye
    });
    
    if (error) throw error;
    return data;
  } catch (error) {
    console.error('❌ Erreur réactivation:', error);
    return { success: false, error: error.message };
  }
};

// =====================================================
// FONCTIONS POUR LES LIMITES
// =====================================================

export const verifierLimite = async (organisateurId, type) => {
  try {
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
  } catch (error) {
    console.error(`❌ Erreur verifierLimite (${type}):`, error);
    return { est_dans_limite: true, actuel: 0, max: 0 };
  }
};

export const getNombreEvenementsActifs = async (organisateurId) => {
  try {
    const { count, error } = await supabase
      .from('evenements')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId)
      .eq('est_actif', true);
    
    if (error) throw error;
    return count || 0;
  } catch (error) {
    console.error('❌ Erreur getNombreEvenementsActifs:', error);
    return 0;
  }
};

export const getNombreAgentsActifs = async (organisateurId) => {
  try {
    const { count, error } = await supabase
      .from('agents')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId)
      .eq('est_actif', true);
    
    if (error) throw error;
    return count || 0;
  } catch (error) {
    console.error('❌ Erreur getNombreAgentsActifs:', error);
    return 0;
  }
};

export const getNombreCodesGeneres = async (organisateurId) => {
  try {
    const { count, error } = await supabase
      .from('codes')
      .select('*', { count: 'exact', head: true })
      .eq('organisateur_id', organisateurId);
    
    if (error) throw error;
    return count || 0;
  } catch (error) {
    console.error('❌ Erreur getNombreCodesGeneres:', error);
    return 0;
  }
};

// =====================================================
// FONCTIONS POUR LA CONFIGURATION PAIEMENT
// =====================================================

export const getConfigPaiement = async () => {
  try {
    const { data, error } = await supabase
      .from('config_paiement')
      .select('*')
      .eq('id', 1)
      .single()

    if (error) throw error
    return data || {
      numero_orange: '66987175',
      logo_url: '/logo.png',
      titre: 'BIENVENUE SUR FASOTICKET',
      slogan: 'La meilleure plateforme de billetterie en ligne'
    }
  } catch (error) {
    console.error('❌ Erreur chargement config paiement:', error)
    return {
      numero_orange: '66987175',
      logo_url: '/logo.png',
      titre: 'BIENVENUE SUR FASOTICKET',
      slogan: 'La meilleure plateforme de billetterie en ligne'
    }
  }
}

export const updateConfigPaiement = async (config) => {
  try {
    const { error } = await supabase
      .from('config_paiement')
      .update({
        numero_orange: config.numero_orange,
        logo_url: config.logo_url,
        titre: config.titre,
        slogan: config.slogan,
        updated_at: new Date().toISOString()
      })
      .eq('id', 1)

    if (error) throw error
    return { success: true }
  } catch (error) {
    console.error('❌ Erreur mise à jour config paiement:', error)
    return { success: false, error: error.message }
  }
}

// =====================================================
// FONCTIONS POUR LES THÈMES SAISONNIERS
// =====================================================

export const getAllThemes = async () => {
  try {
    const { data, error } = await supabase
      .from('themes_saisonniers')
      .select('*')
      .order('ordre', { ascending: true })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error('❌ Erreur chargement thèmes:', error)
    return []
  }
}

export const getThemeActif = async () => {
  try {
    const { data, error } = await supabase
      .from('themes_saisonniers')
      .select('*')
      .eq('est_actif', true)
      .maybeSingle()

    if (error) throw error
    return data
  } catch (error) {
    console.error('❌ Erreur chargement thème actif:', error)
    return null
  }
}

export const activerTheme = async (themeId) => {
  try {
    const { error } = await supabase
      .from('themes_saisonniers')
      .update({ est_actif: true, updated_at: new Date().toISOString() })
      .eq('id', themeId)

    if (error) throw error
    return { success: true }
  } catch (error) {
    console.error('❌ Erreur activation thème:', error)
    return { success: false, error: error.message }
  }
}

export const desactiverThemeActif = async () => {
  try {
    const { error } = await supabase
      .from('themes_saisonniers')
      .update({ est_actif: false, updated_at: new Date().toISOString() })
      .eq('est_actif', true)

    if (error) throw error
    return { success: true }
  } catch (error) {
    console.error('❌ Erreur désactivation thème:', error)
    return { success: false, error: error.message }
  }
}

// =====================================================
// FONCTIONS POUR LES PARTENAIRES
// =====================================================

export const updatePartenaireStatsApresCreation = async (organisateurId, dateEvent) => {
  try {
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
        dernier_evenement: nouveauDernier,
        updated_at: new Date().toISOString()
      })
      .eq('organisateur_id', organisateurId);

    if (updateError) throw updateError;

    console.log(`✅ Partenaire mis à jour: ${nouveauNombre} événements`);
    return { success: true };

  } catch (error) {
    console.error('❌ Erreur updatePartenaireStatsApresCreation:', error);
    return { success: false, error: error.message };
  }
};

export const updatePartenaireStatsApresSuppression = async (organisateurId, dateEventSupprime) => {
  try {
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
        dernier_evenement: nouveauDernier,
        updated_at: new Date().toISOString()
      })
      .eq('organisateur_id', organisateurId);

    if (updateError) throw updateError;

    console.log(`✅ Partenaire mis à jour après suppression`);
    return { success: true };

  } catch (error) {
    console.error('❌ Erreur updatePartenaireStatsApresSuppression:', error);
    return { success: false, error: error.message };
  }
};

export const creerPartenaire = async (organisateurId, nomStructure, email, telephone) => {
  try {
    const { data: existing, error: checkError } = await supabase
      .from('partenaires')
      .select('id')
      .eq('organisateur_id', organisateurId)
      .maybeSingle();

    if (checkError) throw checkError;

    if (existing) {
      console.log('Partenaire déjà existant');
      return { success: true };
    }

    const { error: insertError } = await supabase
      .from('partenaires')
      .insert({
        organisateur_id: organisateurId,
        nom_structure: nomStructure,
        nombre_evenements: 0,
        premier_evenement: null,
        dernier_evenement: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

    if (insertError) throw insertError;

    console.log('✅ Partenaire créé:', nomStructure);
    return { success: true };

  } catch (error) {
    console.error('❌ Erreur creerPartenaire:', error);
    return { success: false, error: error.message };
  }
};

export const supprimerPartenaire = async (organisateurId) => {
  try {
    console.log('Partenaire conservé pour historique:', organisateurId);
    return { success: true };
  } catch (error) {
    console.error('❌ Erreur supprimerPartenaire:', error);
    return { success: false, error: error.message };
  }
};

// =====================================================
// FONCTIONS DE VÉRIFICATION DE CONNEXION
// =====================================================
export const checkSupabaseConnection = async (retries = 2, delay = 500) => {
  for (let i = 0; i < retries; i++) {
    try {
      const { data, error } = await supabase.from('profiles').select('count').limit(1)
      if (!error) {
        console.log('✅ Connexion Supabase OK')
        return true
      }
    } catch (error) {
      console.warn(`Tentative ${i + 1}/${retries} échouée:`, error.message)
      if (i < retries - 1) await new Promise(r => setTimeout(r, delay))
    }
  }
  console.error('❌ Connexion Supabase échouée après plusieurs tentatives')
  return false
}

export const handleSupabaseError = async (error, context = '', retryFn = null, retryCount = 0, maxRetries = 2) => {
  console.error(`❌ Supabase Error (${context}):`, error)
  
  if (error?.message?.includes('Failed to fetch') || 
      error?.message?.includes('NetworkError') ||
      error?.message?.includes('timeout')) {
    
    if (retryFn && retryCount < maxRetries) {
      console.log(`🔄 Tentative de reconnection ${retryCount + 1}/${maxRetries}...`)
      const delay = 500 * Math.min(Math.pow(1.5, retryCount), 5)
      await new Promise(r => setTimeout(r, delay))
      return await retryFn(retryCount + 1)
    }
    return { 
      data: null, 
      error, 
      message: 'Erreur de connexion réseau. Vérifiez votre connexion internet.',
      willRetry: false 
    }
  }
  
  if (error?.code) {
    switch (error.code) {
      case 'PGRST116':
        return { data: null, error: null, message: 'Aucune donnée trouvée' }
      case '23505':
        return { data: null, error, message: 'Conflit: Cette ressource existe déjà' }
      case '42501':
        return { data: null, error, message: 'Permission refusée' }
      case '42P01':
        return { data: null, error, message: 'Table introuvable' }
      case '42703':
        return { data: null, error, message: 'Colonne introuvable' }
      case '23503':
        return { data: null, error, message: 'Violation de clé étrangère' }
      case '40001':
        return { data: null, error, message: 'Conflit de transaction, veuillez réessayer' }
      default:
        break
    }
  }
  
  if (error?.message?.includes('JWT') || error?.message?.includes('token')) {
    return { data: null, error, message: 'Session expirée, veuillez vous reconnecter' }
  }
  
  return { data: null, error, message: error?.message || 'Erreur inconnue' }
}

// =====================================================
// CACHE AVEC TTL COURT
// =====================================================
const queryCache = new Map()
const CACHE_TTL = 2 * 60 * 1000

export const cachedQuery = async (key, queryFn, ttl = CACHE_TTL) => {
  const cached = queryCache.get(key)
  if (cached && Date.now() - cached.timestamp < ttl) {
    return cached.data
  }
  
  const data = await queryFn()
  queryCache.set(key, { data, timestamp: Date.now() })
  return data
}

export const invalidateCache = (key = null) => {
  if (key) {
    queryCache.delete(key)
  } else {
    queryCache.clear()
  }
}

const pendingPromises = new Map()

export const debouncedQuery = async (key, queryFn, timeout = 300) => {
  if (pendingPromises.has(key)) {
    return pendingPromises.get(key)
  }
  
  const promise = new Promise(async (resolve, reject) => {
    try {
      const result = await queryFn()
      resolve(result)
    } catch (error) {
      reject(error)
    } finally {
      setTimeout(() => {
        pendingPromises.delete(key)
      }, timeout)
    }
  })
  
  pendingPromises.set(key, promise)
  return promise
}

export default {
  supabase,
  getServerTime,
  getServerTimeUTC,
  checkSupabaseConnection,
  handleSupabaseError,
  verifierPaiementOrganisateur,
  isCompteExpire,
  getPlanActuel,
  verifierLimite,
  getNombreEvenementsActifs,
  getNombreAgentsActifs,
  getNombreCodesGeneres,
  getPlansForPaiement,
  getAllPlans,
  ajouterPlan,
  modifierPlan,
  supprimerPlan,
  getConfigPaiement,
  updateConfigPaiement,
  getAllThemes,
  getThemeActif,
  activerTheme,
  desactiverThemeActif,
  cachedQuery,
  invalidateCache,
  debouncedQuery,
  creerPartenaire,
  updatePartenaireStatsApresCreation,
  updatePartenaireStatsApresSuppression,
  supprimerPartenaire,
  calculerProrataUpgrade,
  upgradePlanOrganisateur,
  reactiverCompteOrganisateur,
  disableExpiredCodes,
  redeemCode,
  markTicketAsDownloaded,
  // Réservations
  creerCompteReservation,
  connecterClientReservation,
  creerReservation,
  getReservationsClient,
  getReservationsOrganisateur,
  acheterDepuisReservation,
  peutReserver,
  annulerReservationsExpirees,
  // Transport
  isTransportActive,
  getTransportConfig
}