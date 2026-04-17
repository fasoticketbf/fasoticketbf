import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Loader, Upload, Copy, Check, Users, Sparkles, Award, Ticket, Calendar, Clock, AlertCircle, Trash2, Download, RefreshCw, Search, Code, Lock, Crown, Shield, WifiOff } from 'lucide-react';
import { supabase, executeWithRetry, invalidateCache, verifierLimite, getNombreCodesGeneres } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  formatLocalDate, 
  formatForDateTimeLocal, 
  getDefaultExpiryDateLocal,
  getUserTimeZone,
  getUserUTCOffset,
  isExpired,
  localToUTC
} from '../utils/dateFormatter';
import toast from 'react-hot-toast';

// =====================================================
// COMPRESSION D'IMAGE AVEC GESTION D'ERREURS ROBUSTE
// =====================================================
const compressImage = async (file, maxSizeMB = 1) => {
  return new Promise((resolve, reject) => {
    try {
      // Validation initiale
      if (!file || !(file instanceof File)) {
        reject(new Error('Fichier invalide'));
        return;
      }

      if (file.size <= maxSizeMB * 1024 * 1024) {
        resolve(file);
        return;
      }

      const reader = new FileReader();
      
      // Timeout de sécurité pour éviter blocage indéfini
      const timeout = setTimeout(() => {
        reader.abort();
        reject(new Error('Timeout lors de la lecture du fichier'));
      }, 30000);

      reader.onload = (event) => {
        clearTimeout(timeout);
        
        if (!event.target?.result) {
          reject(new Error('Erreur de lecture du fichier'));
          return;
        }

        const img = new Image();
        
        const imgTimeout = setTimeout(() => {
          img.src = '';
          reject(new Error('Timeout lors du chargement de l\'image'));
        }, 30000);

        img.onload = () => {
          clearTimeout(imgTimeout);
          
          try {
            const canvas = document.createElement('canvas');
            let width = img.width;
            let height = img.height;
            
            // Validation des dimensions
            if (width === 0 || height === 0) {
              reject(new Error('Image corrompue ou invalide'));
              return;
            }
            
            const ratio = Math.sqrt((maxSizeMB * 1024 * 1024) / file.size);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
            
            // Dimensions minimales
            width = Math.max(width, 100);
            height = Math.max(height, 100);
            
            canvas.width = width;
            canvas.height = height;
            
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Impossible de créer le contexte canvas'));
              return;
            }
            
            ctx.drawImage(img, 0, 0, width, height);
            
            let quality = 0.9;
            const maxAttempts = 10;
            let attempts = 0;
            
            const compress = () => {
              attempts++;
              
              canvas.toBlob((blob) => {
                if (!blob) {
                  if (attempts >= maxAttempts) {
                    reject(new Error('Échec de la compression après plusieurs tentatives'));
                  } else {
                    quality -= 0.1;
                    canvas.toBlob(compress, file.type, quality);
                  }
                  return;
                }
                
                if (blob.size <= maxSizeMB * 1024 * 1024 || quality <= 0.1) {
                  const compressedFile = new File([blob], file.name, {
                    type: file.type,
                    lastModified: Date.now()
                  });
                  resolve(compressedFile);
                } else {
                  quality -= 0.1;
                  canvas.toBlob(compress, file.type, quality);
                }
              }, file.type, quality);
            };
            
            compress();
          } catch (error) {
            reject(error);
          }
        };
        
        img.onerror = () => {
          clearTimeout(imgTimeout);
          reject(new Error('Format d\'image non supporté ou fichier corrompu'));
        };
        
        img.src = event.target.result;
      };
      
      reader.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Erreur de lecture du fichier'));
      };
      
      reader.readAsDataURL(file);
      
    } catch (error) {
      reject(error);
    }
  });
};

