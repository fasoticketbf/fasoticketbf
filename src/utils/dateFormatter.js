// src/utils/dateFormatter.js
// =====================================================
// GESTION UNIVERSELLE DES FUSEAUX HORAIRES
// Adapte automatiquement les dates UTC au fuseau local
// Avec gestion robuste des erreurs et des timezones
// =====================================================

// =====================================================
// CONSTANTES ET CONFIGURATION
// =====================================================
const DEFAULT_LOCALE = 'fr-FR';
const FALLBACK_LOCALE = 'fr-FR';

// Cache pour les performances
const timezoneCache = new Map();
const formatCache = new Map();

// =====================================================
// DÉTECTION DU FUSEAU HORAIRE (AVEC CACHE)
// =====================================================
export const getUserTimeZone = () => {
  const cached = timezoneCache.get('timezone');
  if (cached) return cached;
  
  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    timezoneCache.set('timezone', timezone);
    return timezone;
  } catch (error) {
    console.error('❌ Erreur détection fuseau horaire:', error);
    return 'UTC';
  }
};

// =====================================================
// DÉTECTION DE LA LOCALE (AVEC CACHE)
// =====================================================
export const getUserLocale = () => {
  const cached = timezoneCache.get('locale');
  if (cached) return cached;
  
  try {
    const locale = navigator.language || DEFAULT_LOCALE;
    timezoneCache.set('locale', locale);
    return locale;
  } catch (error) {
    console.error('❌ Erreur détection locale:', error);
    return FALLBACK_LOCALE;
  }
};

// =====================================================
// DÉTECTION DE L'OFFSET UTC
// =====================================================
export const getUserUTCOffset = () => {
  const cached = timezoneCache.get('offset');
  if (cached) return cached;
  
  try {
    const offset = -new Date().getTimezoneOffset();
    const hours = Math.floor(Math.abs(offset) / 60);
    const minutes = Math.abs(offset) % 60;
    const sign = offset >= 0 ? '+' : '-';
    const offsetStr = `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    timezoneCache.set('offset', offsetStr);
    return offsetStr;
  } catch (error) {
    console.error('❌ Erreur calcul offset UTC:', error);
    return '+00:00';
  }
};

// =====================================================
// VALIDATION DE DATE
// =====================================================
const isValidDate = (date) => {
  if (!date) return false;
  
  try {
    const d = new Date(date);
    return !isNaN(d.getTime());
  } catch {
    return false;
  }
};

// =====================================================
// CONVERSION UTC VERS LOCAL
// =====================================================
export const utcToLocal = (utcDate) => {
  if (!utcDate) return null;
  
  try {
    if (!isValidDate(utcDate)) return null;
    const date = new Date(utcDate);
    return date;
  } catch (error) {
    console.error('❌ Erreur conversion UTC -> Local:', error);
    return null;
  }
};

// =====================================================
// FORMATAGE DE DATE AVEC OPTIONS (AVEC CACHE)
// =====================================================
export const formatLocalDate = (utcDate, options = {}) => {
  if (!utcDate) return '';
  
  try {
    if (!isValidDate(utcDate)) return '';
    
    const date = new Date(utcDate);
    const locale = getUserLocale();
    
    const defaultOptions = {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    };
    
    const cacheKey = `${utcDate}-${JSON.stringify(options)}`;
    const cached = formatCache.get(cacheKey);
    if (cached) return cached;
    
    const formatted = new Intl.DateTimeFormat(locale, { 
      ...defaultOptions, 
      ...options,
      timeZone: getUserTimeZone()
    }).format(date);
    
    // Cache limité à 100 entrées
    if (formatCache.size > 100) {
      const firstKey = formatCache.keys().next().value;
      formatCache.delete(firstKey);
    }
    formatCache.set(cacheKey, formatted);
    
    return formatted;
  } catch (error) {
    console.error('❌ Erreur formatage date:', error);
    const date = new Date(utcDate);
    return date.toLocaleString();
  }
};

// =====================================================
// FORMATAGE DATE COURTE
// =====================================================
export const formatShortDate = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    if (!isValidDate(utcDate)) return '';
    
    const date = new Date(utcDate);
    const locale = getUserLocale();
    
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: getUserTimeZone()
    }).format(date);
  } catch (error) {
    console.error('❌ Erreur formatage date courte:', error);
    const date = new Date(utcDate);
    return date.toLocaleDateString();
  }
};

// =====================================================
// FORMATAGE DATE LONGUE
// =====================================================
export const formatLongDate = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    if (!isValidDate(utcDate)) return '';
    
    const date = new Date(utcDate);
    const locale = getUserLocale();
    
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: getUserTimeZone()
    }).format(date);
  } catch (error) {
    console.error('❌ Erreur formatage date longue:', error);
    const date = new Date(utcDate);
    return date.toLocaleString();
  }
};

// =====================================================
// FORMATAGE POUR INPUT DATETIME-LOCAL
// =====================================================
export const formatForDateTimeLocal = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    if (!isValidDate(utcDate)) return '';
    
    const date = new Date(utcDate);
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  } catch (error) {
    console.error('❌ Erreur formatage pour datetime-local:', error);
    return '';
  }
};

// =====================================================
// DATE LOCALE ACTUELLE
// =====================================================
export const getLocalNow = () => {
  return new Date();
};

// =====================================================
// DATE D'EXPIRATION PAR DÉFAUT
// =====================================================
export const getDefaultExpiryDateLocal = (days = 30) => {
  try {
    const date = new Date();
    date.setDate(date.getDate() + days);
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  } catch (error) {
    console.error('❌ Erreur calcul date expiration par défaut:', error);
    return '';
  }
};

// =====================================================
// VÉRIFICATION D'EXPIRATION
// =====================================================
export const isExpired = (utcDate) => {
  if (!utcDate) return false;
  
  try {
    if (!isValidDate(utcDate)) return false;
    
    const expiryDate = new Date(utcDate);
    const now = new Date();
    
    return expiryDate < now;
  } catch (error) {
    console.error('❌ Erreur vérification expiration:', error);
    return false;
  }
};

// =====================================================
// CALCUL DU TEMPS RESTANT
// =====================================================
export const getTimeRemaining = (utcDate) => {
  if (!utcDate) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, totalMs: 0 };
  }
  
  try {
    if (!isValidDate(utcDate)) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, totalMs: 0 };
    }
    
    const expiryDate = new Date(utcDate);
    const now = new Date();
    const totalMs = expiryDate - now;
    
    if (totalMs <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, totalMs: 0 };
    }
    
    const days = Math.floor(totalMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((totalMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((totalMs % (1000 * 60)) / 1000);
    
    return { days, hours, minutes, seconds, isExpired: false, totalMs };
  } catch (error) {
    console.error('❌ Erreur calcul temps restant:', error);
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true, totalMs: 0 };
  }
};

// =====================================================
// FORMATAGE DU TEMPS RESTANT (TEXTE LISIBLE)
// =====================================================
export const formatTimeRemaining = (utcDate) => {
  const remaining = getTimeRemaining(utcDate);
  
  if (remaining.isExpired) {
    return 'Expiré';
  }
  
  if (remaining.days > 0) {
    return `${remaining.days}j ${remaining.hours}h`;
  }
  
  if (remaining.hours > 0) {
    return `${remaining.hours}h ${remaining.minutes}m`;
  }
  
  if (remaining.minutes > 0) {
    return `${remaining.minutes}m ${remaining.seconds}s`;
  }
  
  return `${remaining.seconds}s`;
};

// =====================================================
// CONVERSION LOCAL VERS UTC
// =====================================================
export const localToUTC = (localDateTimeString) => {
  if (!localDateTimeString) return null;
  
  try {
    const localDate = new Date(localDateTimeString);
    if (isNaN(localDate.getTime())) return null;
    
    return localDate.toISOString();
  } catch (error) {
    console.error('❌ Erreur conversion Local -> UTC:', error);
    return null;
  }
};

// =====================================================
// DIFFÉRENCE ENTRE HEURE LOCALE ET SERVEUR
// =====================================================
export const getTimeDifference = (serverTime) => {
  if (!serverTime) return null;
  
  try {
    const localTime = new Date();
    const serverDate = new Date(serverTime);
    
    if (isNaN(serverDate.getTime())) return null;
    
    const diffMs = localTime - serverDate;
    const diffMinutes = Math.floor(Math.abs(diffMs) / (1000 * 60));
    
    return {
      localTime,
      serverTime: serverDate,
      diffMs,
      diffMinutes,
      isLocalAhead: diffMs > 0,
      message: diffMs > 0 
        ? `Votre appareil a ${diffMinutes} min d'avance sur le serveur`
        : `Votre appareil a ${diffMinutes} min de retard sur le serveur`
    };
  } catch (error) {
    console.error('❌ Erreur calcul différence:', error);
    return null;
  }
};

