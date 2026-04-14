import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, ArrowLeft, Loader, AlertCircle, Eye, EyeOff, CheckCircle, Ticket, Calendar } from 'lucide-react';
import { creerCompteReservation } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function InscriptionReservation() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [errors, setErrors] = useState({});
  const [clientId, setClientId] = useState(null);
  
  const mountedRef = useRef(true);
  const submitInProgress = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.email.trim()) {
      newErrors.email = 'L\'email est requis';
    } else {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        newErrors.email = 'Format d\'email invalide';
      }
    }
    
    if (!formData.password) {
      newErrors.password = 'Le mot de passe est requis';
    } else if (formData.password.length < 6) {
      newErrors.password = 'Le mot de passe doit contenir au moins 6 caractères';
    }
    
    if (!formData.confirmPassword) {
      newErrors.confirmPassword = 'Veuillez confirmer votre mot de passe';
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Les mots de passe ne correspondent pas';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }
    
    if (submitInProgress.current) {
      toast.info('Inscription en cours, veuillez patienter...');
      return;
    }
    
    submitInProgress.current = true;
    setLoading(true);
    
    try {
      const result = await creerCompteReservation(
        formData.email.trim().toLowerCase(),
        formData.password
      );
      
      if (!mountedRef.current) return;
      
      if (result.success) {
        setClientId(result.client_id);
        setSuccess(true);
        
        // Stocker l'ID client dans le localStorage pour la session
        localStorage.setItem('reservation_client_id', result.client_id);
        localStorage.setItem('reservation_client_email', formData.email.trim().toLowerCase());
        
        if (result.is_new) {
          toast.success('Compte créé avec succès !');
        } else {
          toast.success('Connexion réussie !');
        }
        
        // Redirection automatique après 2 secondes
        setTimeout(() => {
          if (mountedRef.current) {
            navigate('/reservation/boutique');
          }
        }, 2000);
      } else {
        toast.error(result.error || 'Erreur lors de l\'inscription');
        setErrors({ email: result.error || 'Erreur lors de l\'inscription' });
      }
    } catch (error) {
      console.error('❌ Erreur inscription réservation:', error);
      toast.error('Erreur lors de l\'inscription');
      setErrors({ email: 'Une erreur est survenue' });
    } finally {
      setLoading(false);
      setTimeout(() => {
        submitInProgress.current = false;
      }, 1000);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full">
          <div className="bg-festival-dark rounded-2xl p-8 border border-festival-gray shadow-xl text-center">
            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
              <CheckCircle className="h-10 w-10 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Compte créé avec succès !</h2>
            <p className="text-gray-400 mb-6">
              Vous allez être redirigé vers la page des tickets disponibles pour effectuer vos réservations.
            </p>
            <div className="flex items-center justify-center gap-2 text-festival-yellow">
              <Loader className="h-5 w-5 animate-spin" />
              <span>Redirection en cours...</span>
            </div>
            <button
              onClick={() => navigate('/reservation/boutique')}
              className="mt-6 w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition"
            >
              Accéder aux tickets
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-festival-black flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        <div className="bg-festival-dark rounded-2xl p-8 border border-festival-gray shadow-xl">
          <div className="text-center mb-8">
            <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
              <Ticket className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Réserver un ticket</h2>
            <p className="text-gray-400">
              Créez un compte temporaire pour réserver vos tickets
            </p>
          </div>

          <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4 mb-6">
            <div className="flex gap-3">
              <Calendar className="h-5 w-5 text-festival-yellow flex-shrink-0 mt-0.5" />
              <div className="text-sm text-gray-300">
                <p className="font-bold text-festival-yellow mb-1">Comment ça marche ?</p>
                <ul className="list-disc list-inside space-y-1 text-xs">
                  <li>Créez un compte avec votre email</li>
                  <li>Choisissez les tickets que vous souhaitez réserver</li>
                  <li>Définissez une date limite pour chaque réservation</li>
                  <li>Revenez avant la date limite pour acheter vos tickets</li>
                  <li>Maximum 3 tickets au total</li>
                </ul>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-gray-300 mb-2 text-sm">
                Email <span className="text-festival-red">*</span>
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${
                    errors.email ? 'border-festival-red' : 'border-festival-gray'
                  } focus:border-festival-yellow focus:outline-none transition`}
                  placeholder="votre@email.com"
                  disabled={loading}
                  autoComplete="email"
                  autoFocus
                />
              </div>
              {errors.email && (
                <p className="text-festival-red text-xs mt-1">{errors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-gray-300 mb-2 text-sm">
                Mot de passe <span className="text-festival-red">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className={`w-full bg-festival-black text-white pl-10 pr-12 py-3 rounded-lg border ${
                    errors.password ? 'border-festival-red' : 'border-festival-gray'
                  } focus:border-festival-yellow focus:outline-none transition`}
                  placeholder="••••••••"
                  disabled={loading}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-300 transition"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-festival-red text-xs mt-1">{errors.password}</p>
              )}
            </div>

            <div>
              <label className="block text-gray-300 mb-2 text-sm">
                Confirmer le mot de passe <span className="text-festival-red">*</span>
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  className={`w-full bg-festival-black text-white pl-10 pr-12 py-3 rounded-lg border ${
                    errors.confirmPassword ? 'border-festival-red' : 'border-festival-gray'
                  } focus:border-festival-yellow focus:outline-none transition`}
                  placeholder="••••••••"
                  disabled={loading}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-300 transition"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-festival-red text-xs mt-1">{errors.confirmPassword}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-5 w-5 animate-spin" />
                  Création du compte...
                </>
              ) : (
                'Créer mon compte'
              )}
            </button>
          </form>

          <div className="mt-6 text-center space-y-3">
            <Link to="/" className="inline-block text-gray-400 hover:text-festival-yellow transition text-sm">
              ← Retour à l'accueil
            </Link>
            <div className="text-xs text-gray-500">
              <p>
                Déjà un compte ?{' '}
                <Link to="/reservation/login" className="text-festival-yellow hover:underline">
                  Se connecter
                </Link>
              </p>
            </div>
          </div>

          <div className="mt-6 p-3 bg-festival-yellow/5 border border-festival-yellow/10 rounded-lg">
            <p className="text-xs text-gray-500 text-center">
              🔒 Vos informations sont sécurisées. Le compte sera automatiquement supprimé après expiration de vos réservations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}