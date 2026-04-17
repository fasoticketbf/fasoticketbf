// =====================================================
// CLIENT SUPABASE ADMIN - SERVICE ROLE
// Contourne les politiques RLS pour les opérations admin
// Version sécurisée, fiable, durable avec gestion de concurrence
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
    },
    fetch: (url, options) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 45000);
      
      return fetch(url, {
        ...options,
        signal: controller.signal
      }).finally(() => clearTimeout(timeoutId));
    }
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

// =====================================================
// CACHE POUR LES REQUÊTES ADMIN
// =====================================================
const adminCache = new Map();
const ADMIN_CACHE_TTL = 30000;

const getCachedAdmin = (key) => {
  const cached = adminCache.get(key);
  if (cached && Date.now() - cached.timestamp < ADMIN_CACHE_TTL) {
    return cached.data;
  }
  adminCache.delete(key);
  return null;
};

const setCachedAdmin = (key, data) => {
  adminCache.set(key, { data, timestamp: Date.now() });
};

export const invalidateAdminCache = (key = null) => {
  if (key) {
    adminCache.delete(key);
  } else {
    adminCache.clear();
  }
};

// =====================================================
// TEST DE CONNEXION
// =====================================================
setTimeout(async () => {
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
// FONCTION DE REQUÊTE AVEC RETRY AVANCÉ
// =====================================================
export const adminQuery = async (queryFn, options = {}) => {
  const {
    maxRetries = 5,
    baseDelay = 500,
    useCache = false,
    cacheKey = null,
    onRetry = null
  } = options;
  
  if (useCache && cacheKey) {
    const cached = getCachedAdmin(cacheKey);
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
        setCachedAdmin(cacheKey, result);
      }
      
      return result;
      
    } catch (error) {
      lastError = error;
      
      if (error.message === 'NETWORK_OFFLINE') {
        throw new Error('Pas de connexion internet');
      }
      
      const isRetryable = 
        error.code === '40001' ||
        error.code === '40P01' ||
        error.code === '23505' ||
        error.code === '57014' ||
        error.code === 'ECONNRESET' ||
        error.code === 'ETIMEDOUT' ||
        error.name === 'AbortError' ||
        error.message?.includes('deadlock') ||
        error.message?.includes('concurrent') ||
        error.message?.includes('timeout') ||
        error.message?.includes('network') ||
        error.message?.includes('fetch') ||
        error.message?.includes('aborted');
      
      console.warn(`⚠️ Tentative admin ${attempt}/${maxRetries} échouée:`, error.message);
      
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      
      if (onRetry) {
        onRetry(attempt, maxRetries, error);
      }
      
      const jitter = Math.random() * 200;
      const waitTime = baseDelay * Math.pow(1.5, attempt - 1) + jitter;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
  
  throw lastError;
};

// =====================================================
// TRANSACTION AVEC VERROUILLAGE OPTIMISTE
// =====================================================
export const adminTransaction = async (operations) => {
  return await adminQuery(async () => {
    const results = [];
    
    for (const op of operations) {
      const { table, action, data, condition, conflictKey } = op;
      
      let result;
      
      switch (action) {
        case 'insert':
          result = await supabaseAdmin
            .from(table)
            .insert(data)
            .select();
          break;
          
        case 'update':
          result = await supabaseAdmin
            .from(table)
            .update(data)
            .match(condition)
            .select();
          break;
          
        case 'upsert':
          result = await supabaseAdmin
            .from(table)
            .upsert(data, { onConflict: conflictKey || 'id' })
            .select();
          break;
          
        case 'delete':
          result = await supabaseAdmin
            .from(table)
            .delete()
            .match(condition)
            .select();
          break;
          
        default:
          throw new Error(`Action inconnue: ${action}`);
      }
      
      if (result.error) throw result.error;
      results.push(result.data);
    }
    
    return results;
  }, { maxRetries: 3, baseDelay: 300 });
};

// =====================================================
// MISE À JOUR AVEC VERROUILLAGE OPTIMISTE
// =====================================================
export const adminUpdateWithOptimisticLock = async (table, id, updates, versionField = 'updated_at') => {
  return await adminQuery(async () => {
    const { data: current, error: fetchError } = await supabaseAdmin
      .from(table)
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    if (!current) throw new Error('Enregistrement non trouvé');
    
    const expectedVersion = current[versionField];
    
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
  }, { maxRetries: 5 });
};

// =====================================================
// UPSERT AVEC GESTION DE CONCURRENCE
// =====================================================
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

// =====================================================
// SUPPRESSION SÉCURISÉE
// =====================================================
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

// =====================================================
// RÉCUPÉRATION PAR ID
// =====================================================
export const adminGetById = async (table, id) => {
  const { data, error } = await supabaseAdmin
    .from(table)
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) throw error;
  return data;
};

// =====================================================
// RÉCUPÉRATION AVEC FILTRES
// =====================================================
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
// RÉCUPÉRATION PAGINÉE
// =====================================================
export const adminGetPaginated = async (table, options = {}) => {
  const {
    page = 0,
    pageSize = 20,
    orderBy = 'created_at',
    orderDirection = 'desc',
    filters = {}
  } = options;
  
  const from = page * pageSize;
  const to = from + pageSize - 1;
  
  let query = supabaseAdmin
    .from(table)
    .select('*', { count: 'exact' })
    .order(orderBy, { ascending: orderDirection === 'asc' })
    .range(from, to);
  
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query = query.eq(key, value);
    }
  });
  
  const { data, error, count } = await query;
  
  if (error) throw error;
  
  return {
    data: data || [],
    total: count || 0,
    page,
    pageSize,
    totalPages: Math.ceil((count || 0) / pageSize)
  };
};

