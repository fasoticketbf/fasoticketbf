import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  CheckCircle, XCircle, ArrowLeft, History, Upload, Loader, 
  Camera, AlertCircle, RefreshCw, Smartphone, QrCode, 
  SwitchCamera, Zap, Image as ImageIcon, X, WifiOff, 
  Radio, AlertTriangle, Info
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Html5Qrcode } from 'html5-qrcode';
import jsQR from 'jsqr';

// =====================================================
// DÉTECTION DE L'APPAREIL ET ADAPTATION
// =====================================================
const detectDevice = () => {
  const ua = navigator.userAgent;
  
  const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
  const isAndroid = /Android/.test(ua);
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/.test(ua);
  const isTablet = /iPad|Android(?!.*Mobile)/.test(ua) || (window.innerWidth >= 768 && isMobile);
  
  return { isIOS, isAndroid, isMobile, isTablet };
};

const device = detectDevice();

// =====================================================
// CONFIGURATION ADAPTATIVE
// =====================================================
const getAdaptiveConfig = () => ({
  fps: device.isMobile ? 15 : 30,
  qrbox: { 
    width: device.isMobile ? 250 : 280, 
    height: device.isMobile ? 250 : 280 
  },
  aspectRatio: 1.0,
  disableFlip: false,
  cameraTimeout: device.isMobile ? 15000 : 8000,
  scanCooldown: device.isMobile ? 2000 : 1000,
  buttonMinHeight: device.isMobile ? 48 : 40
});

const ADAPTIVE_CONFIG = getAdaptiveConfig();

// =====================================================
// ÉTATS DU SCANNER
// =====================================================
const SCANNER_STATES = {
  IDLE: 'idle',
  REQUESTING: 'requesting',
  STARTING: 'starting',
  ATTACHING: 'attaching',
  READY: 'ready',
  FALLBACK: 'fallback',
  ERROR: 'error'
};

