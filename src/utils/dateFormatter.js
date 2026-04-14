// src/utils/dateFormatter.js
// =====================================================
// GESTION UNIVERSELLE DES FUSEAUX HORAIRES
// Adapte automatiquement les dates UTC au fuseau local
// =====================================================

/**
 * Convertit une date UTC en date locale pour affichage
 * @param {string|Date} utcDate - Date en UTC
 * @returns {Date|null} - Date dans le fuseau local
 */
export const utcToLocal = (utcDate) => {
  if (!utcDate) return null;
  try {
    const date = new Date(utcDate);
    // Vérifier si la date est valide
    if (isNaN(date.getTime())) return null;
    // Le navigateur convertit automatiquement en heure locale
    return date;
  } catch (error) {
    console.error('❌ Erreur conversion UTC -> Local:', error);
    return null;
  }
};

/**
 * Formate une date pour affichage local avec options personnalisables
 * @param {string|Date} utcDate - Date en UTC
 * @param {Object} options - Options de formatage Intl
 * @returns {string} - Date formatée dans la locale de l'utilisateur
 */
export const formatLocalDate = (utcDate, options = {}) => {
  if (!utcDate) return '';
  
  try {
    const date = new Date(utcDate);
    if (isNaN(date.getTime())) return '';
    
    const defaultOptions = {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    };
    
    // Utiliser la langue du navigateur
    const locale = navigator.language || 'fr-FR';
    
    return new Intl.DateTimeFormat(locale, { ...defaultOptions, ...options }).format(date);
  } catch (error) {
    console.error('❌ Erreur formatage date:', error);
    // Fallback simple
    const date = new Date(utcDate);
    return date.toLocaleString();
  }
};

/**
 * Formate une date courte (sans heure)
 * @param {string|Date} utcDate - Date en UTC
 * @returns {string} - Date courte formatée
 */
export const formatShortDate = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    const date = new Date(utcDate);
    if (isNaN(date.getTime())) return '';
    
    const locale = navigator.language || 'fr-FR';
    
    return new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    }).format(date);
  } catch (error) {
    console.error('❌ Erreur formatage date courte:', error);
    const date = new Date(utcDate);
    return date.toLocaleDateString();
  }
};

/**
 * Formate une date avec le mois en lettres
 * @param {string|Date} utcDate - Date en UTC
 * @returns {string} - Date formatée avec mois en lettres
 */
export const formatLongDate = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    const date = new Date(utcDate);
    if (isNaN(date.getTime())) return '';
    
    const locale = navigator.language || 'fr-FR';
    
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  } catch (error) {
    console.error('❌ Erreur formatage date longue:', error);
    const date = new Date(utcDate);
    return date.toLocaleString();
  }
};

/**
 * Formate une date pour input datetime-local (toujours en local)
 * @param {string|Date} utcDate - Date en UTC
 * @returns {string} - Date formatée pour input datetime-local (YYYY-MM-DDTHH:MM)
 */
export const formatForDateTimeLocal = (utcDate) => {
  if (!utcDate) return '';
  
  try {
    const date = new Date(utcDate);
    if (isNaN(date.getTime())) return '';
    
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

/**
 * Obtient l'heure locale actuelle de l'utilisateur
 * @returns {Date} - Date locale actuelle
 */
export const getLocalNow = () => {
  return new Date();
};

/**
 * Ajoute des jours à une date et retourne au format datetime-local
 * @param {number} days - Nombre de jours à ajouter (défaut: 30)
 * @returns {string} - Date formatée pour input datetime-local
 */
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

/**
 * Affiche le fuseau horaire détecté de l'utilisateur
 * @returns {string} - Nom du fuseau horaire (ex: "Africa/Ouagadougou")
 */
export const getUserTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    console.error('❌ Erreur détection fuseau horaire:', error);
    return 'Inconnu';
  }
};

/**
 * Affiche l'offset UTC de l'utilisateur
 * @returns {string} - Offset formaté (ex: "+02:00")
 */
export const getUserUTCOffset = () => {
  try {
    const offset = -new Date().getTimezoneOffset();
    const hours = Math.floor(Math.abs(offset) / 60);
    const minutes = Math.abs(offset) % 60;
    const sign = offset >= 0 ? '+' : '-';
    return `${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  } catch (error) {
    console.error('❌ Erreur calcul offset UTC:', error);
    return '';
  }
};

/**
 * Vérifie si une date est expirée (comparaison en temps réel local)
 * @param {string|Date} utcDate - Date d'expiration en UTC
 * @returns {boolean} - true si expiré
 */
export const isExpired = (utcDate) => {
  if (!utcDate) return false;
  
  try {
    const expiryDate = new Date(utcDate);
    if (isNaN(expiryDate.getTime())) return false;
    
    const now = new Date();
    return expiryDate < now;
  } catch (error) {
    console.error('❌ Erreur vérification expiration:', error);
    return false;
  }
};

/**
 * Calcule le temps restant avant expiration
 * @param {string|Date} utcDate - Date d'expiration en UTC
 * @returns {Object} - { days, hours, minutes, isExpired, totalMs }
 */
export const getTimeRemaining = (utcDate) => {
  if (!utcDate) {
    return { days: 0, hours: 0, minutes: 0, isExpired: true, totalMs: 0 };
  }
  
  try {
    const expiryDate = new Date(utcDate);
    if (isNaN(expiryDate.getTime())) {
      return { days: 0, hours: 0, minutes: 0, isExpired: true, totalMs: 0 };
    }
    
    const now = new Date();
    const totalMs = expiryDate - now;
    
    if (totalMs <= 0) {
      return { days: 0, hours: 0, minutes: 0, isExpired: true, totalMs: 0 };
    }
    
    const days = Math.floor(totalMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((totalMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
    
    return { days, hours, minutes, isExpired: false, totalMs };
  } catch (error) {
    console.error('❌ Erreur calcul temps restant:', error);
    return { days: 0, hours: 0, minutes: 0, isExpired: true, totalMs: 0 };
  }
};

/**
 * Convertit une date locale en UTC pour envoi à la base de données
 * @param {string} localDateTimeString - Date locale au format YYYY-MM-DDTHH:MM
 * @returns {string} - Date ISO en UTC
 */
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

/**
 * Obtient la différence entre l'heure locale et l'heure serveur (pour debug)
 * @param {Date} serverTime - Heure serveur reçue
 * @returns {Object} - Informations de décalage
 */
export const getTimeDifference = (serverTime) => {
  if (!serverTime) return null;
  
  try {
    const localTime = new Date();
    const serverDate = new Date(serverTime);
    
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

// Export par défaut de toutes les fonctions
export default {
  utcToLocal,
  formatLocalDate,
  formatShortDate,
  formatLongDate,
  formatForDateTimeLocal,
  getLocalNow,
  getDefaultExpiryDateLocal,
  getUserTimeZone,
  getUserUTCOffset,
  isExpired,
  getTimeRemaining,
  localToUTC,
  getTimeDifference
};