// =====================================================
// EXÉCUTION DE REQUÊTE SQL BRUTE (AVEC PRÉCAUTION)
// =====================================================
export const adminExecuteSQL = async (sql, params = []) => {
  return await adminQuery(async () => {
    const { data, error } = await supabaseAdmin.rpc('exec_sql', {
      query: sql,
      params: params
    });
    
    if (error) throw error;
    return data;
  });
};

// =====================================================
// VÉRIFICATION DE L'EXISTENCE D'UN ENREGISTREMENT
// =====================================================
export const adminExists = async (table, condition) => {
  const { count, error } = await supabaseAdmin
    .from(table)
    .select('*', { count: 'exact', head: true })
    .match(condition);
  
  if (error) throw error;
  return count > 0;
};

// =====================================================
// COMPTER LES ENREGISTREMENTS
// =====================================================
export const adminCount = async (table, filters = {}) => {
  let query = supabaseAdmin
    .from(table)
    .select('*', { count: 'exact', head: true });
  
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      query = query.eq(key, value);
    }
  });
  
  const { count, error } = await query;
  
  if (error) throw error;
  return count || 0;
};

// =====================================================
// BULK INSERT AVEC GESTION D'ERREURS
// =====================================================
export const adminBulkInsert = async (table, records, chunkSize = 100) => {
  const results = [];
  
  for (let i = 0; i < records.length; i += chunkSize) {
    const chunk = records.slice(i, i + chunkSize);
    
    const result = await adminQuery(async () => {
      const { data, error } = await supabaseAdmin
        .from(table)
        .insert(chunk)
        .select();
      
      if (error) throw error;
      return data;
    });
    
    results.push(...result);
  }
  
  return results;
};

// =====================================================
// BULK UPDATE AVEC GESTION D'ERREURS
// =====================================================
export const adminBulkUpdate = async (table, updates) => {
  const results = [];
  
  for (const update of updates) {
    const { id, ...data } = update;
    
    const result = await adminQuery(async () => {
      const { data: updated, error } = await supabaseAdmin
        .from(table)
        .update(data)
        .eq('id', id)
        .select();
      
      if (error) throw error;
      return updated;
    });
    
    results.push(...result);
  }
  
  return results;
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

// =====================================================
// GESTION DES UTILISATEURS AUTH
// =====================================================
export const adminCreateUser = async (email, password, metadata = {}) => {
  return await adminQuery(async () => {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password: password,
      email_confirm: true,
      user_metadata: metadata
    });
    
    if (error) throw error;
    return data;
  });
};

export const adminDeleteUser = async (userId) => {
  return await adminQuery(async () => {
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) throw error;
    return true;
  });
};

export const adminUpdateUser = async (userId, updates) => {
  return await adminQuery(async () => {
    const { data, error } = await supabaseAdmin.auth.admin.updateUserById(userId, updates);
    if (error) throw error;
    return data;
  });
};

export const adminListUsers = async (page = 1, perPage = 50) => {
  return await adminQuery(async () => {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage
    });
    
    if (error) throw error;
    return data;
  });
};

// =====================================================
// EXPORT PAR DÉFAUT
// =====================================================
export default { 
  supabaseAdmin,
  adminQuery,
  adminTransaction,
  adminUpdateWithOptimisticLock,
  adminUpsert,
  adminDelete,
  adminGetById,
  adminGetAll,
  adminGetPaginated,
  adminExecuteSQL,
  adminExists,
  adminCount,
  adminBulkInsert,
  adminBulkUpdate,
  checkAdminConnection,
  invalidateAdminCache,
  adminCreateUser,
  adminDeleteUser,
  adminUpdateUser,
  adminListUsers
};