export default function Scanner() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  
  // ========== ÉTATS ADAPTATIFS ==========
  const [scannerState, setScannerState] = useState(() => {
    if (device.isIOS) return SCANNER_STATES.FALLBACK;
    return SCANNER_STATES.IDLE;
  });
  
  const [mode, setMode] = useState(() => {
    return device.isIOS ? 'photo' : 'continuous';
  });
  
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const [cameras, setCameras] = useState([]);
  const [currentCamera, setCurrentCamera] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedPreview, setCapturedPreview] = useState(null);
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [videoElementReady, setVideoElementReady] = useState(false);
  const [cameraInitAttempts, setCameraInitAttempts] = useState(0);
  const [ticketsCache, setTicketsCache] = useState(null);
  const [pendingScans, setPendingScans] = useState([]);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  
  // ========== REFS ==========
  const html5QrCodeRef = useRef(null);
  const scannerContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const scanInProgress = useRef(false);
  const currentScanId = useRef(null);
  const mountedRef = useRef(true);
  const streamRef = useRef(null);
  const initTimeoutRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const syncIntervalRef = useRef(null);
  const lastScanTimeRef = useRef(0);
  const permissionRequestedRef = useRef(false);

  // =====================================================
  // NETTOYAGE COMPLET
  // =====================================================
  const cleanupCamera = useCallback(async () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (html5QrCodeRef.current) {
      try {
        await html5QrCodeRef.current.stop();
        html5QrCodeRef.current.clear();
      } catch (error) {
        console.warn('Erreur arrêt scanner:', error);
      }
      html5QrCodeRef.current = null;
    }
    
    if (initTimeoutRef.current) {
      clearTimeout(initTimeoutRef.current);
      initTimeoutRef.current = null;
    }
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  // =====================================================
  // INITIALISATION ROBUSTE - ADAPTÉE MOBILE
  // =====================================================
  const initializeCamera = useCallback(async (cameraId = null) => {
    if (!scannerContainerRef.current) return;
    
    setScannerState(SCANNER_STATES.STARTING);
    setCameraError(null);
    
    try {
      await cleanupCamera();
      
      await new Promise(resolve => setTimeout(resolve, device.isMobile ? 200 : 100));
      
      const scanner = new Html5Qrcode('scanner-container');
      html5QrCodeRef.current = scanner;
      
      try {
        const hasFlash = await scanner.hasFlash();
        setTorchAvailable(hasFlash);
      } catch (e) {}
      
      setScannerState(SCANNER_STATES.ATTACHING);
      
      const config = {
        fps: ADAPTIVE_CONFIG.fps,
        qrbox: ADAPTIVE_CONFIG.qrbox,
        aspectRatio: ADAPTIVE_CONFIG.aspectRatio,
        disableFlip: ADAPTIVE_CONFIG.disableFlip,
        videoConstraints: {
          facingMode: cameraId ? { exact: cameraId } : 'environment',
          width: { ideal: device.isMobile ? 1280 : 1920, min: 640 },
          height: { ideal: device.isMobile ? 1280 : 1920, min: 640 }
        }
      };
      
      const startPromise = scanner.start(
        cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' },
        config,
        async (decodedText) => {
          if (!scanInProgress.current) {
            const ticketId = extractTicketId(decodedText);
            if (ticketId) {
              if (navigator.vibrate) navigator.vibrate(device.isMobile ? 100 : 50);
              await handleScanSuccess(ticketId);
            }
          }
        },
        (errorMessage) => {
          if (!errorMessage?.includes('No QR code found')) {
            console.debug('Scan continu:', errorMessage);
          }
        }
      );
      
      const timeoutPromise = new Promise((_, reject) => {
        initTimeoutRef.current = setTimeout(() => {
          reject(new Error('TIMEOUT_CAMERA'));
        }, ADAPTIVE_CONFIG.cameraTimeout);
      });
      
      await Promise.race([startPromise, timeoutPromise]);
      
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current);
        initTimeoutRef.current = null;
      }
      
      setScannerState(SCANNER_STATES.READY);
      setCameraInitAttempts(0);
      
    } catch (error) {
      console.error('Erreur initialisation caméra:', error);
      
      if (initTimeoutRef.current) {
        clearTimeout(initTimeoutRef.current);
        initTimeoutRef.current = null;
      }
      
      if (error.message === 'TIMEOUT_CAMERA' || cameraInitAttempts >= 2) {
        setScannerState(SCANNER_STATES.FALLBACK);
        setMode('photo');
        
        if (device.isIOS) {
          setShowIOSGuide(true);
        }
        
        toast('Mode photo activé - Prenez une photo du QR code', {
          icon: <Camera className="h-4 w-4" />,
          duration: 5000
        });
      } else {
        setCameraInitAttempts(prev => prev + 1);
        setCameraError('Nouvelle tentative...');
        
        retryTimeoutRef.current = setTimeout(() => {
          if (mountedRef.current) {
            initializeCamera(cameraId);
          }
        }, device.isMobile ? 2000 : 1000);
      }
    }
  }, [cleanupCamera, cameraInitAttempts]);

  // =====================================================
  // DEMANDE DE PERMISSION DIRECTE (POUR MOBILE)
  // =====================================================
  const requestCameraPermission = useCallback(async () => {
    if (permissionRequestedRef.current) return;
    permissionRequestedRef.current = true;
    
    setScannerState(SCANNER_STATES.REQUESTING);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      
      stream.getTracks().forEach(track => track.stop());
      
      const cameraId = await loadCameras();
      await initializeCamera(cameraId);
      
    } catch (error) {
      console.error('Permission refusée ou erreur:', error);
      setScannerState(SCANNER_STATES.FALLBACK);
      setMode('photo');
      
      toast.error('Accès caméra refusé. Mode photo activé.');
    } finally {
      permissionRequestedRef.current = false;
    }
  }, [initializeCamera]);

  // =====================================================
  // DÉMARRAGE DU SCAN CONTINU
  // =====================================================
  useEffect(() => {
    if (mode === 'continuous' && scannerContainerRef.current && !html5QrCodeRef.current) {
      const checkContainer = () => {
        if (scannerContainerRef.current && scannerContainerRef.current.children.length > 0) {
          setVideoElementReady(true);
        } else {
          setTimeout(checkContainer, 100);
        }
      };
      checkContainer();
    }
  }, [mode]);

  useEffect(() => {
    if (mode === 'continuous' && videoElementReady) {
      requestCameraPermission();
    }
    
    return () => {
      if (mode === 'continuous') {
        cleanupCamera();
      }
    };
  }, [mode, videoElementReady, requestCameraPermission, cleanupCamera]);

  // =====================================================
  // CHARGEMENT DES CAMÉRAS
  // =====================================================
  const loadCameras = useCallback(async () => {
    try {
      const devices = await Html5Qrcode.getCameras();
      setCameras(devices || []);
      
      if (devices && devices.length > 0) {
        const backCamera = devices.find(d => 
          d.label.toLowerCase().includes('back') || 
          d.label.toLowerCase().includes('arrière') ||
          d.label.toLowerCase().includes('environment')
        );
        const selectedCamera = backCamera ? backCamera.id : devices[0].id;
        setCurrentCamera(selectedCamera);
        return selectedCamera;
      }
      return null;
    } catch (error) {
      console.error('Erreur chargement caméras:', error);
      return null;
    }
  }, []);

  // =====================================================
  // CHANGEMENT DE CAMÉRA
  // =====================================================
  const switchCamera = useCallback(async () => {
    if (cameras.length < 2) {
      toast('Une seule caméra disponible');
      return;
    }
    
    const currentIndex = cameras.findIndex(c => c.id === currentCamera);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCamera = cameras[nextIndex];
    
    setCurrentCamera(nextCamera.id);
    setScannerState(SCANNER_STATES.STARTING);
    await initializeCamera(nextCamera.id);
  }, [cameras, currentCamera, initializeCamera]);

  // =====================================================
  // TOGGLE FLASH
  // =====================================================
  const toggleFlash = useCallback(async () => {
    if (!html5QrCodeRef.current) return;
    
    try {
      const newState = !isFlashOn;
      await html5QrCodeRef.current.applyVideoConstraints({
        advanced: [{ torch: newState }]
      });
      setIsFlashOn(newState);
      toast(newState ? 'Flash activé' : 'Flash désactivé');
    } catch (error) {
      toast.error('Flash non disponible');
    }
  }, [isFlashOn]);

  // =====================================================
  // EXTRACTION DE L'ID DU TICKET
  // =====================================================
  const extractTicketId = (decodedText) => {
    if (!decodedText) return null;
    
    let cleaned = decodedText.replace(/[\s\n\r\t]/g, '').trim();
    
    const urlMatch = cleaned.match(/\/(?:verify|scan)\/([a-f0-9-]+|[A-Z0-9]{24})/i);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1].toUpperCase();
    }
    
    const code24Match = cleaned.match(/([A-Z0-9]{24})/i);
    if (code24Match && code24Match[1]) {
      return code24Match[1].toUpperCase();
    }
    
    const uuidMatch = cleaned.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (uuidMatch && uuidMatch[1]) {
      return uuidMatch[1].toLowerCase();
    }
    
    if (cleaned.length === 24 && /^[A-Z0-9]{24}$/i.test(cleaned)) {
      return cleaned.toUpperCase();
    }
    
    return null;
  };

  // =====================================================
  // TRAITEMENT DU SCAN
  // =====================================================
  const handleScanSuccess = async (ticketId, isRetry = false) => {
    if (scanInProgress.current) return;
    
    const now = Date.now();
    if (now - lastScanTimeRef.current < ADAPTIVE_CONFIG.scanCooldown) return;
    lastScanTimeRef.current = now;
    
    scanInProgress.current = true;
    const scanId = Date.now();
    currentScanId.current = scanId;
    
    try {
      const { data, error } = await supabase
        .rpc('scan_ticket', { p_identifier: ticketId });

      if (error) throw error;

      if (currentScanId.current !== scanId) return;

      const result = { 
        id: scanId, 
        timestamp: new Date(), 
        ...data,
        ticketId
      };
      
      setLastResult(result);
      setScanHistory(prev => [result, ...prev].slice(0, 20));
      
      if (profile?.role === 'agent' && profile?.id && data.success) {
        supabase
          .from('agents')
          .update({
            last_scan_at: new Date().toISOString(),
            total_scans: (profile.total_scans || 0) + 1
          })
          .eq('id', profile.id)
          .then(() => {})
          .catch(() => {});
      }

      if (data.success) {
        if (navigator.vibrate) navigator.vibrate(device.isMobile ? [100, 50, 100] : 100);
        toast.success(`✅ ${data.nom_acheteur || data.nom_utilisateur || 'Accès autorisé'}`, { 
          duration: 2000
        });
      } else {
        if (navigator.vibrate) navigator.vibrate(device.isMobile ? [100, 100, 100] : [100, 100]);
        toast.error(data.error || '❌ Accès refusé', { duration: 2500 });
      }

    } catch (error) {
      console.error('❌ Erreur scan:', error);
      
      setLastResult({
        id: scanId,
        timestamp: new Date(),
        success: false,
        error: error.message || 'Erreur technique',
        ticketId
      });
      
      toast.error('Erreur lors du scan');
      
    } finally {
      setTimeout(() => {
        if (currentScanId.current === scanId) {
          scanInProgress.current = false;
          currentScanId.current = null;
        }
      }, 800);
    }
  };

  // =====================================================
  // LECTURE QR CODE DEPUIS IMAGE
  // =====================================================
  const readQRCodeFromImage = async (imageFile) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      const timeout = setTimeout(() => {
        reject(new Error('Timeout lors de la lecture'));
      }, 15000);
      
      reader.onload = (e) => {
        const img = new Image();
        img.src = e.target.result;
        
        img.onload = () => {
          clearTimeout(timeout);
          
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          
          let width = img.width;
          let height = img.height;
          const maxSize = 1200;
          
          if (width > maxSize || height > maxSize) {
            const ratio = Math.min(maxSize / width, maxSize / height);
            width = Math.floor(width * ratio);
            height = Math.floor(height * ratio);
          }
          
          canvas.width = width;
          canvas.height = height;
          ctx.drawImage(img, 0, 0, width, height);
          
          try {
            const imageData = ctx.getImageData(0, 0, width, height);
            
            let code = jsQR(imageData.data, width, height, {
              inversionAttempts: 'attemptBoth'
            });
            
            if (code) {
              const ticketId = extractTicketId(code.data);
              if (ticketId) {
                resolve(ticketId);
                return;
              }
            }
            
            reject(new Error('Aucun QR code valide trouvé'));
            
          } catch (error) {
            reject(error);
          }
        };
        
        img.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('Format d\'image non supporté'));
        };
      };
      
      reader.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Erreur de lecture du fichier'));
      };
      
      reader.readAsDataURL(imageFile);
    });
  };

  // =====================================================
  // CAPTURE AVEC APPAREIL PHOTO
  // =====================================================
  const handleCameraCapture = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 20 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 20 Mo');
      return;
    }
    
    setCapturedImage(file);
    setCapturedPreview(URL.createObjectURL(file));
  };

  // =====================================================
  // VALIDER LA PHOTO CAPTURÉE
  // =====================================================
  const handleValidateCapture = async () => {
    if (!capturedImage) {
      toast.error('Veuillez d\'abord prendre une photo');
      return;
    }
    
    setProcessing(true);
    
    try {
      const ticketId = await readQRCodeFromImage(capturedImage);
      
      if (ticketId) {
        await handleScanSuccess(ticketId);
        
        setCapturedImage(null);
        setCapturedPreview(null);
        if (cameraInputRef.current) cameraInputRef.current.value = '';
      } else {
        toast.error('Aucun QR code valide trouvé dans l\'image');
      }
    } catch (error) {
      console.error('Erreur lecture QR:', error);
      toast.error(error.message || 'Aucun QR code trouvé');
    } finally {
      setProcessing(false);
    }
  };

  // =====================================================
  // UPLOAD D'IMAGE
  // =====================================================
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 20 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 20 Mo');
      return;
    }
    
    setCapturedImage(file);
    setCapturedPreview(URL.createObjectURL(file));
    setShowUpload(false);
  };

  // =====================================================
  // RÉINITIALISER LA CAMÉRA
  // =====================================================
  const handleRetakePhoto = () => {
    setCapturedImage(null);
    setCapturedPreview(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // =====================================================
  // FORCER LE RÉESSAI DE LA CAMÉRA
  // =====================================================
  const handleForceRetryCamera = async () => {
    setScannerState(SCANNER_STATES.REQUESTING);
    setCameraError(null);
    setCameraInitAttempts(0);
    
    await cleanupCamera();
    
    setTimeout(async () => {
      const cameraId = await loadCameras();
      await initializeCamera(cameraId);
    }, device.isMobile ? 300 : 200);
  };

  // =====================================================
  // QUITTER
  // =====================================================
  const stopAndExit = () => {
    cleanupCamera();
    navigate(profile?.role === 'admin' ? '/admin/dashboard' : 
             profile?.role === 'organisateur' ? '/organisateur/dashboard' : 
             '/agent/dashboard');
  };

  // =====================================================
  // FORMATAGE HEURE
  // =====================================================
  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  // =====================================================
  // RENDU DU CONTENU DU SCANNER
  // =====================================================
  const renderScannerContent = () => {
    const buttonMinHeight = ADAPTIVE_CONFIG.buttonMinHeight;
    
    if (scannerState === SCANNER_STATES.REQUESTING || scannerState === SCANNER_STATES.STARTING) {
      return (
        <div className="text-center py-12">
          <Loader className="h-12 w-12 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">
            {scannerState === SCANNER_STATES.REQUESTING ? 'Demande d\'accès à la caméra...' : 'Initialisation de la caméra...'}
          </p>
          {device.isIOS && scannerState === SCANNER_STATES.REQUESTING && (
            <p className="text-yellow-500 text-sm mt-4">
              Sur iOS, autorisez l'accès à la caméra dans les réglages
            </p>
          )}
          {cameraError && (
            <p className="text-yellow-500 text-sm mt-2">{cameraError}</p>
          )}
          {scannerState === SCANNER_STATES.REQUESTING && (
            <button
              onClick={() => {
                setScannerState(SCANNER_STATES.FALLBACK);
                setMode('photo');
              }}
              className="mt-6 text-festival-yellow text-sm hover:underline"
            >
              Passer en mode photo
            </button>
          )}
        </div>
      );
    }
    
    if (scannerState === SCANNER_STATES.ATTACHING) {
      return (
        <div className="text-center py-12">
          <Loader className="h-12 w-12 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Préparation du flux vidéo...</p>
        </div>
      );
    }
    
    if (scannerState === SCANNER_STATES.READY && !showUpload) {
      return (
        <div className="text-center">
          <div className="relative">
            <div 
              ref={scannerContainerRef}
              id="scanner-container"
              className="w-full rounded-xl overflow-hidden"
              style={{ minHeight: device.isMobile ? '300px' : '400px', background: '#000' }}
            />
            
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="relative" style={{ 
                width: ADAPTIVE_CONFIG.qrbox.width, 
                height: ADAPTIVE_CONFIG.qrbox.height 
              }}>
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-festival-yellow rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-festival-yellow rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-festival-yellow rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-festival-yellow rounded-br-lg" />
                
                <div className="absolute left-0 right-0 h-0.5 bg-festival-yellow animate-scan" 
                     style={{ 
                       animation: 'scan 2s linear infinite',
                       boxShadow: '0 0 10px #FFD700'
                     }} />
              </div>
            </div>
          </div>
          
          <div className="flex justify-center gap-4 mt-4">
            {cameras.length > 1 && (
              <button
                onClick={switchCamera}
                className="p-3 bg-festival-gray/50 text-white rounded-full hover:bg-festival-gray transition"
                style={{ minHeight: buttonMinHeight, minWidth: buttonMinHeight }}
                title="Changer de caméra"
              >
                <SwitchCamera className="h-5 w-5" />
              </button>
            )}
            
            {torchAvailable && (
              <button
                onClick={toggleFlash}
                className={`p-3 rounded-full transition ${
                  isFlashOn 
                    ? 'bg-festival-yellow text-festival-black' 
                    : 'bg-festival-gray/50 text-white hover:bg-festival-gray'
                }`}
                style={{ minHeight: buttonMinHeight, minWidth: buttonMinHeight }}
                title={isFlashOn ? 'Désactiver le flash' : 'Activer le flash'}
              >
                <Zap className="h-5 w-5" />
              </button>
            )}
            
            <button
              onClick={() => setShowUpload(true)}
              className="p-3 bg-festival-gray/50 text-white rounded-full hover:bg-festival-gray transition"
              style={{ minHeight: buttonMinHeight, minWidth: buttonMinHeight }}
              title="Uploader une image"
            >
              <Upload className="h-5 w-5" />
            </button>
          </div>
          
          <p className="text-xs text-gray-500 mt-4">
            Placez le QR code dans le cadre - Détection automatique
          </p>
          
          {isOffline && (
            <div className="mt-3 p-2 bg-yellow-500/20 border border-yellow-500/30 rounded-lg inline-flex items-center gap-2">
              <WifiOff className="h-3 w-3 text-yellow-500" />
              <span className="text-yellow-500 text-xs">Mode hors ligne</span>
              {pendingScans.length > 0 && (
                <span className="text-yellow-500 text-xs">({pendingScans.length} en attente)</span>
              )}
            </div>
          )}
        </div>
      );
    }
    
    if ((scannerState === SCANNER_STATES.FALLBACK || scannerState === SCANNER_STATES.ERROR) && !showUpload) {
      return (
        <div className="text-center">
          {showIOSGuide && device.isIOS && (
            <div className="mb-4 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <p className="text-blue-400 text-sm flex items-center justify-center gap-2">
                <Info className="h-4 w-4" />
                Sur iOS, utilisez le mode photo pour scanner
              </p>
            </div>
          )}
          
          <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <p className="text-yellow-500 text-sm flex items-center justify-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Scan continu indisponible - Utilisez le mode photo
            </p>
          </div>
          
          <h3 className="text-lg font-bold text-white mb-4 flex items-center justify-center gap-2">
            <Camera className="h-5 w-5 text-festival-yellow" />
            Capture photo
          </h3>
          
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleCameraCapture}
            className="hidden"
            id="camera-photo-input"
          />
          
          {!capturedPreview ? (
            <>
              <label
                htmlFor="camera-photo-input"
                className="block bg-gradient-to-r from-festival-yellow to-yellow-600 text-festival-black px-6 py-8 rounded-xl font-bold text-lg hover:opacity-90 transition cursor-pointer"
                style={{ minHeight: buttonMinHeight * 2 }}
              >
                <Camera className="h-12 w-12 mx-auto mb-3" />
                {device.isMobile ? 'Prendre une photo' : 'Prendre une photo du QR code'}
              </label>
              
              {!device.isIOS && (
                <button
                  onClick={handleForceRetryCamera}
                  className="mt-4 text-festival-yellow text-sm hover:underline flex items-center gap-1 mx-auto"
                >
                  <RefreshCw className="h-3 w-3" />
                  Réessayer le scan continu
                </button>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="relative">
                <img
                  src={capturedPreview}
                  alt="Photo capturée"
                  className="max-h-64 mx-auto rounded-lg border-2 border-festival-yellow"
                />
                <button
                  onClick={handleRetakePhoto}
                  className="absolute top-2 right-2 bg-festival-red text-white p-2 rounded-full hover:bg-red-600 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleRetakePhoto}
                  disabled={processing}
                  className="px-6 py-3 bg-festival-gray text-white rounded-lg hover:bg-festival-gray/80 transition disabled:opacity-50"
                  style={{ minHeight: buttonMinHeight }}
                >
                  <RefreshCw className="h-5 w-5 inline mr-2" />
                  Reprendre
                </button>
                <button
                  onClick={handleValidateCapture}
                  disabled={processing}
                  className="px-6 py-3 bg-festival-yellow text-festival-black font-bold rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-2"
                  style={{ minHeight: buttonMinHeight }}
                >
                  {processing ? (
                    <>
                      <Loader className="h-5 w-5 animate-spin" />
                      Analyse...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5" />
                      Valider
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }
    
    if (showUpload) {
      return (
        <div className="text-center">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center justify-center gap-2">
            <ImageIcon className="h-5 w-5 text-festival-yellow" />
            Uploader une image
          </h3>
          
          {!capturedPreview ? (
            <div className="border-2 border-dashed border-festival-gray rounded-lg p-8 hover:border-festival-yellow transition relative">
              <Upload className="h-12 w-12 text-gray-500 mx-auto mb-4" />
              <p className="text-gray-400 mb-2">Cliquez pour choisir une image</p>
              <p className="text-sm text-gray-500">PNG, JPG (max 20 Mo)</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          ) : (
            <div>
              <img src={capturedPreview} alt="Upload" className="max-h-64 mx-auto rounded-lg mb-4" />
              <div className="flex gap-3 justify-center">
                <button
                  onClick={handleRetakePhoto}
                  className="bg-festival-red/20 text-festival-red px-4 py-2 rounded-lg hover:bg-festival-red/30 transition"
                >
                  Supprimer
                </button>
                <button
                  onClick={handleValidateCapture}
                  disabled={processing}
                  className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50"
                >
                  {processing ? 'Analyse...' : 'Lire le QR code'}
                </button>
              </div>
            </div>
          )}
          
          <button
            onClick={() => {
              setShowUpload(false);
              setCapturedImage(null);
              setCapturedPreview(null);
            }}
            className="mt-4 text-gray-400 hover:text-festival-yellow transition"
          >
            ← Retour
          </button>
        </div>
      );
    }
    
    return null;
  };

  // =====================================================
  // RENDU PRINCIPAL
  // =====================================================
  return (
    <div className="min-h-screen bg-festival-black">
      <div className="bg-festival-dark border-b border-festival-gray p-4 sticky top-0 z-40">
        <div className="container mx-auto flex items-center justify-between">
          <button
            onClick={stopAndExit}
            className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition"
            style={{ minHeight: 44, minWidth: 44 }}
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline">Quitter</span>
          </button>
          
          <div className="text-center">
            <h1 className="text-xl font-bold text-white">Scanner</h1>
            <div className="flex items-center justify-center gap-2 mt-1">
              <button
                onClick={() => {
                  setMode('continuous');
                  setShowUpload(false);
                  setScannerState(SCANNER_STATES.REQUESTING);
                  setVideoElementReady(false);
                  permissionRequestedRef.current = false;
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  mode === 'continuous' && scannerState !== SCANNER_STATES.FALLBACK
                    ? 'bg-festival-yellow text-festival-black' 
                    : 'bg-festival-gray/50 text-gray-400 hover:text-white'
                }`}
                style={{ minHeight: 32 }}
              >
                <QrCode className="h-3 w-3 inline mr-1" />
                Scan continu
              </button>
              <button
                onClick={() => {
                  setMode('photo');
                  setScannerState(SCANNER_STATES.FALLBACK);
                  cleanupCamera();
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium transition ${
                  mode === 'photo' || scannerState === SCANNER_STATES.FALLBACK
                    ? 'bg-festival-yellow text-festival-black' 
                    : 'bg-festival-gray/50 text-gray-400 hover:text-white'
                }`}
                style={{ minHeight: 32 }}
              >
                <Camera className="h-3 w-3 inline mr-1" />
                Photo
              </button>
            </div>
          </div>
          
          <div className="flex gap-2">
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition"
              style={{ minHeight: 44, minWidth: 44 }}
              title="Uploader une image"
            >
              <Upload className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray">
              {renderScannerContent()}
              
              {lastResult && (
                <div className={`mt-6 p-4 rounded-lg ${
                  lastResult.success 
                    ? 'bg-green-500/20 border border-green-500/30' 
                    : 'bg-festival-red/20 border border-festival-red/30'
                }`}>
                  <div className="flex items-center gap-3">
                    {lastResult.success ? (
                      <CheckCircle className="h-8 w-8 text-green-500" />
                    ) : (
                      <XCircle className="h-8 w-8 text-festival-red" />
                    )}
                    <div className="text-left flex-1">
                      <p className={`font-bold ${
                        lastResult.success ? 'text-green-500' : 'text-festival-red'
                      }`}>
                        {lastResult.success ? '✅ Accès autorisé' : '❌ Accès refusé'}
                        {lastResult.offline && ' (Hors ligne)'}
                      </p>
                      {lastResult.success ? (
                        <>
                          <p className="text-sm text-white">
                            {lastResult.nom_acheteur || lastResult.nom_utilisateur}
                          </p>
                          <p className="text-xs text-gray-400">{lastResult.evenement_nom}</p>
                        </>
                      ) : (
                        <p className="text-sm text-gray-300">{lastResult.error}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-1 space-y-6">
            <div className="bg-festival-dark rounded-xl p-5 border border-festival-gray">
              <div className="flex items-center gap-2 mb-4">
                <History className="h-5 w-5 text-festival-yellow" />
                <h2 className="text-lg font-bold text-white">Derniers scans</h2>
                <span className="ml-auto text-xs text-gray-500">{scanHistory.length}</span>
              </div>
              
              {scanHistory.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucun scan</p>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {scanHistory.map((scan) => (
                    <div
                      key={scan.id}
                      className={`p-3 rounded-lg transition ${
                        scan.success 
                          ? 'bg-green-500/10 border border-green-500/30' 
                          : 'bg-festival-red/10 border border-festival-red/30'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-xs font-bold ${
                          scan.success ? 'text-green-500' : 'text-festival-red'
                        }`}>
                          {scan.success ? '✅ VALIDE' : '❌ REFUSÉ'}
                        </span>
                        <span className="text-xs text-gray-500">{formatTime(scan.timestamp)}</span>
                      </div>
                      {scan.success ? (
                        <>
                          <p className="text-sm text-white">
                            {scan.nom_acheteur || scan.nom_utilisateur || 'Client'}
                          </p>
                          <p className="text-xs text-gray-400 truncate">{scan.evenement_nom}</p>
                        </>
                      ) : (
                        <p className="text-xs text-gray-400 truncate">{scan.error}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-festival-dark rounded-xl p-5 border border-festival-gray">
              <h3 className="text-white font-bold mb-3 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-festival-yellow" />
                Instructions
              </h3>
              
              {device.isIOS ? (
                <ul className="space-y-2 text-sm text-gray-400">
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">📸</span>
                    Sur iOS, utilisez le mode "Photo"
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">✅</span>
                    Prenez une photo nette du QR code
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">📁</span>
                    Ou uploadez une image existante
                  </li>
                </ul>
              ) : (
                <ul className="space-y-2 text-sm text-gray-400">
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">📱</span>
                    Placez le QR code dans le cadre
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">⚡</span>
                    Détection automatique immédiate
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-festival-yellow">📳</span>
                    Vibration à chaque scan
                  </li>
                </ul>
              )}
              
              {isOffline && (
                <div className="mt-4 p-3 bg-yellow-500/10 rounded-lg">
                  <p className="text-yellow-500 text-xs flex items-center gap-2">
                    <WifiOff className="h-3 w-3" />
                    Mode hors ligne actif
                  </p>
                </div>
              )}
            </div>

            {profile?.role === 'agent' && (
              <button
                onClick={signOut}
                className="w-full bg-festival-red/20 text-festival-red py-3 rounded-lg font-bold hover:bg-festival-red/30 transition flex items-center justify-center gap-2"
                style={{ minHeight: 48 }}
              >
                <LogOut className="h-5 w-5" /> Se déconnecter
              </button>
            )}
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes scan {
          0% { top: 0; opacity: 0.8; }
          50% { top: calc(100% - 2px); opacity: 1; }
          100% { top: 0; opacity: 0.8; }
        }
        .animate-scan {
          animation: scan 2s linear infinite;
        }
      `}</style>
    </div>
  );
}