// =====================================================
// COMPARAISON DE DATES (IGNORE L'HEURE)
// =====================================================
export const isSameDay = (date1, date2) => {
  if (!date1 || !date2) return false;
  
  try {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    
    if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return false;
    
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  } catch (error) {
    console.error('❌ Erreur comparaison dates:', error);
    return false;
  }
};

// =====================================================
// AJOUTER DES JOURS À UNE DATE
// =====================================================
export const addDays = (date, days) => {
  if (!date) return null;
  
  try {
    const d = new Date(date);
    if (isNaN(d.getTime())) return null;
    
    d.setDate(d.getDate() + days);
    return d;
  } catch (error) {
    console.error('❌ Erreur ajout jours:', error);
    return null;
  }
};

// =====================================================
// INVALIDER LE CACHE DE FORMATAGE
// =====================================================
export const invalidateFormatCache = () => {
  formatCache.clear();
};

// =====================================================
// NETTOYER TOUS LES CACHES
// =====================================================
export const clearAllCaches = () => {
  timezoneCache.clear();
  formatCache.clear();
};

// =====================================================
// EXPORT PAR DÉFAUT
// =====================================================
export default {
  utcToLocal,
  formatLocalDate,
  formatShortDate,
  formatLongDate,
  formatForDateTimeLocal,
  formatTimeRemaining,
  getLocalNow,
  getDefaultExpiryDateLocal,
  getUserTimeZone,
  getUserLocale,
  getUserUTCOffset,
  isExpired,
  getTimeRemaining,
  localToUTC,
  getTimeDifference,
  isSameDay,
  addDays,
  invalidateFormatCache,
  clearAllCaches
};