// =====================================================
// CLIENT SUPABASE ADMIN - SERVICE ROLE
// Contourne les politiques RLS pour les opérations admin
// Version sécurisée, fiable et durable
// =====================================================

import { createClient } from '@supabase/supabase-js';

// Récupération des variables d'environnement
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_KEY;

// =====================================================
// VALIDATION STRICTE
// =====================================================
if (!supabaseUrl) {
  console.error('❌ ERREUR FATALE: VITE_SUPABASE_URL non définie dans .env');
}

if (!supabaseServiceKey) {
  console.error('❌ ERREUR FATALE: VITE_SUPABASE_SERVICE_KEY non définie dans .env');
}

// Validation du format de l'URL
if (supabaseUrl) {
  try {
    new URL(supabaseUrl);
  } catch (error) {
    console.error('❌ ERREUR FATALE: VITE_SUPABASE_URL invalide:', supabaseUrl);
  }
}

// =====================================================
// CRÉATION DU CLIENT AVEC SERVICE_ROLE
// =====================================================
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false
  },
  db: {
    schema: 'public'
  },
  global: {
    headers: {
      'x-application-name': 'fasoticket-admin',
      'x-client-info': 'fasoticket-admin-service-role'
    }
  }
});

// =====================================================
// TEST SILENCIEUX DE LA CONNEXION
// =====================================================
setTimeout(async () => {
  try {
    // Essayer d'abord avec une table qui a moins de restrictions
    const { error } = await supabaseAdmin
      .from('config_paiement')
      .select('count')
      .limit(1);
    
    if (error) {
      // Si config_paiement échoue, essayer avec profiles
      const { error: error2 } = await supabaseAdmin
        .from('profiles')
        .select('count')
        .limit(1);
      
      if (error2) {
        console.warn('⚠️ supabaseAdmin limité - vérifiez les politiques RLS');
      } else {
        console.log('✅ supabaseAdmin fonctionnel (profiles)');
      }
    } else {
      console.log('✅ supabaseAdmin fonctionnel (config_paiement)');
    }
  } catch (e) {
    console.warn('⚠️ supabaseAdmin erreur:', e.message);
  }
}, 1000);

// =====================================================
// FONCTIONS UTILITAIRES ADMIN
// =====================================================

/**
 * Exécute une requête avec retry automatique en cas d'échec
 * Gère les conflits de concurrence et les deadlocks
 * 
 * @param {Function} queryFn - Fonction asynchrone exécutant la requête
 * @param {number} maxRetries - Nombre maximum de tentatives (défaut: 3)
 * @param {number} delay - Délai initial en ms (défaut: 500)
 * @returns {Promise} Résultat de la requête
 */
export const adminQuery = async (queryFn, maxRetries = 3, delay = 500) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await queryFn();
      return result;
    } catch (error) {
      lastError = error;
      console.warn(`⚠️ Tentative admin ${attempt}/${maxRetries} échouée:`, error.message);
      
      // Si ce n'est pas une erreur de concurrence ou deadlock, ne pas réessayer
      const isRetryable = error.code === '40001' || 
                          error.code === '40P01' || 
                          error.message?.includes('deadlock') ||
                          error.message?.includes('concurrent') ||
                          error.message?.includes('timeout');
      
      if (!isRetryable) {
        throw error;
      }
      
      if (attempt < maxRetries) {
        // Délai exponentiel avec jitter pour éviter les collisions
        const jitter = Math.random() * 100;
        const waitTime = delay * Math.pow(1.5, attempt - 1) + jitter;
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }
  }
  
  throw lastError;
};

/**
 * Met à jour un enregistrement avec verrouillage optimiste
 * Gère les conflits de mise à jour simultanée
 * 
 * @param {string} table - Nom de la table
 * @param {string} id - ID de l'enregistrement
 * @param {Object} updates - Données à mettre à jour
 * @param {string} versionField - Champ de version (défaut: 'updated_at')
 * @returns {Promise<Object>} Enregistrement mis à jour
 */
export const adminUpdateWithOptimisticLock = async (table, id, updates, versionField = 'updated_at') => {
  return await adminQuery(async () => {
    // Récupérer l'état actuel avec verrouillage
    const { data: current, error: fetchError } = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    if (!current) throw new Error('Enregistrement non trouvé');
    
    // Vérifier que l'enregistrement n'a pas été modifié entre-temps
    const expectedVersion = current[versionField];
    
    // Effectuer la mise à jour avec vérification de version
    const { data, error: updateError } = await supabaseAdmin
      .from(table)
      .update({
        ...updates,
        [versionField]: new Date().toISOString()
      })
      .eq('id', id)
      .eq(versionField, expectedVersion)
      .select()
      .single();
    
    if (updateError) throw updateError;
    
    return data;
  });
};

/**
 * Insère ou met à jour (upsert) avec gestion de concurrence
 * 
 * @param {string} table - Nom de la table
 * @param {Object|Array} data - Données à insérer/mettre à jour
 * @param {string} conflictKey - Clé de conflit (défaut: 'id')
 * @returns {Promise<Array>} Enregistrements insérés/mis à jour
 */
export const adminUpsert = async (table, data, conflictKey = 'id') => {
  return await adminQuery(async () => {
    const { data: result, error } = await supabaseAdmin
      .from(table)
      .upsert(data, { 
        onConflict: conflictKey,
        ignoreDuplicates: false 
      })
      .select();
    
    if (error) throw error;
    return result;
  });
};

/**
 * Supprime un enregistrement de manière sécurisée
 * 
 * @param {string} table - Nom de la table
 * @param {string} id - ID de l'enregistrement
 * @returns {Promise<boolean>} true si supprimé
 */
export const adminDelete = async (table, id) => {
  return await adminQuery(async () => {
    const { error } = await supabaseAdmin
      .from(table)
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return true;
  });
};

/**
 * Récupère un enregistrement par son ID
 * 
 * @param {string} table - Nom de la table
 * @param {string} id - ID de l'enregistrement
 * @returns {Promise<Object>} Enregistrement trouvé
 */
export const adminGetById = async (table, id) => {
  const { data, error } = await supabaseAdmin
    .from(table)
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) throw error;
  return data;
};

/**
 * Récupère tous les enregistrements d'une table avec filtres optionnels
 * 
 * @param {string} table - Nom de la table
 * @param {Object} filters - Filtres à appliquer
 * @returns {Promise<Array>} Liste des enregistrements
 */
export const adminGetAll = async (table, filters = {}) => {
  let query = supabaseAdmin.from(table).select('*');
  
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query = query.eq(key, value);
    }
  });
  
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
};

// =====================================================
// VÉRIFICATION DE LA CONNEXION ADMIN
// =====================================================
export const checkAdminConnection = async () => {
  try {
    const { error } = await supabaseAdmin
      .from('config_paiement')
      .select('count')
      .limit(1);
    
    if (error) {
      const { error: error2 } = await supabaseAdmin
        .from('profiles')
        .select('count')
        .limit(1);
      
      if (error2) {
        return false;
      }
    }
    
    return true;
  } catch (error) {
    console.warn('⚠️ Connexion Supabase Admin:', error.message);
    return false;
  }
};

export default { 
  supabaseAdmin, 
  adminQuery, 
  adminUpdateWithOptimisticLock, 
  adminUpsert, 
  adminDelete,
  adminGetById,
  adminGetAll,
  checkAdminConnection 
};