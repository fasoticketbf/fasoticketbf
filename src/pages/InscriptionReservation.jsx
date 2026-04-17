import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, ArrowLeft, Loader, AlertCircle, Eye, EyeOff, Ticket, Phone } from 'lucide-react';
import { creerCompteReservation } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function InscriptionReservation() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [formData, setFormData] = useState({
    nom_complet: '',
    whatsapp: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  
  const [errors, setErrors] = useState({});
  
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
    
    if (!formData.nom_complet.trim()) {
      newErrors.nom_complet = 'Le nom complet est requis';
    } else if (formData.nom_complet.trim().length < 3) {
      newErrors.nom_complet = 'Le nom doit contenir au moins 3 caractères';
    }
    
    if (!formData.whatsapp.trim()) {
      newErrors.whatsapp = 'Le numéro WhatsApp est requis';
    } else {
      const phoneRegex = /^[0-9]{8}$/;
      const cleaned = formData.whatsapp.replace(/\s/g, '');
      if (!phoneRegex.test(cleaned)) {
        newErrors.whatsapp = 'Format invalide (8 chiffres)';
      }
    }
    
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
      toast.error('Inscription en cours, veuillez patienter...');
      return;
    }
    
    submitInProgress.current = true;
    setLoading(true);
    
    try {
      const result = await creerCompteReservation(
        formData.email.trim().toLowerCase(),
        formData.password,
        formData.nom_complet.trim(),
        formData.whatsapp.trim()
      );
      
      if (!mountedRef.current) return;
      
      if (result.success) {
        toast.success('Compte créé avec succès !');
        
        // Stocker l'ID client dans le localStorage
        localStorage.setItem('reservation_client_id', result.client_id);
        localStorage.setItem('reservation_client_email', formData.email.trim().toLowerCase());
        localStorage.setItem('reservation_client_nom', formData.nom_complet.trim());
        localStorage.setItem('reservation_client_whatsapp', formData.whatsapp.trim());
        
        // Redirection vers la boutique
        setTimeout(() => {
          if (mountedRef.current) {
            navigate('/reservation/boutique');
          }
        }, 1500);
      } else {
        if (result.error?.includes('email')) {
          setErrors({ email: result.error });
        } else {
          toast.error(result.error || 'Erreur lors de l\'inscription');
        }
      }
    } catch (error) {
      console.error('❌ Erreur inscription réservation:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        toast.error('Erreur réseau. Vérifiez votre connexion.');
      } else {
        toast.error('Erreur lors de l\'inscription');
      }
    } finally {
      setLoading(false);
      setTimeout(() => {
        submitInProgress.current = false;
      }, 1000);
    }
  };

  return (
    <div className="min-h-screen bg-festival-black flex items-center justify-center py-12 px-4">
      <div className="max-w-md w-full">
        <div className="bg-festival-dark rounded-2xl p-8 border border-festival-gray shadow-xl">
          <div className="text-center mb-8">
            <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
              <Ticket className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Créer un compte</h2>
            <p className="text-gray-400">
              Inscrivez-vous pour réserver vos tickets
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Nom complet */}
            <div>
              <label className="block text-gray-300 mb-2 text-sm">
                Nom complet <span className="text-festival-red">*</span>
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type="text"
                  name="nom_complet"
                  value={formData.nom_complet}
                  onChange={handleInputChange}
                  className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${
                    errors.nom_complet ? 'border-festival-red' : 'border-festival-gray'
                  } focus:border-festival-yellow focus:outline-none transition`}
                  placeholder="Jean Dupont"
                  disabled={loading}
                  autoComplete="name"
                />
              </div>
              {errors.nom_complet && (
                <p className="text-festival-red text-xs mt-1">{errors.nom_complet}</p>
              )}
            </div>

            {/* WhatsApp */}
            <div>
              <label className="block text-gray-300 mb-2 text-sm">
                WhatsApp <span className="text-festival-red">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type="tel"
                  name="whatsapp"
                  value={formData.whatsapp}
                  onChange={handleInputChange}
                  className={`w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border ${
                    errors.whatsapp ? 'border-festival-red' : 'border-festival-gray'
                  } focus:border-festival-yellow focus:outline-none transition`}
                  placeholder="70 12 34 56"
                  disabled={loading}
                  autoComplete="tel"
                />
              </div>
              {errors.whatsapp && (
                <p className="text-festival-red text-xs mt-1">{errors.whatsapp}</p>
              )}
            </div>

            {/* Email */}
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
                />
              </div>
              {errors.email && (
                <p className="text-festival-red text-xs mt-1">{errors.email}</p>
              )}
            </div>

            {/* Mot de passe */}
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

            {/* Confirmer mot de passe */}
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
              🔒 Vos informations sont sécurisées.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}