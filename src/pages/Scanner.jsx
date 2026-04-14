import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  CheckCircle, XCircle, ArrowLeft, 
  History, Upload, Loader, LogOut,
  Camera, AlertCircle, RefreshCw,
  Smartphone, AlertTriangle
} from 'lucide-react';
import toast from 'react-hot-toast';
import jsQR from 'jsqr';

export default function Scanner() {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  
  const [lastResult, setLastResult] = useState(null);
  const [scanHistory, setScanHistory] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
  const [capturedPreview, setCapturedPreview] = useState(null);
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const [showUpload, setShowUpload] = useState(false);
  
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const scanInProgress = useRef(false);
  const currentScanId = useRef(null);

  // =====================================================
  // EXTRACTION DE L'ID DU TICKET
  // =====================================================
  const extractTicketId = (decodedText) => {
    console.log('📱 QR Code brut:', decodedText);
    
    if (!decodedText) return null;
    
    let cleaned = decodedText.replace(/[\s\n\r\t]/g, '').trim();
    
    // 1. Extraire depuis une URL /verify/ ou /scan/
    const urlMatch = cleaned.match(/\/(?:verify|scan)\/([a-f0-9-]+|[A-Z0-9]{24})(?:\?|$)/i);
    if (urlMatch && urlMatch[1]) {
      console.log('📱 Extrait depuis URL:', urlMatch[1]);
      return urlMatch[1];
    }
    
    // 2. Code à 24 caractères
    const code24Pattern = /([A-Z0-9]{24})/i;
    const code24Match = cleaned.match(code24Pattern);
    if (code24Match && code24Match[1]) {
      console.log('📱 Code 24 caractères détecté:', code24Match[1]);
      return code24Match[1].toUpperCase();
    }
    
    // 3. UUID
    const uuidPattern = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
    const uuidMatch = cleaned.match(uuidPattern);
    if (uuidMatch && uuidMatch[1]) {
      console.log('📱 UUID détecté:', uuidMatch[1]);
      return uuidMatch[1].toLowerCase();
    }
    
    // 4. Code direct
    if (cleaned.length === 24 && /^[A-Z0-9]{24}$/i.test(cleaned)) {
      console.log('📱 Code 24 caractères direct:', cleaned);
      return cleaned.toUpperCase();
    }
    
    return null;
  };

  // =====================================================
  // LECTURE DU QR CODE DEPUIS UNE IMAGE
  // =====================================================
  const readQRCodeFromImage = async (imageFile) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const imageUrl = e.target.result;
        const img = new Image();
        img.src = imageUrl;
        
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');
          canvas.width = img.width;
          canvas.height = img.height;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          try {
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, canvas.width, canvas.height);
            
            if (code) {
              const ticketId = extractTicketId(code.data);
              if (ticketId) {
                resolve(ticketId);
              } else {
                reject(new Error('QR code invalide'));
              }
            } else {
              reject(new Error('Aucun QR code trouvé dans l\'image'));
            }
          } catch (error) { 
            reject(error); 
          }
        };
        img.onerror = () => reject(new Error('Erreur de chargement de l\'image'));
      };
      reader.readAsDataURL(imageFile);
    });
  };

  // =====================================================
  // TRAITEMENT DU SCAN
  // =====================================================
  const handleScanSuccess = async (ticketId) => {
    if (scanInProgress.current) return;
    if (lastResult && Date.now() - lastResult.timestamp < 2000) return;

    scanInProgress.current = true;
    const scanId = Date.now();
    currentScanId.current = scanId;

    try {
      console.log('🎫 Scan du ticket:', ticketId);
      
      if (navigator.vibrate) navigator.vibrate(100);

      const { data, error } = await supabase
        .rpc('scan_ticket', { p_identifier: ticketId });

      if (error) throw error;

      if (currentScanId.current !== scanId) return;

      const result = { 
        id: Date.now(), 
        timestamp: new Date(), 
        ...data,
        ticketId: ticketId
      };
      setLastResult(result);
      setScanHistory(prev => [result, ...prev].slice(0, 10));

      if (profile?.role === 'agent' && profile?.id) {
        try {
          await supabase
            .from('agents')
            .update({
              last_scan_at: new Date().toISOString(),
              total_scans: (profile.total_scans || 0) + 1
            })
            .eq('id', profile.id);
        } catch (e) {
          console.error('Erreur update stats:', e);
        }
      }

      if (data.success) {
        if (navigator.vibrate) navigator.vibrate(200);
        toast.success(`✅ Entrée autorisée pour ${data.nom_acheteur || data.nom_utilisateur || 'le client'}`, { duration: 3000 });
      } else {
        if (navigator.vibrate) navigator.vibrate([100, 100, 100]);
        toast.error(data.error || '❌ Accès refusé', { duration: 4000 });
      }

      // Nettoyer l'image capturée après le scan
      setCapturedImage(null);
      setCapturedPreview(null);
      if (cameraInputRef.current) cameraInputRef.current.value = '';

    } catch (error) {
      console.error('❌ Erreur scan:', error);
      toast.error('Erreur lors du scan');
      
      setLastResult({
        id: Date.now(),
        timestamp: new Date(),
        success: false,
        error: error.message || 'Erreur technique',
        ticketId: ticketId
      });
      
    } finally {
      setTimeout(() => {
        if (currentScanId.current === scanId) {
          scanInProgress.current = false;
          currentScanId.current = null;
        }
      }, 1500);
    }
  };

  // =====================================================
  // CAPTURE AVEC L'APPAREIL PHOTO
  // =====================================================
  const handleCameraCapture = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Vérifier la taille (max 10 Mo)
    if (file.size > 10 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 10 Mo');
      return;
    }
    
    // Vérifier le type
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez capturer une image');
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
        toast.success('QR code détecté !');
        await handleScanSuccess(ticketId);
      } else {
        toast.error('Aucun QR code valide trouvé dans l\'image');
        // On garde l'image pour permettre de réessayer ou changer
      }
    } catch (error) {
      console.error('Erreur lecture QR:', error);
      toast.error(error.message || 'Aucun QR code trouvé');
    } finally {
      setProcessing(false);
    }
  };

  // =====================================================
  // UPLOAD D'IMAGE (FALLBACK)
  // =====================================================
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 10 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 10 Mo');
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez uploader une image');
      return;
    }
    
    setUploadedImage(file);
    setUploadPreview(URL.createObjectURL(file));
  };

  const processUploadedImage = async () => {
    if (!uploadedImage) {
      toast.error('Veuillez uploader une image');
      return;
    }
    
    setProcessing(true);
    
    try {
      const ticketId = await readQRCodeFromImage(uploadedImage);
      if (ticketId) {
        toast.success('QR code détecté !');
        await handleScanSuccess(ticketId);
        setShowUpload(false);
        setUploadedImage(null);
        setUploadPreview(null);
      } else {
        toast.error('Aucun QR code valide trouvé');
      }
    } catch (error) {
      toast.error(error.message || 'Aucun QR code trouvé');
    } finally {
      setProcessing(false);
    }
  };

  // =====================================================
  // RÉINITIALISER LA CAMÉRA POUR UNE NOUVELLE PHOTO
  // =====================================================
  const handleRetakePhoto = () => {
    setCapturedImage(null);
    setCapturedPreview(null);
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const stopAndExit = () => {
    navigate(profile?.role === 'admin' ? '/admin/dashboard' : 
             profile?.role === 'organisateur' ? '/organisateur/dashboard' : 
             '/agent/dashboard');
  };

  const formatTime = (date) => {
    return new Date(date).toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  return (
    <div className="min-h-screen bg-festival-black">
      <div className="bg-festival-dark border-b border-festival-gray p-4">
        <div className="container mx-auto flex items-center justify-between">
          <button
            onClick={stopAndExit}
            className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition"
          >
            <ArrowLeft className="h-5 w-5" />
            Quitter
          </button>
          <div className="text-center">
            <h1 className="text-xl font-bold text-white">Scanner de Tickets</h1>
            {profile?.role === 'agent' && (
              <p className="text-xs text-festival-yellow">Mode Agent</p>
            )}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="flex items-center gap-2 text-gray-400 hover:text-festival-yellow transition"
              title="Uploader une image"
            >
              <Upload className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              {!showUpload ? (
                <div className="text-center">
                  <h3 className="text-xl font-bold text-white mb-4">
                    📸 Scanner un ticket
                  </h3>
                  <p className="text-gray-400 mb-6">
                    Prenez une photo du QR code pour valider l'entrée
                  </p>

                  {/* Input caméra natif */}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleCameraCapture}
                    className="hidden"
                    id="camera-input"
                  />

                  {!capturedPreview ? (
                    <div className="space-y-6">
                      <label
                        htmlFor="camera-input"
                        className="block bg-festival-yellow text-festival-black px-8 py-6 rounded-xl font-bold text-lg hover:bg-yellow-400 transition cursor-pointer"
                      >
                        <Camera className="h-12 w-12 mx-auto mb-3" />
                        Ouvrir l'appareil photo
                      </label>
                      
                      <p className="text-sm text-gray-500">
                        Ou utilisez le bouton d'upload en haut à droite
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="relative">
                        <img
                          src={capturedPreview}
                          alt="Photo capturée"
                          className="max-h-64 mx-auto rounded-lg border-2 border-festival-yellow"
                        />
                      </div>
                      
                      <div className="flex gap-3 justify-center">
                        <button
                          onClick={handleRetakePhoto}
                          disabled={processing}
                          className="px-6 py-3 bg-festival-gray text-white rounded-lg hover:bg-festival-gray/80 transition disabled:opacity-50"
                        >
                          <RefreshCw className="h-5 w-5 inline mr-2" />
                          Reprendre
                        </button>
                        <button
                          onClick={handleValidateCapture}
                          disabled={processing}
                          className="px-6 py-3 bg-festival-yellow text-festival-black font-bold rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-2"
                        >
                          {processing ? (
                            <>
                              <Loader className="h-5 w-5 animate-spin" />
                              Analyse...
                            </>
                          ) : (
                            <>
                              <CheckCircle className="h-5 w-5" />
                              Valider ce ticket
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Résultat du dernier scan */}
                  {lastResult && (
                    <div className={`mt-6 p-4 rounded-lg ${
                      lastResult.success 
                        ? 'bg-green-500/20 border border-green-500' 
                        : 'bg-festival-red/20 border border-festival-red'
                    }`}>
                      <div className="flex items-center gap-3">
                        {lastResult.success ? (
                          <CheckCircle className="h-8 w-8 text-green-500" />
                        ) : (
                          <XCircle className="h-8 w-8 text-festival-red" />
                        )}
                        <div className="text-left">
                          <p className={`font-bold ${
                            lastResult.success ? 'text-green-500' : 'text-festival-red'
                          }`}>
                            {lastResult.success ? '✅ Accès autorisé' : '❌ Accès refusé'}
                          </p>
                          {lastResult.success ? (
                            <p className="text-sm text-gray-300">
                              {lastResult.nom_acheteur || lastResult.nom_utilisateur} - {lastResult.evenement_nom}
                            </p>
                          ) : (
                            <p className="text-sm text-gray-300">{lastResult.error}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center">
                  <h3 className="text-xl font-bold text-white mb-4">Scanner depuis une image</h3>
                  
                  {!uploadPreview ? (
                    <div className="border-2 border-dashed border-festival-gray rounded-lg p-8 hover:border-festival-yellow transition relative">
                      <Upload className="h-12 w-12 text-gray-500 mx-auto mb-4" />
                      <p className="text-gray-400 mb-2">Cliquez pour choisir une image</p>
                      <p className="text-sm text-gray-500">PNG, JPG (max 10 Mo)</p>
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
                      <img src={uploadPreview} alt="Upload" className="max-h-64 mx-auto rounded-lg mb-4" />
                      <div className="flex gap-3 justify-center mb-4">
                        <button
                          onClick={() => {
                            setUploadedImage(null);
                            setUploadPreview(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="bg-festival-red/20 text-festival-red px-4 py-2 rounded-lg hover:bg-festival-red/30 transition"
                        >
                          Supprimer
                        </button>
                      </div>
                      {!processing && (
                        <button
                          onClick={processUploadedImage}
                          className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition"
                        >
                          Lire le QR code
                        </button>
                      )}
                    </div>
                  )}
                  
                  {processing && (
                    <div className="mt-4">
                      <Loader className="h-5 w-5 text-festival-yellow animate-spin mx-auto" />
                      <span className="text-sm text-gray-400">Lecture...</span>
                    </div>
                  )}
                  
                  <button
                    onClick={() => {
                      setShowUpload(false);
                      setUploadedImage(null);
                      setUploadPreview(null);
                    }}
                    className="mt-4 text-gray-400 hover:text-festival-yellow transition"
                  >
                    ← Retour à l'appareil photo
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <div className="flex items-center gap-2 mb-4">
                <History className="h-5 w-5 text-festival-yellow" />
                <h2 className="text-lg font-bold text-white">Derniers scans</h2>
              </div>
              
              {scanHistory.length === 0 ? (
                <p className="text-gray-500 text-center py-8">Aucun scan</p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {scanHistory.map((scan) => (
                    <div
                      key={scan.id}
                      className={`p-3 rounded-lg ${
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
                            {scan.nom_acheteur || scan.nom_utilisateur}
                          </p>
                          <p className="text-xs text-gray-400">{scan.evenement_nom}</p>
                        </>
                      ) : (
                        <p className="text-xs text-gray-400">{scan.error}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 bg-festival-dark rounded-xl p-6 border border-festival-gray">
              <h3 className="text-white font-bold mb-3 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-festival-yellow" />
                Instructions
              </h3>
              <ul className="space-y-2 text-sm text-gray-400">
                <li className="flex items-start gap-2">
                  <span className="text-festival-yellow">📸</span>
                  Cliquez sur "Ouvrir l'appareil photo"
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-festival-yellow">🎫</span>
                  Prenez une photo claire du QR code
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-festival-yellow">✅</span>
                  Cliquez sur "Valider ce ticket"
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-festival-yellow">🔄</span>
                  La caméra se relance automatiquement
                </li>
              </ul>
            </div>

            {profile?.role === 'agent' && (
              <button
                onClick={signOut}
                className="w-full mt-6 bg-festival-red/20 text-festival-red py-3 rounded-lg font-bold hover:bg-festival-red/30 transition flex items-center justify-center gap-2"
              >
                <LogOut className="h-5 w-5" /> Se déconnecter
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}