// =====================================================
// GÉNÉRATION DE CODE UNIQUE AVEC VÉRIFICATION ROBUSTE
// =====================================================
const generateUniqueCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  let code = '';
  // Utilisation de crypto pour plus de sécurité si disponible
  const getRandomValue = () => {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const array = new Uint8Array(1);
      crypto.getRandomValues(array);
      return array[0] / 255;
    }
    return Math.random();
  };
  
  for (let i = 0; i < 24; i++) {
    const randomIndex = Math.floor(getRandomValue() * chars.length);
    code += chars.charAt(randomIndex);
  }
  return code;
};

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================
export default function CodeGenerator({ isOpen, onClose, organisateurId, onCodesGenerated }) {
  const { profile, plan, upgradeToPremium } = useAuth();
  
  // ========== ÉTATS ==========
  const [loading, setLoading] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [generatedCodes, setGeneratedCodes] = useState([]);
  const [existingCodes, setExistingCodes] = useState([]);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [activeTab, setActiveTab] = useState('generate');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [codesActuels, setCodesActuels] = useState(0);
  const [maxCodes, setMaxCodes] = useState(5);
  const [limiteAtteinte, setLimiteAtteinte] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  
  const [evenements, setEvenements] = useState([]);
  const [loadingEvenements, setLoadingEvenements] = useState(false);
  
  const [formData, setFormData] = useState({
    type: 'badge',
    nom: '',
    role: '',
    description: '',
    utilisateur_nom: '',
    campagne: 'custom',
    expires_at: getDefaultExpiryDateLocal(30),
    evenement_id: ''
  });
  
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  const [identiteFile, setIdentiteFile] = useState(null);
  const [identitePreview, setIdentitePreview] = useState(null);
  const [uploadingIdentite, setUploadingIdentite] = useState(false);
  
  const [validationErrors, setValidationErrors] = useState({});
  
  const [userTimeZone, setUserTimeZone] = useState('');
  const [userUTCOffset, setUserUTCOffset] = useState('');
  
  // ========== REFS ==========
  const modalRef = useRef(null);
  const generateInProgress = useRef(false);
  const mountedRef = useRef(true);
  const abortControllerRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const networkCheckIntervalRef = useRef(null);

  // =====================================================
  // INITIALISATION ET NETTOYAGE
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    setUserTimeZone(getUserTimeZone());
    setUserUTCOffset(getUserUTCOffset());
    
    // Surveillance de la connexion réseau
    const handleOffline = () => setNetworkError(true);
    const handleOnline = () => {
      setNetworkError(false);
      if (isOpen && organisateurId) {
        fetchExistingCodes();
        fetchEvenements();
      }
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
      if (networkCheckIntervalRef.current) {
        clearInterval(networkCheckIntervalRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen && organisateurId) {
      // Annuler toute requête en cours
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();
      
      fetchExistingCodes();
      fetchEvenements();
      verifierLimiteCodes();
      setFormData(prev => ({
        ...prev,
        expires_at: getDefaultExpiryDateLocal(30)
      }));
      setValidationErrors({});
      setNetworkError(!navigator.onLine);
    }
    
    return () => {
      if (abortControllerRef.current && !isOpen) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [isOpen, organisateurId, activeTab]);

  // =====================================================
  // VÉRIFICATION DES LIMITES
  // =====================================================
  const verifierLimiteCodes = async () => {
    if (!organisateurId) return;
    
    try {
      const actuel = await executeWithRetry(async () => {
        return await getNombreCodesGeneres(organisateurId);
      });
      
      if (!mountedRef.current) return;
      
      setCodesActuels(actuel);
      const max = plan?.codes_max === 999999 ? 999999 : (plan?.codes_max || 5);
      setMaxCodes(max);
      setLimiteAtteinte(actuel >= max);
    } catch (error) {
      console.error('Erreur vérification limites:', error);
    }
  };

  // =====================================================
  // GESTION DU CLIC EXTÉRIEUR
  // =====================================================
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target) && isOpen && !loading && !uploadingImage && generatedCodes.length === 0) {
        handleClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, loading, uploadingImage, generatedCodes]);

  // =====================================================
  // GESTION DU SCROLL BODY
  // =====================================================
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // =====================================================
  // CHARGEMENT DES ÉVÉNEMENTS
  // =====================================================
  const fetchEvenements = useCallback(async () => {
    if (!organisateurId) return;
    
    try {
      setLoadingEvenements(true);
      
      const now = new Date().toISOString();
      
      const result = await executeWithRetry(async () => {
        const { data, error } = await supabase
          .from('evenements')
          .select('id, nom, affiche_url')
          .eq('organisateur_id', organisateurId)
          .eq('est_actif', true)
          .gte('date_event', now)
          .order('date_event', { ascending: true });
        
        if (error) throw error;
        return data;
      });
      
      if (!mountedRef.current) return;
      
      setEvenements(result || []);
    } catch (error) {
      console.error('Erreur chargement événements:', error);
      if (error.name !== 'AbortError') {
        toast.error('Erreur lors du chargement des événements');
      }
    } finally {
      if (mountedRef.current) {
        setLoadingEvenements(false);
      }
    }
  }, [organisateurId]);

  // =====================================================
  // CHARGEMENT DES CODES EXISTANTS
  // =====================================================
  const fetchExistingCodes = useCallback(async () => {
    if (!organisateurId) return;
    
    try {
      setLoadingExisting(true);
      
      // D'abord, forcer la désactivation des codes expirés
      await executeWithRetry(async () => {
        const { error } = await supabase.rpc('disable_expired_codes');
        if (error) console.warn('Erreur désactivation codes expirés:', error);
      });
      
      const result = await executeWithRetry(async () => {
        const { data, error } = await supabase
          .from('codes')
          .select('*')
          .eq('organisateur_id', organisateurId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        return data;
      });
      
      if (!mountedRef.current) return;
      
      setExistingCodes(result || []);
      await verifierLimiteCodes();
    } catch (error) {
      console.error('Erreur chargement codes:', error);
      if (error.name !== 'AbortError') {
        toast.error('Erreur lors du chargement des codes');
      }
    } finally {
      if (mountedRef.current) {
        setLoadingExisting(false);
      }
    }
  }, [organisateurId]);

  // =====================================================
  // FERMETURE DU MODAL
  // =====================================================
  const handleClose = () => {
    if (!loading && !uploadingImage && !uploadingIdentite) {
      // Annuler les requêtes en cours
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      
      setGeneratedCodes([]);
      setImageFile(null);
      setImagePreview(null);
      setIdentiteFile(null);
      setIdentitePreview(null);
      setActiveTab('generate');
      setValidationErrors({});
      setFormData({
        type: 'badge',
        nom: '',
        role: '',
        description: '',
        utilisateur_nom: '',
        campagne: 'custom',
        expires_at: getDefaultExpiryDateLocal(30),
        evenement_id: ''
      });
      onClose();
    }
  };

  // =====================================================
  // GESTION DES UPLOADS D'IMAGES
  // =====================================================
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validation
    if (file.size > 5 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 5 Mo');
      e.target.value = '';
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez uploader une image valide');
      e.target.value = '';
      return;
    }
    
    setUploadingImage(true);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setUploadingImage(false);
    setValidationErrors(prev => ({ ...prev, image: undefined }));
  };

  const handleIdentiteUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validation
    if (file.size > 5 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 5 Mo');
      e.target.value = '';
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez uploader une image valide');
      e.target.value = '';
      return;
    }
    
    setUploadingIdentite(true);
    setIdentiteFile(file);
    setIdentitePreview(URL.createObjectURL(file));
    setUploadingIdentite(false);
    setValidationErrors(prev => ({ ...prev, identite: undefined }));
  };

  // =====================================================
  // UPLOAD VERS SUPABASE AVEC RETRY
  // =====================================================
  const uploadImage = async (file, folder) => {
    let attempts = 0;
    const maxAttempts = 3;
    
    while (attempts < maxAttempts) {
      try {
        attempts++;
        
        const compressedFile = await compressImage(file, 1);
        const fileExt = compressedFile.name.split('.').pop();
        const fileName = `code-${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `${folder}/${fileName}`;
        
        const { error: uploadError } = await supabase.storage
          .from('evenements')
          .upload(filePath, compressedFile, {
            cacheControl: '3600',
            upsert: false
          });
        
        if (uploadError) {
          if (uploadError.message?.includes('network') && attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
            continue;
          }
          throw uploadError;
        }
        
        const { data: { publicUrl } } = supabase.storage
          .from('evenements')
          .getPublicUrl(filePath);
        
        return publicUrl;
        
      } catch (error) {
        if (attempts >= maxAttempts) {
          console.error('Erreur upload image après plusieurs tentatives:', error);
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
      }
    }
    
    throw new Error('Échec de l\'upload après plusieurs tentatives');
  };

  // =====================================================
  // VALIDATION DU FORMULAIRE
  // =====================================================
  const validateForm = () => {
    const errors = {};
    
    if (!formData.nom.trim()) {
      errors.nom = 'Le nom du badge/ticket est obligatoire';
    } else if (formData.nom.trim().length < 2) {
      errors.nom = 'Le nom doit contenir au moins 2 caractères';
    } else if (formData.nom.trim().length > 100) {
      errors.nom = 'Le nom ne peut pas dépasser 100 caractères';
    }
    
    if (!formData.utilisateur_nom.trim()) {
      errors.utilisateur_nom = 'Le nom complet du bénéficiaire est obligatoire';
    } else if (formData.utilisateur_nom.trim().length < 3) {
      errors.utilisateur_nom = 'Le nom doit contenir au moins 3 caractères';
    }
    
    if (!formData.evenement_id) {
      errors.evenement_id = 'Veuillez sélectionner un événement';
    }
    
    if (!imageFile) {
      errors.image = 'L\'image du badge/ticket est obligatoire';
    }
    
    if (!identiteFile) {
      errors.identite = 'La photo de la pièce d\'identité est obligatoire';
    }
    
    if (!formData.expires_at) {
      errors.expires_at = 'La date d\'expiration est obligatoire';
    } else {
      const expiryDate = new Date(formData.expires_at);
      const now = new Date();
      
      if (isNaN(expiryDate.getTime())) {
        errors.expires_at = 'Date d\'expiration invalide';
      } else if (expiryDate <= now) {
        errors.expires_at = 'La date d\'expiration doit être dans le futur';
      } else {
        const maxDate = new Date();
        maxDate.setFullYear(maxDate.getFullYear() + 2);
        if (expiryDate > maxDate) {
          errors.expires_at = 'La date d\'expiration ne peut pas dépasser 2 ans';
        }
      }
    }
    
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // =====================================================
  // GÉNÉRATION DU CODE
  // =====================================================
  const handleGenerate = async (e) => {
    e.preventDefault();

    // Vérification réseau
    if (!navigator.onLine) {
      toast.error('Pas de connexion internet. Veuillez réessayer.');
      setNetworkError(true);
      return;
    }

    if (limiteAtteinte) {
      toast.error(`Vous avez atteint la limite de ${maxCodes === 999999 ? 'illimitée' : maxCodes} codes.`);
      setShowUpgradeModal(true);
      return;
    }

    if (!validateForm()) {
      const firstError = Object.values(validationErrors)[0];
      toast.error(firstError);
      return;
    }

    if (generateInProgress.current) {
      toast.info('Génération en cours, veuillez patienter...');
      return;
    }

    generateInProgress.current = true;
    setLoading(true);

    try {
      // Upload des images avec retry
      const [imageUrl, identiteUrl] = await Promise.all([
        uploadImage(imageFile, 'codes'),
        uploadImage(identiteFile, 'identites')
      ]);
      
      const baseUrl = window.location.origin;
      const existingCodeSet = new Set(existingCodes.map(c => c.code));
      
      let newCode;
      let attempts = 0;
      const maxAttempts = 20;
      
      do {
        newCode = generateUniqueCode();
        attempts++;
        if (attempts > maxAttempts) {
          throw new Error('Impossible de générer un code unique après plusieurs tentatives');
        }
      } while (existingCodeSet.has(newCode));
      
      // Convertir la date locale en UTC
      const expiresAtUTC = localToUTC(formData.expires_at);
      
      const codeToInsert = {
        code: newCode,
        type: formData.type,
        nom: formData.nom.trim(),
        role: formData.role?.trim() || null,
        image_url: imageUrl,
        photo_identite_url: identiteUrl,
        description: formData.description?.trim() || null,
        utilisateur_nom: formData.utilisateur_nom.trim(),
        campagne: formData.campagne,
        utilisations_max: 1,
        utilisations_restantes: 1,
        organisateur_id: organisateurId,
        evenement_id: formData.evenement_id,
        expires_at: expiresAtUTC,
        est_actif: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      const result = await executeWithRetry(async () => {
        const { data, error } = await supabase
          .from('codes')
          .insert(codeToInsert)
          .select();
        
        if (error) {
          if (error.code === '23505') {
            throw new Error('Conflit de code unique. Veuillez réessayer.');
          }
          throw error;
        }
        return data;
      });

      if (result && result.length > 0) {
        const codesWithUrls = result.map(code => ({
          ...code,
          code_url: `${baseUrl}/redeem?code=${code.code}`
        }));
        
        setGeneratedCodes(codesWithUrls);
        toast.success(`Code généré avec succès !`);
        
        if (onCodesGenerated) {
          onCodesGenerated(codesWithUrls);
        }
        
        invalidateCache(`codes-${organisateurId}`);
        await fetchExistingCodes();
      }

    } catch (error) {
      console.error('Erreur génération codes:', error);
      toast.error(error.message || 'Erreur lors de la génération');
    } finally {
      setLoading(false);
      setTimeout(() => {
        generateInProgress.current = false;
      }, 1000);
    }
  };

  // =====================================================
  // SUPPRESSION D'UN CODE
  // =====================================================
  const handleDeleteCode = async (codeId, codeValue) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer le code "${codeValue}" ? Cette action est irréversible.`)) {
      return;
    }

    setDeletingId(codeId);

    try {
      await executeWithRetry(async () => {
        const { error } = await supabase
          .from('codes')
          .delete()
          .eq('id', codeId)
          .eq('organisateur_id', organisateurId);
        
        if (error) throw error;
      });

      toast.success('Code supprimé avec succès');
      setExistingCodes(prev => prev.filter(c => c.id !== codeId));
      setGeneratedCodes(prev => prev.filter(c => c.id !== codeId));
      invalidateCache(`codes-${organisateurId}`);
      await verifierLimiteCodes();
      
      if (onCodesGenerated) onCodesGenerated();
    } catch (error) {
      console.error('Erreur suppression code:', error);
      toast.error('Erreur lors de la suppression');
    } finally {
      setDeletingId(null);
    }
  };

  // =====================================================
  // COPIE DANS LE PRESSE-PAPIER
  // =====================================================
  const copyToClipboard = async (text, index) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(index);
      toast.success('Code copié !');
      setTimeout(() => setCopiedIndex(null), 2000);
    } catch (err) {
      // Fallback pour navigateurs anciens
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      toast.success('Code copié !');
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 2000);
    }
  };

  const copyAllCodes = async () => {
    const allCodes = generatedCodes.map(c => c.code).join('\n');
    try {
      await navigator.clipboard.writeText(allCodes);
      toast.success(`Code copié !`);
    } catch (err) {
      const textarea = document.createElement('textarea');
      textarea.value = allCodes;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      toast.success(`Code copié !`);
    }
  };

  // =====================================================
  // FORMATAGE DES DATES
  // =====================================================
  const formatDate = (date) => {
    if (!date) return '';
    return formatLocalDate(date, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // =====================================================
  // VÉRIFICATION D'EXPIRATION ET D'UTILISATION
  // =====================================================
  const isCodeExpiredNow = (expiresAt) => {
    return isExpired(expiresAt);
  };

  const isCodeUsedNow = (utilisationsRestantes) => {
    return utilisationsRestantes <= 0;
  };

  // =====================================================
  // FILTRAGE DES CODES
  // =====================================================
  const filteredCodes = existingCodes.filter(code => {
    const matchesSearch = code.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         code.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         code.utilisateur_nom?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || code.type === filterType;
    
    const isUsed = isCodeUsedNow(code.utilisations_restantes);
    const isExpired = isCodeExpiredNow(code.expires_at);
    const matchesStatus = filterStatus === 'all' ||
                         (filterStatus === 'active' && !isUsed && !isExpired && code.est_actif) ||
                         (filterStatus === 'used' && isUsed) ||
                         (filterStatus === 'expired' && isExpired);
    
    return matchesSearch && matchesType && matchesStatus;
  });

  const handleFinish = () => {
    handleClose();
  };

  const handleUpgradeClick = () => {
    setShowUpgradeModal(false);
    upgradeToPremium();
  };

  const handleRetryConnection = () => {
    setNetworkError(false);
    fetchExistingCodes();
    fetchEvenements();
  };

  // =====================================================
  // RENDU
  // =====================================================
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      {/* Modal d'upgrade */}
      {showUpgradeModal && (
        <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Crown className="h-5 w-5 text-festival-yellow" />
                Limite de codes atteinte
              </h3>
              <button onClick={() => setShowUpgradeModal(false)} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            </div>
            <div className="text-center mb-6">
              <Lock className="h-16 w-16 text-festival-yellow mx-auto mb-4" />
              <p className="text-gray-300 mb-4">
                Vous avez atteint la limite de {maxCodes === 999999 ? 'illimitée' : maxCodes} codes avec votre plan {plan?.nom || 'actuel'}.
              </p>
              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-4">
                <p className="text-festival-yellow font-bold">✨ Détails de votre plan</p>
                <p className="text-sm text-gray-300 mt-1">Plan : {plan?.nom || 'Basique'}</p>
                <p className="text-sm text-gray-300">Codes maximum : {maxCodes === 999999 ? 'Illimité' : maxCodes}</p>
                <p className="text-sm text-gray-300">Codes utilisés : {codesActuels}</p>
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

      {/* Message d'erreur réseau */}
      {networkError && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[70] bg-festival-red/90 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3">
          <WifiOff className="h-5 w-5" />
          <span>Connexion internet perdue</span>
          <button onClick={handleRetryConnection} className="ml-4 bg-white text-festival-red px-3 py-1 rounded-lg text-sm font-bold hover:bg-gray-100 transition">
            Réessayer
          </button>
        </div>
      )}

      <div 
        ref={modalRef}
        className="bg-festival-dark rounded-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-festival-gray"
      >
        {/* En-tête avec onglets */}
        <div className="flex justify-between items-center p-6 border-b border-festival-gray sticky top-0 bg-festival-dark z-10">
          <div className="flex items-center gap-4">
            <div className="flex gap-2 bg-festival-black rounded-lg p-1">
              <button
                onClick={() => setActiveTab('generate')}
                className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
                  activeTab === 'generate'
                    ? 'bg-festival-yellow text-festival-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                Générer
              </button>
              <button
                onClick={() => setActiveTab('list')}
                className={`px-4 py-2 rounded-lg font-medium transition flex items-center gap-2 ${
                  activeTab === 'list'
                    ? 'bg-festival-yellow text-festival-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                <Ticket className="h-4 w-4" />
                Mes codes ({existingCodes.length}/{maxCodes === 999999 ? '∞' : maxCodes})
              </button>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={loading || uploadingImage || uploadingIdentite}
            className="text-gray-400 hover:text-white transition disabled:opacity-50"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Onglet Génération */}
        {activeTab === 'generate' && (
          <div className="p-6">
            {generatedCodes.length === 0 ? (
              <form onSubmit={handleGenerate} className="space-y-6">
                {/* Information sur les limites */}
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3 mb-4">
                  <p className="text-sm text-gray-300 flex items-center gap-2">
                    <Shield className="h-4 w-4 text-festival-yellow" />
                    Codes utilisés: {codesActuels}/{maxCodes === 999999 ? '∞' : maxCodes}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Plan: {plan?.nom || 'Basique'} - Limite de codes: {maxCodes === 999999 ? 'Illimitée' : maxCodes}
                  </p>
                </div>

                {/* Type de code */}
                <div>
                  <label className="block text-gray-300 mb-2">Type *</label>
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, type: 'badge'})}
                      className={`flex-1 py-3 rounded-lg border transition flex flex-col items-center gap-1 ${
                        formData.type === 'badge'
                          ? 'border-festival-yellow bg-festival-yellow/10 text-festival-yellow'
                          : 'border-festival-gray text-gray-400 hover:text-white'
                      }`}
                    >
                      <Award className="h-5 w-5" />
                      <span className="text-sm">Badge</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({...formData, type: 'ticket'})}
                      className={`flex-1 py-3 rounded-lg border transition flex flex-col items-center gap-1 ${
                        formData.type === 'ticket'
                          ? 'border-festival-yellow bg-festival-yellow/10 text-festival-yellow'
                          : 'border-festival-gray text-gray-400 hover:text-white'
                      }`}
                    >
                      <Ticket className="h-5 w-5" />
                      <span className="text-sm">Ticket</span>
                    </button>
                  </div>
                </div>

                {/* Événement */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Événement *
                  </label>
                  <select
                    value={formData.evenement_id}
                    onChange={(e) => setFormData({...formData, evenement_id: e.target.value})}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.evenement_id ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                    disabled={loadingEvenements}
                  >
                    <option value="">Sélectionner un événement</option>
                    {evenements.map(event => (
                      <option key={event.id} value={event.id}>
                        {event.nom}
                      </option>
                    ))}
                  </select>
                  {validationErrors.evenement_id && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.evenement_id}</p>
                  )}
                  {loadingEvenements && (
                    <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                      <Loader className="h-3 w-3 animate-spin" />
                      Chargement des événements...
                    </p>
                  )}
                  {evenements.length === 0 && !loadingEvenements && (
                    <p className="text-xs text-yellow-500 mt-1">
                      Aucun événement à venir. Créez d'abord un événement.
                    </p>
                  )}
                </div>

                {/* Nom du code */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Nom du {formData.type} *
                  </label>
                  <input
                    type="text"
                    value={formData.nom}
                    onChange={(e) => setFormData({...formData, nom: e.target.value})}
                    placeholder={formData.type === 'badge' ? 'Ex: Staff VIP' : 'Ex: Ticket VIP'}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.nom ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                    maxLength={100}
                  />
                  {validationErrors.nom && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.nom}</p>
                  )}
                </div>

                {/* Bénéficiaire */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Nom complet du bénéficiaire <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.utilisateur_nom}
                    onChange={(e) => setFormData({...formData, utilisateur_nom: e.target.value})}
                    placeholder="Ex: Jean Dupont"
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.utilisateur_nom ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                  />
                  {validationErrors.utilisateur_nom && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.utilisateur_nom}</p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    Ce nom apparaîtra sur le badge/ticket et lors du scan
                  </p>
                </div>

                {/* Image du ticket */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Image du {formData.type} (format horizontal recommandé) <span className="text-festival-red">*</span>
                  </label>
                  <div className={`border-2 border-dashed rounded-lg p-4 text-center hover:border-festival-yellow transition relative bg-festival-black/50 ${validationErrors.image ? 'border-festival-red' : 'border-festival-gray'}`}>
                    {imagePreview ? (
                      <div className="relative">
                        <img 
                          src={imagePreview} 
                          alt="Aperçu" 
                          className="max-h-40 mx-auto rounded-lg object-contain"
                          style={{ maxWidth: '100%', height: 'auto' }}
                          loading="lazy"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImageFile(null);
                            setImagePreview(null);
                          }}
                          className="absolute top-1 right-1 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <p className="text-xs text-gray-400 mt-2">
                          Image horizontale (format 16:9 recommandé)
                        </p>
                      </div>
                    ) : (
                      <>
                        <Upload className="h-10 w-10 text-gray-500 mx-auto mb-2" />
                        <p className="text-gray-400 text-sm">Cliquez pour uploader une image</p>
                        <p className="text-xs text-gray-500 mt-1">PNG, JPG (max 5 Mo) - Format horizontal recommandé</p>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          disabled={uploadingImage}
                        />
                      </>
                    )}
                  </div>
                  {validationErrors.image && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.image}</p>
                  )}
                  {uploadingImage && (
                    <p className="text-xs text-festival-yellow mt-2 flex items-center gap-1">
                      <Loader className="h-3 w-3 animate-spin" />
                      Compression en cours...
                    </p>
                  )}
                </div>

                {/* Photo d'identité */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Photo de la pièce d'identité (recto) <span className="text-festival-red">*</span>
                  </label>
                  <div className={`border-2 border-dashed rounded-lg p-4 text-center hover:border-festival-yellow transition relative bg-festival-black/50 ${validationErrors.identite ? 'border-festival-red' : 'border-festival-gray'}`}>
                    {identitePreview ? (
                      <div className="relative">
                        <img 
                          src={identitePreview} 
                          alt="Pièce d'identité" 
                          className="max-h-32 mx-auto rounded-lg object-contain"
                          loading="lazy"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setIdentiteFile(null);
                            setIdentitePreview(null);
                          }}
                          className="absolute top-1 right-1 bg-festival-red text-white p-1 rounded-full hover:bg-red-600 transition"
                        >
                          <X className="h-4 w-4" />
                        </button>
                        <p className="text-xs text-gray-400 mt-2">
                          Photo recto de la pièce d'identité
                        </p>
                      </div>
                    ) : (
                      <>
                        <Shield className="h-10 w-10 text-gray-500 mx-auto mb-2" />
                        <p className="text-gray-400 text-sm">Cliquez pour uploader la photo (recto)</p>
                        <p className="text-xs text-gray-500 mt-1">PNG, JPG (max 5 Mo)</p>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleIdentiteUpload}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          disabled={uploadingIdentite}
                        />
                      </>
                    )}
                  </div>
                  {validationErrors.identite && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.identite}</p>
                  )}
                  {uploadingIdentite && (
                    <p className="text-xs text-festival-yellow mt-2 flex items-center gap-1">
                      <Loader className="h-3 w-3 animate-spin" />
                      Upload en cours...
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-1">
                    Cette photo apparaîtra sur le badge/ticket téléchargé
                  </p>
                </div>

                {/* Rôle */}
                <div>
                  <label className="block text-gray-300 mb-2">Rôle (optionnel)</label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({...formData, role: e.target.value})}
                    placeholder="Ex: Barman VIP, Responsable sécurité..."
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    maxLength={50}
                  />
                </div>

                {/* Campagne */}
                <div>
                  <label className="block text-gray-300 mb-2">Campagne *</label>
                  <select
                    value={formData.campagne}
                    onChange={(e) => setFormData({...formData, campagne: e.target.value})}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                  >
                    <option value="promo">🎁 Promotion / Réduction</option>
                    <option value="concours">🏆 Concours / Jeu</option>
                    <option value="staff">👥 Staff / Équipe</option>
                    <option value="custom">✨ Personnalisé</option>
                  </select>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-gray-300 mb-2">Description (optionnel)</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                    placeholder="Description du badge/ticket..."
                    rows="2"
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none resize-none"
                    maxLength={500}
                  />
                </div>

                {/* Date d'expiration */}
                <div>
                  <label className="block text-gray-300 mb-2">
                    Date d'expiration <span className="text-festival-red">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={formData.expires_at}
                    onChange={(e) => setFormData({...formData, expires_at: e.target.value})}
                    min={getDefaultExpiryDateLocal(0)}
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${validationErrors.expires_at ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    required
                  />
                  {validationErrors.expires_at && (
                    <p className="text-festival-red text-xs mt-1">{validationErrors.expires_at}</p>
                  )}
                  <p className="text-xs text-gray-400 mt-1">
                    🌍 Fuseau horaire détecté : {userTimeZone} (UTC{userUTCOffset})
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    L'expiration s'adaptera automatiquement à votre heure locale
                  </p>
                </div>

                {/* Note importante */}
                <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
                    <div className="text-sm text-gray-300">
                      <p className="font-bold text-festival-yellow mb-1">Important :</p>
                      <ul className="list-disc list-inside space-y-1 text-xs">
                        <li>Un seul code est généré à la fois</li>
                        <li>Le code généré est unique et ne peut pas être modifié</li>
                        <li>Chaque code est à usage unique</li>
                        <li>La photo de la pièce d'identité est obligatoire</li>
                        <li>La photo apparaîtra sur le badge/ticket téléchargé</li>
                        <li>Le téléchargement n'est autorisé qu'une seule fois par code</li>
                        <li>Le code expire automatiquement à la date et heure définies</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Bouton de génération */}
                <button
                  type="submit"
                  disabled={loading || uploadingImage || uploadingIdentite || limiteAtteinte || networkError}
                  className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-lg"
                >
                  {loading ? (
                    <>
                      <Loader className="h-5 w-5 animate-spin" />
                      Génération en cours...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" />
                      Générer le code
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                <div className="bg-festival-black rounded-lg p-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-white">
                      Code généré
                    </h3>
                    <button
                      onClick={copyAllCodes}
                      className="flex items-center gap-2 px-3 py-1 bg-festival-yellow/20 text-festival-yellow rounded-lg hover:bg-festival-yellow/30 transition text-sm"
                    >
                      <Copy className="h-4 w-4" />
                      Copier
                    </button>
                  </div>

                  <div className="space-y-2">
                    {generatedCodes.map((item, index) => (
                      <div 
                        key={item.code} 
                        className="flex items-center justify-between p-3 bg-festival-dark rounded-lg border border-festival-gray"
                      >
                        <div>
                          <p className="text-festival-yellow font-mono text-sm tracking-wider">
                            {item.code}
                          </p>
                          {item.utilisateur_nom && (
                            <p className="text-xs text-gray-500 mt-1">
                              Bénéficiaire: {item.utilisateur_nom}
                            </p>
                          )}
                          {item.expires_at && (
                            <p className="text-xs text-gray-500 mt-1">
                              Expire le: {formatDate(item.expires_at)}
                            </p>
                          )}
                          <p className="text-xs text-gray-500 mt-1">
                            <a 
                              href={item.code_url} 
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="text-festival-yellow hover:underline"
                            >
                              Lien direct
                            </a>
                          </p>
                        </div>
                        <button
                          onClick={() => copyToClipboard(item.code, index)}
                          className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition"
                          title="Copier le code"
                        >
                          {copiedIndex === index ? (
                            <Check className="h-4 w-4 text-green-500" />
                          ) : (
                            <Copy className="h-4 w-4 text-gray-400" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setGeneratedCodes([]);
                      setImageFile(null);
                      setImagePreview(null);
                      setIdentiteFile(null);
                      setIdentitePreview(null);
                      setValidationErrors({});
                      setFormData({
                        type: 'badge',
                        nom: '',
                        role: '',
                        description: '',
                        utilisateur_nom: '',
                        campagne: 'custom',
                        expires_at: getDefaultExpiryDateLocal(30),
                        evenement_id: ''
                      });
                    }}
                    className="flex-1 border border-festival-gray text-gray-300 py-3 rounded-lg hover:bg-festival-gray transition"
                  >
                    Générer un autre code
                  </button>
                  <button
                    onClick={handleFinish}
                    className="flex-1 bg-festival-yellow text-festival-black py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
                  >
                    Terminer
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Onglet Liste des codes */}
        {activeTab === 'list' && (
          <div className="p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-white">Mes codes générés</h3>
              <div className="flex gap-2">
                <button
                  onClick={fetchExistingCodes}
                  disabled={loadingExisting || networkError}
                  className="text-festival-yellow hover:text-yellow-400 transition text-sm flex items-center gap-1"
                >
                  {loadingExisting ? <Loader className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Rafraîchir
                </button>
              </div>
            </div>

            {/* Information limites */}
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3 mb-4">
              <p className="text-sm text-gray-300 flex items-center gap-2">
                <Shield className="h-4 w-4 text-festival-yellow" />
                Codes utilisés: {codesActuels}/{maxCodes === 999999 ? '∞' : maxCodes}
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Plan: {plan?.nom || 'Basique'} - Limite: {maxCodes === 999999 ? 'Illimitée' : maxCodes}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                🌍 Heures affichées dans votre fuseau : {userTimeZone} (UTC{userUTCOffset})
              </p>
            </div>

            {/* Filtres */}
            <div className="flex flex-col sm:flex-row gap-3 mb-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="Rechercher par code, nom, bénéficiaire..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-festival-black text-white pl-10 pr-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
                />
              </div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
              >
                <option value="all">Tous types</option>
                <option value="badge">Badges</option>
                <option value="ticket">Tickets</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-festival-black text-white px-3 py-2 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none text-sm"
              >
                <option value="all">Tous statuts</option>
                <option value="active">Actifs</option>
                <option value="used">Épuisés</option>
                <option value="expired">Expirés</option>
              </select>
            </div>

            {/* Liste des codes */}
            {loadingExisting ? (
              <div className="flex justify-center py-12">
                <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
              </div>
            ) : filteredCodes.length === 0 ? (
              <div className="text-center py-12 bg-festival-black rounded-lg border border-festival-gray">
                <Code className="h-12 w-12 text-gray-500 mx-auto mb-3" />
                <p className="text-gray-400">
                  {existingCodes.length === 0 
                    ? 'Aucun code généré pour le moment' 
                    : 'Aucun code ne correspond à votre recherche'}
                </p>
                {existingCodes.length === 0 && (
                  <button
                    onClick={() => setActiveTab('generate')}
                    className="mt-3 text-festival-yellow text-sm hover:underline"
                  >
                    Créer mon premier code
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto">
                {filteredCodes.map((code) => {
                  const isUsed = isCodeUsedNow(code.utilisations_restantes);
                  const isExpired = isCodeExpiredNow(code.expires_at);
                  const isActive = !isUsed && !isExpired && code.est_actif;
                  
                  return (
                    <div 
                      key={code.id} 
                      className={`p-4 bg-festival-black rounded-lg border transition ${
                        isActive
                          ? 'border-festival-gray hover:border-festival-yellow/50'
                          : isExpired
                          ? 'border-festival-red/30 bg-festival-red/5'
                          : 'border-gray-500/30 opacity-70'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            {code.type === 'badge' ? (
                              <Award className="h-4 w-4 text-purple-400" />
                            ) : (
                              <Ticket className="h-4 w-4 text-orange-400" />
                            )}
                            <span className="font-bold text-white">{code.nom}</span>
                            <span className={`text-xs px-2 py-0.5 rounded-full ${
                              code.type === 'badge'
                                ? 'bg-purple-500/20 text-purple-400'
                                : 'bg-orange-500/20 text-orange-400'
                            }`}>
                              {code.type === 'badge' ? 'Badge' : 'Ticket'}
                            </span>
                            {isActive && (
                              <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-500 rounded-full">
                                Actif
                              </span>
                            )}
                            {isExpired && (
                              <span className="text-xs px-2 py-0.5 bg-festival-red/20 text-festival-red rounded-full flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Expiré
                              </span>
                            )}
                            {isUsed && !isExpired && (
                              <span className="text-xs px-2 py-0.5 bg-gray-500/20 text-gray-400 rounded-full">
                                Épuisé
                              </span>
                            )}
                          </div>
                          
                          <p className="text-festival-yellow font-mono text-sm mb-1 break-all">
                            {code.code}
                          </p>
                          
                          {code.utilisateur_nom && (
                            <p className="text-sm text-gray-300 mb-1">
                              Bénéficiaire: <span className="text-festival-yellow">{code.utilisateur_nom}</span>
                            </p>
                          )}
                          
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                            {code.role && <span>Rôle: {code.role}</span>}
                            <span>
                              Utilisations: {code.utilisations_max - code.utilisations_restantes}/{code.utilisations_max}
                            </span>
                            {code.expires_at && (
                              <span className={isExpired ? 'text-festival-red font-bold' : ''}>
                                Expire le: {formatDate(code.expires_at)}
                                {isExpired && ' (EXPIRÉ)'}
                              </span>
                            )}
                            <span>Créé: {formatDate(code.created_at)}</span>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => copyToClipboard(code.code, code.id)}
                            className="p-2 bg-festival-gray rounded-lg hover:bg-festival-yellow/20 transition"
                            title="Copier le code"
                          >
                            {copiedIndex === code.id ? (
                              <Check className="h-4 w-4 text-green-500" />
                            ) : (
                              <Copy className="h-4 w-4 text-gray-400" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteCode(code.id, code.code)}
                            disabled={deletingId === code.id}
                            className="p-2 bg-festival-red/20 text-festival-red rounded-lg hover:bg-festival-red/30 transition disabled:opacity-50"
                            title="Supprimer"
                          >
                            {deletingId === code.id ? (
                              <Loader className="h-4 w-4 animate-spin" />
                            ) : (
                              <Trash2 className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            
            {filteredCodes.length > 0 && filteredCodes.length < existingCodes.length && (
              <p className="text-center text-xs text-gray-500 mt-4">
                {filteredCodes.length} code(s) sur {existingCodes.length}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}