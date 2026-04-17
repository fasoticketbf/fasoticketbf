import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { 
  AlertCircle, Upload, CheckCircle, XCircle, Phone, Shield, Loader, 
  Camera, ArrowLeft, Info, MessageCircle, Smartphone, User, Crop, Gift,
  Percent, Tag, Clock, Award, Lock, WifiOff, CalendarClock, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import Tesseract from 'tesseract.js';
import Cropper from 'react-easy-crop';

// =====================================================
// DÉTECTION DE L'APPAREIL
// =====================================================
const detectDevice = () => {
  const ua = navigator.userAgent;
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/.test(ua);
  return { isMobile, isIOS, isAndroid };
};

const device = detectDevice();

// =====================================================
// CONFIGURATION ADAPTATIVE
// =====================================================
const ADAPTIVE_CONFIG = {
  ocrTimeout: device.isMobile ? 90000 : 60000,
  retryDelay: device.isMobile ? 2000 : 1000,
  maxRetries: device.isMobile ? 3 : 2,
  buttonMinHeight: device.isMobile ? 48 : 44,
  imageMaxSize: device.isMobile ? 10 : 20
};

export default function Achat() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const ticketTypeId = searchParams.get('type');
  const promotionId = searchParams.get('promoId');
  const prixAvecPromo = searchParams.get('prix');
  const reservationId = searchParams.get('reservation');
  
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const purchaseInProgress = useRef(false);
  const mountedRef = useRef(true);
  const paymentTimeoutRef = useRef(null);
  const ocrWorkerRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  
  // ========== ÉTATS ==========
  const [event, setEvent] = useState(null);
  const [ticketType, setTicketType] = useState(null);
  const [organisateurPlan, setOrganisateurPlan] = useState(null);
  const [activePromotionId, setActivePromotionId] = useState(null);
  const [prixFinal, setPrixFinal] = useState(null);
  const [prixOriginal, setPrixOriginal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [networkError, setNetworkError] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [step, setStep] = useState(1);
  const [isFromReservation, setIsFromReservation] = useState(false);
  const [reservationInfo, setReservationInfo] = useState(null);
  const [clientEmail, setClientEmail] = useState('');
  const [ocrRetryCount, setOcrRetryCount] = useState(0);
  const [paymentValidated, setPaymentValidated] = useState(false);
  
  const [formData, setFormData] = useState({
    nom: '',
    whatsapp: '',
    age: '',
    code_promo: ''
  });
  
  const [capture, setCapture] = useState(null);
  const [capturePreview, setCapturePreview] = useState(null);
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [ageError, setAgeError] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatus, setOcrStatus] = useState('');
  const [ocrError, setOcrError] = useState(null);
  const [showCropper, setShowCropper] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [originalImage, setOriginalImage] = useState(null);
  const [imageOrientation, setImageOrientation] = useState('landscape');
  const [aspect, setAspect] = useState(16/9);
  const [showContactHelp, setShowContactHelp] = useState(false);

  // =====================================================
  // NETTOYAGE
  // =====================================================
  useEffect(() => {
    mountedRef.current = true;
    
    const handleOffline = () => {
      setNetworkError(true);
      setIsOffline(true);
    };
    const handleOnline = () => {
      setNetworkError(false);
      setIsOffline(false);
    };
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    setIsOffline(!navigator.onLine);
    
    return () => {
      mountedRef.current = false;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (paymentTimeoutRef.current) clearTimeout(paymentTimeoutRef.current);
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      if (ocrWorkerRef.current) {
        ocrWorkerRef.current.terminate();
      }
    };
  }, []);

  // =====================================================
  // PRÉ-REMPLISSAGE DEPUIS LE COMPTE CLIENT
  // =====================================================
  useEffect(() => {
    const clientNom = localStorage.getItem('reservation_client_nom');
    const clientWhatsapp = localStorage.getItem('reservation_client_whatsapp');
    
    if (clientNom) {
      setFormData(prev => ({ ...prev, nom: clientNom }));
    }
    if (clientWhatsapp) {
      setFormData(prev => ({ ...prev, whatsapp: clientWhatsapp }));
    }
  }, []);

  // =====================================================
  // NORMALISATION DES TEXTES
  // =====================================================
  const normaliserNom = (nom) => {
    if (!nom) return '';
    let normalise = nom.trim().toUpperCase().replace(/\s+/g, ' ');
    const accents = {
      'À': 'A', 'Á': 'A', 'Â': 'A', 'Ã': 'A', 'Ä': 'A', 'Å': 'A',
      'È': 'E', 'É': 'E', 'Ê': 'E', 'Ë': 'E',
      'Ì': 'I', 'Í': 'I', 'Î': 'I', 'Ï': 'I',
      'Ò': 'O', 'Ó': 'O', 'Ô': 'O', 'Õ': 'O', 'Ö': 'O',
      'Ù': 'U', 'Ú': 'U', 'Û': 'U', 'Ü': 'U',
      'Ý': 'Y', 'Ÿ': 'Y',
      'Ç': 'C', 'Ñ': 'N'
    };
    normalise = normalise.replace(/[ÀÁÂÃÄÅÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝŸÇÑ]/g, (match) => {
      return accents[match] || match;
    });
    return normalise;
  };

  const nomsCorrespondent = (nomExtrait, nomAttendu) => {
    if (!nomExtrait || !nomAttendu) return false;
    const normaliseExtrait = normaliserNom(nomExtrait);
    const normaliseAttendu = normaliserNom(nomAttendu);
    if (normaliseExtrait === normaliseAttendu) return true;
    if (normaliseAttendu.includes(normaliseExtrait)) return true;
    if (normaliseExtrait.includes(normaliseAttendu)) return true;
    const motsExtrait = normaliseExtrait.split(' ');
    const motsAttendu = normaliseAttendu.split(' ');
    for (const motExtrait of motsExtrait) {
      for (const motAttendu of motsAttendu) {
        if (motExtrait === motAttendu && motExtrait.length >= 3) return true;
      }
    }
    if (motsAttendu.length >= 2 && motsExtrait.length === 1) {
      if (motsExtrait[0] === motsAttendu[0]) return true;
    }
    return false;
  };

  const normaliserMontant = (montantStr) => {
    if (!montantStr) return null;
    let cleaned = montantStr.replace(/\s/g, '');
    cleaned = cleaned.replace(/(F|FCFA|XOF)$/i, '');
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > -1 && cleaned.length - lastComma === 3) {
      cleaned = cleaned.replace(',', '.');
      cleaned = cleaned.replace(/\.(?=\d{3})/g, '');
    } else if (lastDot > -1 && cleaned.length - lastDot === 3) {
      cleaned = cleaned.replace(/,/g, '');
    } else {
      cleaned = cleaned.replace(/[.,]/g, '');
    }
    const montant = parseFloat(cleaned);
    return isNaN(montant) ? null : Math.round(montant);
  };

  // =====================================================
  // CHARGEMENT DES DONNÉES
  // =====================================================
  useEffect(() => {
    if (reservationId) {
      setIsFromReservation(true);
      const email = localStorage.getItem('reservation_client_email');
      if (email) {
        setClientEmail(email);
        setFormData(prev => ({ ...prev, nom: email.split('@')[0] || '' }));
      }
    }
    
    fetchEventAndTicket();
    
    const handleBeforeUnload = (e) => {
      if (step === 2 && !validationResult && purchaseInProgress.current) {
        e.preventDefault();
        e.returnValue = 'Voulez-vous vraiment quitter ? Votre paiement n\'est pas encore validé.';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [step, validationResult, reservationId]);

  const fetchEventAndTicket = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: eventData, error: eventError } = await supabase
        .from('evenements')
        .select(`
          *,
          profiles:organisateur_id (
            nom_structure,
            num_orange,
            nom_paiement,
            telephone,
            plan_id
          )
        `)
        .eq('id', id)
        .eq('est_actif', true)
        .single();

      if (eventError) throw eventError;
      setEvent(eventData);

      if (eventData.profiles?.plan_id) {
        const { data: planData, error: planError } = await supabase
          .from('plans')
          .select('*')
          .eq('id', eventData.profiles.plan_id)
          .single();
        
        if (!planError && planData) {
          setOrganisateurPlan(planData);
        }
      }

      if (ticketTypeId) {
        const { data: typeData, error: typeError } = await supabase
          .from('ticket_types')
          .select('*')
          .eq('id', ticketTypeId)
          .eq('evenement_id', id)
          .single();

        if (typeError) throw typeError;
        
        setTicketType(typeData);
        setPrixOriginal(typeData.prix);
        
        if (prixAvecPromo && !isNaN(parseInt(prixAvecPromo))) {
          setPrixFinal(parseInt(prixAvecPromo));
        } else {
          setPrixFinal(typeData.prix);
        }
        
        if (promotionId && promotionId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
          setActivePromotionId(promotionId);
        }
      }

      if (reservationId) {
        const { data: reservationData, error: reservationError } = await supabase
          .from('reservations')
          .select('*, client_reservations(email)')
          .eq('id', reservationId)
          .single();
        
        if (!reservationError && reservationData) {
          setReservationInfo(reservationData);
          if (reservationData.client_reservations?.email) {
            setClientEmail(reservationData.client_reservations.email);
            setFormData(prev => ({ 
              ...prev, 
              nom: reservationData.client_reservations.email.split('@')[0] || '' 
            }));
          }
        }
      }

    } catch (error) {
      console.error('Erreur:', error);
      setError(error.message);
      toast.error('Informations non trouvées');
      setTimeout(() => navigate('/boutique'), 2000);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  // =====================================================
  // VALIDATION
  // =====================================================
  const validateAge = (age) => {
    if (!event?.age_minimum || event.age_minimum === 0) return true;
    const ageNum = parseInt(age);
    if (isNaN(ageNum) || ageNum < event.age_minimum) {
      setAgeError(`Âge minimum requis : ${event.age_minimum} ans`);
      return false;
    }
    setAgeError('');
    return true;
  };

  const handleSubmitInfos = (e) => {
    e.preventDefault();
    if (!formData.nom || !formData.whatsapp) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }
    if (event?.age_minimum && event.age_minimum > 0) {
      if (!formData.age) {
        toast.error(`Veuillez indiquer votre âge (minimum ${event.age_minimum} ans)`);
        return;
      }
      const ageNum = parseInt(formData.age);
      if (isNaN(ageNum) || ageNum < event.age_minimum) {
        toast.error(`Vous devez avoir au moins ${event.age_minimum} ans pour acheter ce ticket`);
        return;
      }
    }
    setStep(2);
  };

  // =====================================================
  // RECADRAGE
  // =====================================================
  const detectImageOrientation = (file) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = () => {
        const orientation = img.width > img.height ? 'landscape' : 'portrait';
        URL.revokeObjectURL(img.src);
        resolve(orientation);
      };
      img.onerror = () => resolve('landscape');
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > ADAPTIVE_CONFIG.imageMaxSize * 1024 * 1024) {
      toast.error(`L'image ne doit pas dépasser ${ADAPTIVE_CONFIG.imageMaxSize} Mo`);
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez uploader une image');
      return;
    }
    
    const orientation = await detectImageOrientation(file);
    setImageOrientation(orientation);
    if (orientation === 'landscape') {
      setAspect(9/16);
    } else {
      setAspect(16/9);
    }
    setOriginalImage(file);
    setCapturePreview(URL.createObjectURL(file));
    setShowCropper(true);
  };

  const onCropComplete = (croppedArea, croppedAreaPixels) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const createCroppedImage = async () => {
    try {
      const croppedImage = await getCroppedImg(originalImage, croppedAreaPixels);
      setCapture(croppedImage);
      setCapturePreview(URL.createObjectURL(croppedImage));
      setShowCropper(false);
      toast.success('Image recadrée avec succès');
    } catch (error) {
      console.error('Erreur recadrage:', error);
      toast.error('Erreur lors du recadrage');
    }
  };

  const keepOriginalImage = () => {
    setCapture(originalImage);
    setCapturePreview(URL.createObjectURL(originalImage));
    setShowCropper(false);
    toast.success('Image originale conservée');
  };

  const getCroppedImg = (imageFile, pixelCrop) => {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.src = URL.createObjectURL(imageFile);
      
      const timeout = setTimeout(() => {
        reject(new Error('Timeout lors du recadrage'));
      }, 30000);
      
      image.onload = () => {
        clearTimeout(timeout);
        
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = pixelCrop.width;
        canvas.height = pixelCrop.height;
        ctx.drawImage(
          image,
          pixelCrop.x,
          pixelCrop.y,
          pixelCrop.width,
          pixelCrop.height,
          0,
          0,
          pixelCrop.width,
          pixelCrop.height
        );
        canvas.toBlob((blob) => {
          const croppedFile = new File([blob], imageFile.name, {
            type: imageFile.type,
            lastModified: Date.now()
          });
          resolve(croppedFile);
        }, imageFile.type, 0.95);
      };
      image.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Erreur de chargement de l\'image'));
      };
    });
  };

  // =====================================================
  // OCR AVEC RETRY
  // =====================================================
  const estUnEnvoi = (text) => {
    const textLower = text.toLowerCase();
    const variantesEnvoi = [
      'vous avez transfere', 'vous avez transfère', 'vous avez transferé',
      'vous avez transféré', 'vous avez transferer', 'vous avez envoyé',
      'vous avez envoye', 'transaction reussie', 'transaction réussie',
      'paiement accepté', 'paiement accepte', 'operation reussie',
      'opération réussie', 'confirmation', 'succès', 'succes',
      'transfert effectué', 'transfert effectue'
    ];
    for (const variante of variantesEnvoi) {
      if (textLower.includes(variante)) {
        return { estValide: true };
      }
    }
    if (textLower.includes('vous avez recu') || textLower.includes('vous avez reçu')) {
      return { estValide: false, message: '❌ Ceci est un reçu. Seuls les envois sont acceptés.' };
    }
    return { estValide: false, message: '❌ Type de transaction non identifié.' };
  };

  const extractMontant = (text) => {
    const patterns = [
      /transfere?\s+([\d\s,.\u00A0]+?)\s*(?:fcfa|xof|f)/i,
      /montant\s*[:\s]+([\d\s,.\u00A0]+?)\s*(?:fcfa|xof|f)/i,
      /([\d\s,.\u00A0]+?)\s*(?:fcfa|xof|f)\s*(?:pour|a|au)/i,
      /([\d\s,.\u00A0]+?)\s*(?:fcfa|xof|f)\s*$/i,
      /([\d\s,.\u00A0]+)\s*(?:FCFA|XOF)/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        const montantStr = match[1].trim();
        const montant = normaliserMontant(montantStr);
        if (montant && montant > 0) return montant;
      }
    }
    return null;
  };

  const extractNumero = (text) => {
    const patterns = [
      /au numero\s+(\d{8})/i,
      /numéro\s+(\d{8})/i,
      /numero\s+(\d{8})/i,
      /(\d{8})(?:\s+.*?)/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    const nombres8 = text.match(/\b\d{8}\b/g);
    if (nombres8 && nombres8.length > 0) return nombres8[0];
    return null;
  };

  const extractNom = (text) => {
    const phrasesAIgnorer = [
      'toute reclamation', 'contactez par appel', 'pour toute reclamation',
      'service client', 'assistance', 'veuillez contacter', 'merci de contacter',
      'orange money', 'moov money', 'transaction', 'paiement', 'transfert',
      'reclamation', 'appel', 'contact', 'support', 'aide'
    ];
    const motsMajuscules = text.match(/\b[A-ZÀ-ÿ]{2,}(?:\s+[A-ZÀ-ÿ]{2,})?\b/g);
    if (motsMajuscules && motsMajuscules.length > 0) {
      const nomsCandidats = motsMajuscules.filter(mot => {
        const motLower = mot.toLowerCase();
        for (const phrase of phrasesAIgnorer) {
          if (motLower.includes(phrase) || motLower === phrase) return false;
        }
        if (mot.length < 3) return false;
        if (/^\d+$/.test(mot)) return false;
        return true;
      });
      if (nomsCandidats.length > 0) {
        return nomsCandidats.reduce((a, b) => (a.length > b.length ? a : b));
      }
    }
    const patterns = [
      /au numero\s+\d{8}[,\s]+([A-ZÀ-ÿ\s]{3,30}?)(?:\s+ID|\s+le|\s+pour|\s*\.|$)/i,
      /numéro\s+\d{8}[,\s]+([A-ZÀ-ÿ\s]{3,30}?)(?:\s+ID|\s+le|\s+pour|\s*\.|$)/i,
      /pour\s+([A-ZÀ-ÿ\s]{3,30}?)(?:\s+le|\s+ID|\s+montant|\s*\.|$)/i,
      /nom\s*[:\s]+([A-ZÀ-ÿ\s]{3,30}?)(?:\s+le|\s+ID|\s*\.|$)/i,
      /([A-ZÀ-ÿ]{3,}(?:\s+[A-ZÀ-ÿ]{3,})?)(?:\s+ID|\s+le|\s+montant)/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        let nom = match[1].trim();
        nom = nom.replace(/\s+ID\s+\w+/, '');
        nom = nom.replace(/\s+le\s+\d+/, '');
        nom = nom.replace(/\s+pour\s+/, '');
        nom = nom.replace(/[^A-ZÀ-ÿ\s]/g, '');
        nom = nom.replace(/\s+/g, ' ').trim();
        if (nom.length >= 3 && nom.length <= 50 && !nom.toLowerCase().includes('reclamation')) {
          return nom;
        }
      }
    }
    return null;
  };

  const extractId = (text) => {
    const patterns = [
      /ID\s*Trans\s*:?\s*(PP\d{6}\.\d{4}\.\d{8})/i,
      /(PP\d{6}\.\d{4}\.\d{8})/,
      /transation\s*id\s*:?\s*(\w+)/i,
      /transaction\s*id\s*:?\s*(\w+)/i,
      /référence\s*:?\s*(\w+)/i,
      /reference\s*:?\s*(\w+)/i
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return null;
  };

  const validateWithOCR = async (imageFile) => {
    return new Promise(async (resolve) => {
      setOcrProgress(0);
      setOcrStatus('Analyse...');
      setOcrError(null);
      
      try {
        const worker = await Tesseract.createWorker('fra', 1, {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              const progress = Math.round(m.progress * 100);
              setOcrProgress(progress);
              setOcrStatus(`Analyse: ${progress}%`);
            }
          },
          errorHandler: (err) => {
            console.error('Erreur Tesseract:', err);
          }
        });
        
        ocrWorkerRef.current = worker;
        
        const { data: { text } } = await worker.recognize(imageFile);
        await worker.terminate();
        ocrWorkerRef.current = null;
        
        console.log('📝 Texte OCR:', text);
        
        const typeTransaction = estUnEnvoi(text);
        if (!typeTransaction.estValide) {
          resolve({ success: false, error: typeTransaction.message });
          return;
        }
        
        const montant = extractMontant(text);
        const numero = extractNumero(text);
        const nom = extractNom(text);
        const id = extractId(text);
        
        console.log('🔍 Extraction:', { montant, numero, nom, id });
        
        if (!montant) {
          resolve({ success: false, error: '❌ Montant non trouvé.' });
          return;
        }
        if (!numero) {
          resolve({ success: false, error: '❌ Numéro non trouvé.' });
          return;
        }
        if (!nom) {
          resolve({ success: false, error: '❌ Nom non trouvé.' });
          return;
        }
        if (!id) {
          resolve({ success: false, error: '❌ ID de transaction non trouvé.' });
          return;
        }
        
        const montantNum = montant;
        const prixNum = prixFinal || ticketType?.prix || 0;
        
        if (montantNum !== prixNum) {
          resolve({
            success: false,
            error: `❌ Montant incorrect. Attendu: ${prixNum} FCFA (trouvé: ${montantNum})`
          });
          return;
        }
        
        const numeroAttendu = event?.profiles?.num_orange;
        if (numeroAttendu && numero !== numeroAttendu) {
          resolve({
            success: false,
            error: `❌ Numéro incorrect. Attendu: ${numeroAttendu}`
          });
          return;
        }
        
        const nomAttendu = event?.profiles?.nom_paiement;
        if (nomAttendu && !nomsCorrespondent(nom, nomAttendu)) {
          resolve({
            success: false,
            error: `❌ Nom incorrect. Attendu: ${nomAttendu} (trouvé: ${nom})`
          });
          return;
        }
        
        const { data: existing } = await supabase
          .from('ventes')
          .select('id')
          .eq('transaction_id', id)
          .maybeSingle();
        
        if (existing) {
          resolve({ success: false, error: '❌ Cette transaction a déjà été utilisée' });
          return;
        }
        
        resolve({
          success: true,
          transactionId: id,
          montant: montantNum,
          numero,
          nom
        });
        
      } catch (error) {
        console.error('❌ Erreur OCR:', error);
        setOcrError(error.message);
        
        if (ocrRetryCount < ADAPTIVE_CONFIG.maxRetries) {
          setOcrRetryCount(prev => prev + 1);
          toast.error('Nouvelle tentative d\'analyse...');
          
          setTimeout(async () => {
            const result = await validateWithOCR(imageFile);
            resolve(result);
          }, ADAPTIVE_CONFIG.retryDelay);
        } else {
          resolve({
            success: false,
            error: '❌ Erreur lors de l\'analyse. Veuillez réessayer avec une image plus claire.'
          });
        }
      }
    });
  };

  // =====================================================
  // VALIDATION FINALE
  // =====================================================
  const validatePayment = async () => {
    if (purchaseInProgress.current) {
      toast.error('Un achat est déjà en cours, veuillez patienter...');
      return;
    }
    if (networkError || isOffline) {
      toast.error('Pas de connexion internet. Vérifiez votre réseau.');
      return;
    }
    if (!capture) {
      toast.error('Veuillez uploader votre capture');
      return;
    }
    
    purchaseInProgress.current = true;
    setValidating(true);
    setOcrRetryCount(0);
    
    paymentTimeoutRef.current = setTimeout(() => {
      if (purchaseInProgress.current) {
        toast.error('L\'opération prend trop de temps. Vérifiez votre connexion.');
        purchaseInProgress.current = false;
        setValidating(false);
      }
    }, ADAPTIVE_CONFIG.ocrTimeout);
    
    try {
      const ocrResult = await validateWithOCR(capture);
      
      if (!ocrResult.success) {
        toast.error(ocrResult.error);
        return;
      }

      let venteId;
      
      if (isFromReservation && reservationId) {
        const { data: achatResult, error: achatError } = await supabase
          .rpc('acheter_depuis_reservation', {
            p_reservation_id: reservationId,
            p_transaction_id: ocrResult.transactionId,
            p_montant_paye: prixFinal
          });
        
        if (achatError) throw achatError;
        
        if (achatResult.success) {
          venteId = achatResult.vente_id;
          localStorage.removeItem('reservation_client_id');
          localStorage.removeItem('reservation_client_email');
        } else {
          toast.error(achatResult.error || 'Erreur lors de l\'achat');
          return;
        }
      } else {
        const { data, error } = await supabase
          .rpc('create_vente', {
            p_evenement_id: event?.id,
            p_organisateur_id: event?.organisateur_id,
            p_ticket_type_id: ticketType?.id,
            p_transaction_id: ocrResult.transactionId,
            p_nom_acheteur: formData.nom,
            p_whatsapp_acheteur: formData.whatsapp,
            p_montant_paye: prixFinal,
            p_promotion_id: activePromotionId || null
          });

        if (error) throw error;

        if (data.success) {
          venteId = data.vente_id;
        } else {
          toast.error(data.error || 'Erreur lors de la validation');
          return;
        }
      }

      localStorage.setItem('lastTicketId', venteId);
      localStorage.setItem('lastTicketEventId', event?.id);
      localStorage.setItem('lastTicketOrganisateurTel', event?.profiles?.num_orange || event?.profiles?.telephone || '01765372');
      
      setValidationResult({
        success: true,
        vente_id: venteId
      });
      setPaymentValidated(true);
      setStep(3);
      toast.success('✅ Paiement validé !');
      
      // Délai avant redirection (pour laisser le temps à Supabase)
      setTimeout(() => {
        if (mountedRef.current) {
          window.location.href = `/verify/${venteId}`;
        }
      }, device.isMobile ? 3000 : 2000);

    } catch (error) {
      console.error('❌ Erreur validation:', error);
      toast.error(error.message || 'Erreur lors de la validation');
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setNetworkError(true);
      }
    } finally {
      if (paymentTimeoutRef.current) clearTimeout(paymentTimeoutRef.current);
      setValidating(false);
      setTimeout(() => {
        purchaseInProgress.current = false;
      }, 2000);
      setOcrProgress(0);
      setOcrStatus('');
    }
  };

  const handleComplete = () => {
    if (validationResult?.vente_id) {
      window.location.href = `/verify/${validationResult.vente_id}`;
    } else {
      navigate('/boutique');
    }
  };

  const contacterOrganisateur = () => {
    const tel = event?.profiles?.num_orange || event?.profiles?.telephone || '01765372';
    window.location.href = `tel:${tel}`;
  };

  const handleRetry = () => {
    setError(null);
    setNetworkError(false);
    fetchEventAndTicket();
  };

  const economie = ticketType?.prix && prixFinal ? ticketType.prix - prixFinal : 0;
  const pourcentageReduction = ticketType?.prix && economie > 0 ? Math.round((economie / ticketType.prix) * 100) : 0;

  // =====================================================
  // RENDU - CHARGEMENT
  // =====================================================
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-festival-black">
        <div className="text-center">
          <Loader className="h-12 md:h-16 w-12 md:w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement...</p>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - ERREUR
  // =====================================================
  if (error) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Erreur</h2>
            <p className="text-gray-400 mb-6">{error}</p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={handleRetry}
                className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center justify-center gap-2"
                style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              >
                <RefreshCw className="h-4 w-4" />
                Réessayer
              </button>
              <button
                onClick={() => navigate('/boutique')}
                className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition"
                style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              >
                Retour à la boutique
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - ERREUR RÉSEAU
  // =====================================================
  if (networkError || isOffline) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <WifiOff className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Connexion perdue</h2>
            <p className="text-gray-400 mb-6">Vérifiez votre connexion internet et réessayez.</p>
            <button
              onClick={() => window.location.reload()}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
              style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
            >
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU - INFORMATIONS MANQUANTES
  // =====================================================
  if (!event || !ticketType) {
    return (
      <div className="min-h-screen bg-festival-black py-8 md:py-12">
        <div className="container mx-auto px-4 max-w-md">
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-red/30 text-center">
            <AlertCircle className="h-12 md:h-16 w-12 md:w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Informations manquantes</h2>
            <p className="text-gray-400 mb-6">Impossible de charger les informations du ticket.</p>
            <button
              onClick={() => navigate('/boutique')}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
              style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
            >
              Retour à la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =====================================================
  // RENDU PRINCIPAL
  // =====================================================
  return (
    <div className="min-h-screen bg-festival-black py-8 md:py-12">
      <div className="container mx-auto px-4 max-w-2xl">
        <button
          onClick={() => step > 1 ? setStep(step - 1) : navigate(`/ticket/${event?.id}`)}
          className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition mb-4"
          style={{ minHeight: 44, minWidth: 44 }}
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="hidden sm:inline">Retour</span>
        </button>

        {isFromReservation && (
          <div className="mb-4 p-3 bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-festival-yellow" />
            <span className="text-sm text-gray-300">
              Achat depuis une réservation - {clientEmail}
            </span>
          </div>
        )}

        <div className="mb-6 md:mb-8">
          <div className="flex items-center justify-between">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center">
                <div className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center text-sm ${
                  step >= i ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-500'
                }`}>
                  {i}
                </div>
                {i < 3 && (
                  <div className={`w-8 md:w-16 h-1 mx-1 md:mx-2 ${
                    step > i ? 'bg-festival-yellow' : 'bg-festival-gray'
                  }`} />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs md:text-sm">
            <span className={step >= 1 ? 'text-festival-yellow' : 'text-gray-500'}>Infos</span>
            <span className={step >= 2 ? 'text-festival-yellow' : 'text-gray-500'}>Paiement</span>
            <span className={step >= 3 ? 'text-festival-yellow' : 'text-gray-500'}>Ticket</span>
          </div>
        </div>

        {/* ÉTAPE 1 : INFORMATIONS */}
        {step === 1 && (
          <div className="bg-festival-dark rounded-xl p-5 md:p-8 border border-festival-gray">
            <h2 className="text-xl md:text-2xl font-bold text-white mb-4 md:mb-6">Vos informations</h2>
            <form onSubmit={handleSubmitInfos} className="space-y-5 md:space-y-6">
              <div>
                <label className="block text-gray-300 mb-2">Nom complet <span className="text-festival-red">*</span></label>
                <input 
                  type="text" 
                  value={formData.nom} 
                  onChange={(e) => setFormData({...formData, nom: e.target.value})} 
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" 
                  style={{ minHeight: device.isMobile ? 48 : 44 }}
                  required 
                />
              </div>
              <div>
                <label className="block text-gray-300 mb-2">WhatsApp <span className="text-festival-red">*</span></label>
                <input 
                  type="tel" 
                  value={formData.whatsapp} 
                  onChange={(e) => setFormData({...formData, whatsapp: e.target.value})} 
                  placeholder="70 12 34 56" 
                  className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none" 
                  style={{ minHeight: device.isMobile ? 48 : 44 }}
                  required 
                />
              </div>
              {event?.age_minimum > 0 && (
                <div>
                  <label className="block text-gray-300 mb-2">Âge <span className="text-festival-red">*</span></label>
                  <input 
                    type="number" 
                    value={formData.age} 
                    onChange={(e) => { setFormData({...formData, age: e.target.value}); validateAge(e.target.value); }} 
                    min={event?.age_minimum} 
                    className={`w-full bg-festival-black text-white px-4 py-3 rounded-lg border ${ageError ? 'border-festival-red' : 'border-festival-gray'} focus:border-festival-yellow focus:outline-none`}
                    style={{ minHeight: device.isMobile ? 48 : 44 }}
                    required 
                  />
                  {ageError && <p className="text-festival-red text-sm mt-1">{ageError}</p>}
                </div>
              )}
              <div className="bg-festival-black/50 p-4 rounded-lg border border-festival-gray">
                <p className="text-gray-400 text-sm mb-2">Récapitulatif</p>
                <p className="text-white font-bold">{event?.nom}</p>
                <p className="text-sm text-festival-yellow">{ticketType?.nom}</p>
                {economie > 0 ? (
                  <div className="mt-2">
                    <p className="text-sm text-gray-500 line-through">{ticketType?.prix.toLocaleString()} FCFA</p>
                    <div className="flex items-center gap-2">
                      <p className="text-xl md:text-2xl text-festival-yellow font-bold">{prixFinal.toLocaleString()} FCFA</p>
                      <span className="bg-green-500/20 text-green-500 px-2 py-1 rounded-full text-xs font-bold">-{pourcentageReduction}%</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xl md:text-2xl text-festival-yellow font-bold mt-2">{ticketType?.prix.toLocaleString()} FCFA</p>
                )}
                {activePromotionId && (
                  <p className="text-xs text-green-500 mt-1 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" />
                    Promotion appliquée !
                  </p>
                )}
              </div>
              <button 
                type="submit" 
                className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-base md:text-lg"
                style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              >
                Continuer
              </button>
            </form>
          </div>
        )}

        {/* ÉTAPE 2 : PAIEMENT */}
        {step === 2 && (
          <div className="bg-festival-dark rounded-xl p-5 md:p-8 border border-festival-gray">
            <h2 className="text-xl md:text-2xl font-bold text-white mb-4 md:mb-6">Effectuez le paiement</h2>
            
            <div className="bg-festival-black rounded-lg p-4 md:p-6 mb-6 border border-festival-gray">
              <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-festival-yellow" /> Transfert Mobile Money
              </h3>
              <p className="text-gray-400 mb-4 text-sm md:text-base">
                Effectuez un transfert de <span className="text-festival-yellow font-bold text-lg md:text-xl">{prixFinal.toLocaleString()} FCFA</span> pour :
              </p>
              <div className="mb-4 p-3 bg-festival-yellow/10 rounded-lg">
                <p className="text-sm text-festival-yellow font-bold">{ticketType?.nom}</p>
                {economie > 0 && (<p className="text-xs text-green-500 mt-1">Économie: {economie.toLocaleString()} FCFA ({pourcentageReduction}%)</p>)}
              </div>
              <div className="space-y-3">
                {event?.profiles?.num_orange && (
                  <div className="flex items-center justify-between p-3 bg-festival-dark rounded-lg border border-festival-gray">
                    <div>
                      <span className="text-gray-300">Orange Money</span>
                      <p className="text-xs text-festival-yellow flex items-center gap-1">
                        <User className="h-3 w-3" /> Nom: {event?.profiles?.nom_paiement}
                      </p>
                    </div>
                    <span className="text-white font-bold text-base md:text-lg">{event?.profiles?.num_orange}</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4 md:p-6 mb-6">
              <div className="flex gap-3">
                <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-1" />
                <div className="text-sm text-gray-300 space-y-3 md:space-y-4">
                  <p><span className="font-bold text-festival-yellow">1.</span> Quittez le site avec le bouton central</p>
                  <p><span className="font-bold text-festival-yellow">2.</span> Prenez la capture d'écran du message de confirmation</p>
                  <p><span className="font-bold text-festival-yellow">3.</span> En cas de soucis, contactez le {event?.profiles?.num_orange || 'numéro indiqué'}</p>
                </div>
              </div>
            </div>
            
            {/* Upload de capture */}
            <div className="mb-6">
              <label className="block text-gray-300 mb-2">Capture d'écran du paiement <span className="text-festival-red">*</span></label>
              
              <div className="border-2 border-dashed border-festival-gray rounded-lg p-6 md:p-8 text-center hover:border-festival-yellow transition relative">
                {!capturePreview ? (
                  <>
                    <Upload className="h-10 md:h-12 w-10 md:w-12 text-gray-500 mx-auto mb-4" />
                    <p className="text-gray-400 mb-2">Cliquez pour choisir votre capture</p>
                    <p className="text-sm text-gray-500">Tous formats d'image (max {ADAPTIVE_CONFIG.imageMaxSize} Mo)</p>
                    <input 
                      ref={fileInputRef} 
                      type="file" 
                      accept="image/*" 
                      onChange={handleFileUpload} 
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                    />
                  </>
                ) : !showCropper ? (
                  <div className="relative">
                    <img src={capturePreview} alt="Capture" className="max-h-48 mx-auto rounded-lg" />
                    <div className="flex gap-2 justify-center mt-4">
                      <button 
                        type="button" 
                        onClick={() => { 
                          setCapture(null); 
                          setCapturePreview(null); 
                          setOriginalImage(null); 
                          if (fileInputRef.current) fileInputRef.current.value = ''; 
                        }} 
                        className="bg-festival-red/20 text-festival-red px-4 py-2 rounded-lg hover:bg-festival-red/30 transition"
                      >
                        Supprimer
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setShowCropper(true)} 
                        className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg hover:bg-yellow-400 transition flex items-center gap-2"
                      >
                        <Crop className="h-4 w-4" /> Recadrer
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
              
              {ocrError && (
                <div className="mt-3 p-3 bg-festival-red/10 border border-festival-red/30 rounded-lg">
                  <p className="text-sm text-festival-red">{ocrError}</p>
                </div>
              )}
            </div>
            
            {/* Modal de recadrage */}
            {showCropper && originalImage && (
              <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-4">
                <div className="bg-festival-dark rounded-xl p-4 md:p-6 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                  <h3 className="text-lg md:text-xl font-bold text-white mb-2">Recadrer l'image</h3>
                  <p className="text-gray-400 mb-2 text-sm">Ajustez le cadre pour ne garder que la zone du message de confirmation</p>
                  
                  <div className="flex gap-2 mb-4 justify-center flex-wrap">
                    <button onClick={() => setAspect(16/9)} className={`px-3 py-1 rounded-lg text-xs md:text-sm transition ${aspect === 16/9 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-400'}`}>16:9</button>
                    <button onClick={() => setAspect(9/16)} className={`px-3 py-1 rounded-lg text-xs md:text-sm transition ${aspect === 9/16 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-400'}`}>9:16</button>
                    <button onClick={() => setAspect(4/3)} className={`px-3 py-1 rounded-lg text-xs md:text-sm transition ${aspect === 4/3 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-400'}`}>4:3</button>
                    <button onClick={() => setAspect(1/1)} className={`px-3 py-1 rounded-lg text-xs md:text-sm transition ${aspect === 1/1 ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-400'}`}>1:1</button>
                    <button onClick={() => setAspect(null)} className={`px-3 py-1 rounded-lg text-xs md:text-sm transition ${aspect === null ? 'bg-festival-yellow text-festival-black' : 'bg-festival-gray text-gray-400'}`}>Libre</button>
                  </div>
                  
                  <div className="relative h-64 md:h-96 mb-4 bg-festival-black rounded-lg overflow-hidden">
                    <Cropper 
                      image={URL.createObjectURL(originalImage)} 
                      crop={crop} 
                      zoom={zoom} 
                      aspect={aspect} 
                      onCropChange={setCrop} 
                      onZoomChange={setZoom} 
                      onCropComplete={onCropComplete} 
                    />
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-3 justify-end">
                    <button onClick={keepOriginalImage} className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition">
                      Garder l'originale
                    </button>
                    <button onClick={() => setShowCropper(false)} className="border border-festival-gray text-gray-300 px-6 py-3 rounded-lg hover:bg-festival-gray transition">
                      Annuler
                    </button>
                    <button onClick={createCroppedImage} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg hover:bg-yellow-400 transition">
                      Appliquer
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* Progression OCR */}
            {validating && (
              <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-gray-400">{ocrStatus}</span>
                  <span className="text-sm text-festival-yellow">{ocrProgress}%</span>
                </div>
                <div className="w-full bg-festival-gray rounded-full h-2">
                  <div className="bg-festival-yellow h-2 rounded-full transition-all duration-300" style={{ width: `${ocrProgress}%` }} />
                </div>
              </div>
            )}
            
            <div className="space-y-4">
              <button 
                onClick={contacterOrganisateur} 
                className="w-full border border-festival-yellow text-festival-yellow py-3 rounded-lg hover:bg-festival-yellow/10 transition flex items-center justify-center gap-2"
                style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              >
                <MessageCircle className="h-5 w-5" /> Contacter l'organisateur
              </button>
              
              <button 
                onClick={validatePayment} 
                disabled={!capture || validating || showCropper || networkError || isOffline} 
                className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed text-base md:text-lg"
                style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
              >
                {validating ? (
                  <div className="flex items-center justify-center gap-2">
                    <Loader className="h-5 w-5 animate-spin" /> Analyse...
                  </div>
                ) : isOffline ? (
                  <div className="flex items-center justify-center gap-2">
                    <WifiOff className="h-5 w-5" /> Pas de connexion
                  </div>
                ) : (
                  `Valider mon paiement (${prixFinal.toLocaleString()} FCFA)`
                )}
              </button>
            </div>
          </div>
        )}

        {/* ÉTAPE 3 : SUCCÈS */}
        {step === 3 && validationResult?.success && (
          <div className="bg-festival-dark rounded-xl p-6 md:p-8 border border-festival-gray text-center">
            <div className="w-16 md:w-20 h-16 md:h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-8 md:h-10 w-8 md:w-10 text-green-500" />
            </div>
            <h2 className="text-xl md:text-2xl font-bold text-white mb-2">Paiement validé !</h2>
            <p className="text-gray-400 mb-6 text-sm md:text-base">
              Votre ticket {ticketType?.nom} est prêt.
              {economie > 0 && (
                <span className="block text-green-500 text-sm mt-1">
                  Félicitations ! Vous avez économisé {economie.toLocaleString()} FCFA.
                </span>
              )}
            </p>
            <p className="text-yellow-500 text-xs md:text-sm mb-4 flex items-center justify-center gap-2">
              <Loader className="h-3 w-3 md:h-4 md:w-4 animate-spin" />
              Redirection vers votre ticket...
            </p>
            <button 
              onClick={handleComplete} 
              className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition text-base md:text-lg"
              style={{ minHeight: ADAPTIVE_CONFIG.buttonMinHeight }}
            >
              Voir mon ticket
            </button>
            <p className="text-xs text-gray-500 mt-4">
              Si la redirection ne fonctionne pas, cliquez sur le bouton ci-dessus.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}