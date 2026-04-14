import React, { useState, useRef, useEffect } from 'react';
import { X, Calendar, Clock, AlertCircle, Loader, Info } from 'lucide-react';
import { peutReserver, getServerTime } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function ReservationPopup({ 
  isOpen, 
  onClose, 
  onConfirm, 
  ticket, 
  event, 
  clientId,
  maxDate 
}) {
  const [loading, setLoading] = useState(false);
  const [serverTime, setServerTime] = useState(null);
  const [formData, setFormData] = useState({
    date: '',
    time: '20:00'
  });
  const [errors, setErrors] = useState({});
  const [validationResult, setValidationResult] = useState(null);
  
  const modalRef = useRef(null);
  const mountedRef = useRef(true);
  const confirmInProgress = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchServerTime();
      // Définir la date par défaut (aujourd'hui)
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      setFormData({
        date: `${year}-${month}-${day}`,
        time: '20:00'
      });
      setErrors({});
      setValidationResult(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target) && isOpen && !loading) {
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
      setServerTime(time);
    } catch (error) {
      console.error('Erreur récupération heure serveur:', error);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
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
    
    if (!formData.date) {
      newErrors.date = 'La date est requise';
    }
    
    if (!formData.time) {
      newErrors.time = 'L\'heure est requise';
    }
    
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
    if (!validateForm()) {
      return;
    }
    
    setLoading(true);
    
    try {
      const selectedDateTime = new Date(`${formData.date}T${formData.time}`);
      
      const result = await peutReserver(
        clientId,
        event.id,
        ticket.id,
        1
      );
      
      if (!mountedRef.current) return;
      
      if (result.peut_reserver) {
        setValidationResult({
          success: true,
          message: 'Réservation possible',
          dateLimite: selectedDateTime.toISOString()
        });
      } else {
        setValidationResult({
          success: false,
          message: result.raison || 'Réservation impossible'
        });
      }
    } catch (error) {
      console.error('❌ Erreur vérification réservation:', error);
      toast.error('Erreur lors de la vérification');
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
      toast.info('Réservation en cours...');
      return;
    }
    
    confirmInProgress.current = true;
    setLoading(true);
    
    try {
      await onConfirm(validationResult.dateLimite);
      if (mountedRef.current) {
        handleClose();
      }
    } catch (error) {
      console.error('❌ Erreur confirmation réservation:', error);
      toast.error('Erreur lors de la réservation');
    } finally {
      setLoading(false);
      setTimeout(() => {
        confirmInProgress.current = false;
      }, 1000);
    }
  };

  // Calculer la date maximale pour l'input
  const getMaxDateInput = () => {
    if (!maxDate) return '';
    const date = new Date(maxDate);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Calculer la date minimale (aujourd'hui)
  const getMinDateInput = () => {
    const today = serverTime || new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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

  if (!isOpen || !ticket || !event) return null;

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
      <div 
        ref={modalRef}
        className="bg-festival-dark rounded-xl w-full max-w-md border border-festival-gray"
      >
        <div className="flex justify-between items-center p-5 border-b border-festival-gray">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-festival-yellow" />
            <h2 className="text-lg font-bold text-white">Réserver ce ticket</h2>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="text-gray-400 hover:text-white transition disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Informations du ticket */}
          <div className="bg-festival-black rounded-lg p-4">
            <h3 className="text-white font-bold mb-2">{event.nom}</h3>
            <p className="text-festival-yellow text-sm mb-2">{ticket.nom}</p>
            <div className="text-xs text-gray-400 space-y-1">
              <p>📅 {formatDate(event.date_event)}</p>
              <p>📍 {event.lieu}</p>
              <p>💰 {ticket.prix.toLocaleString()} FCFA</p>
              <p>📦 Stock disponible : {ticket.stock}</p>
            </div>
          </div>

          {/* Date limite de réservation */}
          <div>
            <label className="block text-gray-300 mb-2 text-sm">
              Date limite de réservation <span className="text-festival-red">*</span>
            </label>
            <p className="text-xs text-gray-400 mb-3">
              Vous devez acheter votre ticket avant cette date, sinon la réservation sera annulée.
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
            {errors.date && (
              <p className="text-festival-red text-xs mt-1">{errors.date}</p>
            )}
          </div>

          {/* Message de validation */}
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

          {/* Note d'information */}
          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-3">
            <div className="flex gap-2">
              <Clock className="h-4 w-4 text-festival-yellow flex-shrink-0 mt-0.5" />
              <div className="text-xs text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">Rappel :</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Réservation possible jusqu'à J-2 avant l'événement</li>
                  <li>Maximum 3 réservations au total</li>
                  <li>Maximum 3 tickets par événement</li>
                  <li>Le stock est décrémenté immédiatement</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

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
              disabled={loading}
              className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-4 w-4 animate-spin" />
                  Vérification...
                </>
              ) : (
                'Vérifier'
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={loading}
              className="flex-1 bg-green-500 text-white py-2 rounded-lg font-bold hover:bg-green-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-4 w-4 animate-spin" />
                  Réservation...
                </>
              ) : (
                'Confirmer la réservation'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}