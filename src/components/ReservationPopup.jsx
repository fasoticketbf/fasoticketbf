import React, { useState, useRef, useEffect, useCallback } from 'react';
import { X, Calendar, Clock, AlertCircle, Loader, Info, RefreshCw, LogIn, Minus, Plus } from 'lucide-react';
import { peutReserver, creerReservationsMultiples, getServerTime, supabase } from '../lib/supabase';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function ReservationPopup({ 
  isOpen, 
  onClose, 
  onConfirm, 
  ticket, 
  event, 
  clientId: propClientId,
  maxDate,
  nombreReservationsEnCours = 0
}) {
  // Vérification que useNavigate est bien dans un Router
  let navigate;
  try {
    navigate = useNavigate();
  } catch (error) {
    console.error('ReservationPopup doit être utilisé dans un Router');
    navigate = (path) => window.location.href = path;
  }
  
  const [loading, setLoading] = useState(false);
  const [serverTime, setServerTime] = useState(null);
  const [formData, setFormData] = useState({
    date: '',
    time: '20:00',
    quantite: 1
  });
  const [errors, setErrors] = useState({});
  const [validationResult, setValidationResult] = useState(null);
  const [clientId, setClientId] = useState(null);
  const [clientValid, setClientValid] = useState(false);
  const [checkingClient, setCheckingClient] = useState(true);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [maxQuantite, setMaxQuantite] = useState(1);
  
  const modalRef = useRef(null);
  const mountedRef = useRef(true);
  const confirmInProgress = useRef(false);

  const calculerMaxQuantite = useCallback(() => {
    if (!ticket) return 1;
    const stockReservable = Math.max(0, (ticket.stock || 0) - 1);
    const maxSelonClient = Math.max(0, 3 - nombreReservationsEnCours);
    const max = Math.min(3, stockReservable, maxSelonClient);
    return Math.max(1, max);
  }, [ticket, nombreReservationsEnCours]);

  useEffect(() => {
    const max = calculerMaxQuantite();
    setMaxQuantite(max);
    if (formData.quantite > max) {
      setFormData(prev => ({ ...prev, quantite: max }));
    }
  }, [calculerMaxQuantite, formData.quantite]);

  const getClientIdFromStorage = useCallback(() => {
    const sources = [
      () => propClientId,
      () => localStorage.getItem('reservation_client_id'),
      () => sessionStorage.getItem('reservation_client_id'),
      () => {
        const match = document.cookie.match(/reservation_client_id=([^;]+)/);
        return match ? match[1] : null;
      }
    ];
    
    for (const source of sources) {
      try {
        const id = source();
        if (id && id.trim().length > 0) {
          return id.trim();
        }
      } catch (e) {
        console.warn('Erreur lecture source:', e);
      }
    }
    return null;
  }, [propClientId]);

  const restoreClientSession = useCallback(async () => {
    const savedEmail = localStorage.getItem('reservation_client_email') || 
                       sessionStorage.getItem('reservation_client_email');
    if (!savedEmail) return null;
    
    try {
      const { data: clientData, error: clientError } = await supabase
        .from('client_reservations')
        .select('id, email, est_actif')
        .eq('email', savedEmail)
        .maybeSingle();
      
      if (!clientError && clientData) {
        localStorage.setItem('reservation_client_id', clientData.id);
        sessionStorage.setItem('reservation_client_id', clientData.id);
        localStorage.setItem('reservation_client_email', clientData.email);
        sessionStorage.setItem('reservation_client_email', clientData.email);
        document.cookie = `reservation_client_id=${clientData.id}; path=/; max-age=2592000`;
        return clientData.id;
      }
    } catch (e) {
      console.warn('Échec restauration silencieuse:', e);
    }
    return null;
  }, []);

  const verifyClientId = useCallback(async (idToVerify) => {
    if (!idToVerify) {
      return { valid: false, error: 'Aucun ID client trouvé' };
    }
    
    try {
      const result = await peutReserver(
        idToVerify,
        event?.id || '00000000-0000-0000-0000-000000000000',
        ticket?.id || '00000000-0000-0000-0000-000000000000',
        1
      );
      
      if (result && !result.peut_reserver && result.raison === 'Client invalide - ID non trouvé') {
        return { valid: false, error: 'Client invalide', needsLogin: true };
      }
      
      return { valid: true, error: null };
    } catch (error) {
      console.error('Erreur vérification client:', error);
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        return { valid: false, error: 'Erreur réseau', retry: true };
      }
      return { valid: false, error: error.message };
    }
  }, [event?.id, ticket?.id]);

  useEffect(() => {
    if (!isOpen) return;
    
    const checkClient = async () => {
      setCheckingClient(true);
      setNeedsLogin(false);
      
      let id = getClientIdFromStorage();
      if (!id) {
        id = await restoreClientSession();
      }
      
      if (!id) {
        setClientValid(false);
        setNeedsLogin(true);
        setCheckingClient(false);
        return;
      }
      
      setClientId(id);
      
      let valid = false;
      let needsLogin = false;
      let attempts = 0;
      const maxAttempts = 3;
      
      while (attempts < maxAttempts && !valid) {
        const result = await verifyClientId(id);
        
        if (result.valid) {
          valid = true;
          needsLogin = false;
          break;
        }
        
        if (result.needsLogin) {
          if (attempts === 0) {
            const restoredId = await restoreClientSession();
            if (restoredId && restoredId !== id) {
              id = restoredId;
              setClientId(restoredId);
              attempts++;
              continue;
            }
          }
          needsLogin = true;
          break;
        }
        
        if (result.retry) {
          attempts++;
          await new Promise(resolve => setTimeout(resolve, 1000 * attempts));
        } else {
          break;
        }
      }
      
      if (mountedRef.current) {
        setClientValid(valid);
        setNeedsLogin(needsLogin);
        setCheckingClient(false);
      }
    };
    
    checkClient();
  }, [isOpen, getClientIdFromStorage, verifyClientId, restoreClientSession]);

  useEffect(() => {
    if (isOpen) {
      fetchServerTime();
      
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const max = calculerMaxQuantite();
      
      setFormData({
        date: `${year}-${month}-${day}`,
        time: '20:00',
        quantite: Math.min(1, max)
      });
      setErrors({});
      setValidationResult(null);
    }
  }, [isOpen, calculerMaxQuantite]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target) && isOpen && !loading && !confirmInProgress.current) {
        handleClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, loading]);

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

  const fetchServerTime = async () => {
    try {
      const time = await getServerTime();
      if (mountedRef.current) {
        setServerTime(time);
      }
    } catch (error) {
      console.error('Erreur récupération heure serveur:', error);
    }
  };

  const handleClose = () => {
    if (!loading && !confirmInProgress.current) {
      onClose();
    }
  };

  const handleRedirectToLogin = () => {
    localStorage.setItem('reservation_redirect_after_login', window.location.pathname);
    localStorage.setItem('reservation_pending_ticket', JSON.stringify({
      eventId: event?.id,
      ticketId: ticket?.id,
      ticketName: ticket?.nom,
      eventName: event?.nom
    }));
    
    toast.error('Session expirée. Veuillez vous reconnecter.');
    
    // Navigation sécurisée
    if (navigate) {
      navigate('/login');
    } else {
      window.location.href = '/login';
    }
  };

  const handleQuantiteChange = (delta) => {
    const nouvelleQuantite = formData.quantite + delta;
    if (nouvelleQuantite >= 1 && nouvelleQuantite <= maxQuantite) {
      setFormData(prev => ({ ...prev, quantite: nouvelleQuantite }));
      setValidationResult(null);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
    setValidationResult(null);
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.date) newErrors.date = 'La date est requise';
    if (!formData.time) newErrors.time = 'L\'heure est requise';
    if (formData.quantite < 1) newErrors.quantite = 'La quantité doit être au moins 1';
    if (formData.quantite > maxQuantite) newErrors.quantite = `Maximum ${maxQuantite} ticket${maxQuantite > 1 ? 's' : ''}`;
    
    if (Object.keys(newErrors).length === 0) {
      const selectedDateTime = new Date(`${formData.date}T${formData.time}`);
      const now = serverTime || new Date();
      
      if (selectedDateTime <= now) {
        newErrors.date = 'La date limite doit être dans le futur';
      }
      
      if (maxDate && selectedDateTime > new Date(maxDate)) {
        newErrors.date = `La date limite ne peut pas dépasser le ${new Date(maxDate).toLocaleDateString('fr-FR')}`;
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCheckAvailability = async () => {
    if (!validateForm()) return;
    
    if (!clientValid || !clientId) {
      const id = getClientIdFromStorage();
      if (!id) {
        const restoredId = await restoreClientSession();
        if (!restoredId) {
          setNeedsLogin(true);
          return;
        }
        setClientId(restoredId);
        setClientValid(true);
      } else {
        const result = await verifyClientId(id);
        if (!result.valid) {
          setNeedsLogin(result.needsLogin || true);
          return;
        }
        setClientId(id);
        setClientValid(true);
      }
    }
    
    setLoading(true);
    
    try {
      const selectedDateTime = new Date(`${formData.date}T${formData.time}`);
      const currentId = clientId || getClientIdFromStorage();
      
      const result = await peutReserver(
        currentId,
        event.id,
        ticket.id,
        formData.quantite
      );
      
      if (!mountedRef.current) return;
      
      if (result.peut_reserver) {
        setValidationResult({
          success: true,
          message: `Réservation de ${formData.quantite} ticket${formData.quantite > 1 ? 's' : ''} possible`,
          dateLimite: selectedDateTime.toISOString(),
          quantite: formData.quantite
        });
      } else {
        setValidationResult({
          success: false,
          message: result.raison || 'Réservation impossible'
        });
        
        if (result.raison === 'Client invalide - ID non trouvé') {
          setNeedsLogin(true);
        }
      }
    } catch (error) {
      console.error('❌ Erreur vérification réservation:', error);
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        toast.error('Erreur réseau. Vérifiez votre connexion.');
      } else {
        toast.error('Erreur lors de la vérification');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!validationResult?.success) {
      toast.error('Veuillez d\'abord vérifier la disponibilité');
      return;
    }
    
    if (confirmInProgress.current) {
      toast.error('Réservation en cours...');
      return;
    }
    
    confirmInProgress.current = true;
    setLoading(true);
    
    let currentClientId = getClientIdFromStorage();
    
    if (!currentClientId) {
      const cookieMatch = document.cookie.match(/reservation_client_id=([^;]+)/);
      if (cookieMatch) {
        currentClientId = cookieMatch[1];
        localStorage.setItem('reservation_client_id', currentClientId);
        sessionStorage.setItem('reservation_client_id', currentClientId);
      }
    }
    
    if (!currentClientId) {
      const restoredId = await restoreClientSession();
      if (restoredId) {
        currentClientId = restoredId;
      }
    }
    
    if (!currentClientId) {
      setLoading(false);
      confirmInProgress.current = false;
      setNeedsLogin(true);
      toast.error('Session expirée. Veuillez vous reconnecter.');
      return;
    }
    
    setClientId(currentClientId);
    setClientValid(true);
    setNeedsLogin(false);
    
    try {
      const result = await creerReservationsMultiples(
        currentClientId,
        event.id,
        ticket.id,
        validationResult.dateLimite,
        formData.quantite
      );
      
      if (result && result.success) {
        if (mountedRef.current) {
          toast.success(`${formData.quantite} ticket${formData.quantite > 1 ? 's' : ''} réservé${formData.quantite > 1 ? 's' : ''} !`);
          
          if (onConfirm) {
            await onConfirm(validationResult.dateLimite, formData.quantite);
          }
          
          handleClose();
        }
      } else {
        const errorMsg = result?.results?.[0]?.error || 'Erreur lors de la réservation';
        
        if (errorMsg.includes('Client invalide') || errorMsg.includes('ID non trouvé')) {
          setNeedsLogin(true);
          toast.error('Session expirée. Veuillez vous reconnecter.');
        } else {
          toast.error(errorMsg);
        }
      }
    } catch (error) {
      console.error('❌ Erreur confirmation réservation:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        toast.error('Erreur réseau. Vérifiez votre connexion.');
      } else {
        toast.error('Erreur lors de la réservation');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
      setTimeout(() => {
        confirmInProgress.current = false;
      }, 1000);
    }
  };

  const handleRetryClientCheck = async () => {
    setCheckingClient(true);
    setNeedsLogin(false);
    
    let id = getClientIdFromStorage();
    if (!id) {
      id = await restoreClientSession();
    }
    
    if (!id) {
      setNeedsLogin(true);
      setCheckingClient(false);
      return;
    }
    
    setClientId(id);
    const result = await verifyClientId(id);
    
    if (mountedRef.current) {
      setClientValid(result.valid);
      setNeedsLogin(result.needsLogin || false);
      setCheckingClient(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getMaxDateInput = () => {
    if (!maxDate) return '';
    const date = new Date(maxDate);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getMinDateInput = () => {
    const today = serverTime || new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  if (!isOpen || !ticket || !event) return null;

  const stockReservable = Math.max(0, (ticket.stock || 0) - 1);
  const stockMessage = stockReservable <= 0 
    ? "Stock insuffisant pour réservation" 
    : `${stockReservable} ticket${stockReservable > 1 ? 's' : ''} réservable${stockReservable > 1 ? 's' : ''}`;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div ref={modalRef} className="bg-festival-dark rounded-xl w-full max-w-md border border-festival-gray">
        <div className="flex justify-between items-center p-5 border-b border-festival-gray">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-festival-yellow" />
            <h2 className="text-lg font-bold text-white">Réserver ce ticket</h2>
          </div>
          <button onClick={handleClose} disabled={loading} className="text-gray-400 hover:text-white transition disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-festival-black rounded-lg p-4">
            <h3 className="text-white font-bold mb-2">{event.nom}</h3>
            <p className="text-festival-yellow text-sm mb-2">{ticket.nom}</p>
            <div className="text-xs text-gray-400 space-y-1">
              <p>📅 {formatDate(event.date_event)}</p>
              <p>📍 {event.lieu}</p>
              <p>💰 {ticket.prix.toLocaleString()} FCFA / ticket</p>
              <p>📦 Stock disponible : {ticket.stock}</p>
              <p className={`${stockReservable <= 0 ? 'text-festival-red' : 'text-yellow-500'}`}>
                ⚠️ {stockMessage}
              </p>
            </div>
          </div>

          {needsLogin && (
            <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-white font-bold mb-1">Session expirée</p>
                  <p className="text-gray-400 text-sm mb-3">
                    Votre session a expiré. Veuillez vous reconnecter pour continuer.
                  </p>
                  <button
                    onClick={handleRedirectToLogin}
                    className="w-full bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center justify-center gap-2"
                  >
                    <LogIn className="h-4 w-4" />
                    Se reconnecter
                  </button>
                </div>
              </div>
            </div>
          )}

          {checkingClient && !needsLogin && (
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
              <div className="flex items-center justify-center gap-3">
                <Loader className="h-5 w-5 text-festival-yellow animate-spin" />
                <p className="text-gray-300 text-sm">Vérification de votre session...</p>
              </div>
            </div>
          )}

          {!checkingClient && !needsLogin && clientValid && (
            <>
              <div>
                <label className="block text-gray-300 mb-2 text-sm">
                  Date limite de réservation <span className="text-festival-red">*</span>
                </label>
                <p className="text-xs text-gray-400 mb-3">
                  Vous devez acheter vos tickets avant cette date.
                </p>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-gray-400 text-xs mb-1">Date</label>
                    <input
                      type="date"
                      name="date"
                      value={formData.date}
                      onChange={handleInputChange}
                      min={getMinDateInput()}
                      max={getMaxDateInput()}
                      className={`w-full bg-festival-black text-white px-3 py-2 rounded-lg border ${
                        errors.date ? 'border-festival-red' : 'border-festival-gray'
                      } focus:border-festival-yellow focus:outline-none text-sm`}
                      disabled={loading}
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 text-xs mb-1">Heure</label>
                    <input
                      type="time"
                      name="time"
                      value={formData.time}
                      onChange={handleInputChange}
                      className={`w-full bg-festival-black text-white px-3 py-2 rounded-lg border ${
                        errors.time ? 'border-festival-red' : 'border-festival-gray'
                      } focus:border-festival-yellow focus:outline-none text-sm`}
                      disabled={loading}
                    />
                  </div>
                </div>
                {errors.date && <p className="text-festival-red text-xs mt-1">{errors.date}</p>}
              </div>

              <div>
                <label className="block text-gray-300 mb-2 text-sm">
                  Nombre de tickets <span className="text-festival-red">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleQuantiteChange(-1)}
                    disabled={loading || formData.quantite <= 1}
                    className="p-2 bg-festival-black text-white rounded-lg border border-festival-gray hover:bg-festival-gray transition disabled:opacity-50"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-white font-bold text-lg w-8 text-center">{formData.quantite}</span>
                  <button
                    type="button"
                    onClick={() => handleQuantiteChange(1)}
                    disabled={loading || formData.quantite >= maxQuantite}
                    className="p-2 bg-festival-black text-white rounded-lg border border-festival-gray hover:bg-festival-gray transition disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <span className="text-gray-400 text-xs ml-2">Max: {maxQuantite}</span>
                </div>
                {errors.quantite && <p className="text-festival-red text-xs mt-1">{errors.quantite}</p>}
                <p className="text-xs text-gray-500 mt-2">
                  Prix total : {(ticket.prix * formData.quantite).toLocaleString()} FCFA
                </p>
              </div>

              {validationResult && (
                <div className={`p-3 rounded-lg ${
                  validationResult.success 
                    ? 'bg-green-500/10 border border-green-500/30' 
                    : 'bg-festival-red/10 border border-festival-red/30'
                }`}>
                  <div className="flex items-start gap-2">
                    {validationResult.success ? (
                      <Info className="h-4 w-4 text-green-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-festival-red flex-shrink-0 mt-0.5" />
                    )}
                    <p className={`text-sm ${validationResult.success ? 'text-green-500' : 'text-festival-red'}`}>
                      {validationResult.message}
                    </p>
                  </div>
                </div>
              )}

              <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3">
                <div className="flex gap-2">
                  <Clock className="h-4 w-4 text-festival-yellow flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-gray-300">
                    <p className="font-bold text-festival-yellow mb-1">Rappel :</p>
                    <ul className="list-disc list-inside space-y-0.5">
                      <li>Réservation possible jusqu'à J-2 avant l'événement</li>
                      <li>Maximum 3 tickets réservés au total</li>
                      <li>1 ticket reste toujours disponible à l'achat direct</li>
                    </ul>
                  </div>
                </div>
              </div>
            </>
          )}

          {!checkingClient && !needsLogin && !clientValid && (
            <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
              <div className="text-center">
                <AlertCircle className="h-8 w-8 text-festival-yellow mx-auto mb-2" />
                <p className="text-gray-300 text-sm mb-3">Impossible de vérifier votre session</p>
                <button
                  onClick={handleRetryClientCheck}
                  className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 mx-auto"
                >
                  <RefreshCw className="h-4 w-4" />
                  Réessayer
                </button>
              </div>
            </div>
          )}
        </div>

        {!checkingClient && !needsLogin && clientValid && (
          <div className="flex gap-3 p-5 border-t border-festival-gray">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
            >
              Annuler
            </button>
            
            {!validationResult?.success ? (
              <button
                type="button"
                onClick={handleCheckAvailability}
                disabled={loading || maxQuantite < 1}
                className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <><Loader className="h-4 w-4 animate-spin" /> Vérification...</> : 'Vérifier'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={loading}
                className="flex-1 bg-green-500 text-white py-2 rounded-lg font-bold hover:bg-green-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? <><Loader className="h-4 w-4 animate-spin" /> Réservation...</> : 'Confirmer la réservation'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}