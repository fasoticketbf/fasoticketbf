import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowLeft, Loader, AlertCircle, Eye, EyeOff, Ticket, LogIn } from 'lucide-react';
import { connecterClientReservation } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function LoginReservation() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [errors, setErrors] = useState({});
  
  const mountedRef = useRef(true);
  const submitInProgress = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    
    // Vérifier si déjà connecté
    const clientId = localStorage.getItem('reservation_client_id');
    if (clientId) {
      navigate('/reservation/mes-reservations');
    }
    
    return () => {
      mountedRef.current = false;
    };
  }, [navigate]);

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
      toast.error('Connexion en cours, veuillez patienter...');
      return;
    }
    
    submitInProgress.current = true;
    setLoading(true);
    
    try {
      const result = await connecterClientReservation(
        formData.email.trim().toLowerCase(),
        formData.password
      );
      
      if (!mountedRef.current) return;
      
      if (result.success) {
        // Stocker l'ID client dans le localStorage
        localStorage.setItem('reservation_client_id', result.client_id);
        localStorage.setItem('reservation_client_email', result.email);
        sessionStorage.setItem('reservation_client_id', result.client_id);
        sessionStorage.setItem('reservation_client_email', result.email);
        
        toast.success('Connexion réussie !');
        
        // Vérifier s'il y a une redirection en attente
        const redirectPath = localStorage.getItem('reservation_redirect_after_login');
        if (redirectPath) {
          localStorage.removeItem('reservation_redirect_after_login');
          navigate(redirectPath);
        } else {
          navigate('/reservation/mes-reservations');
        }
      } else {
        setErrors({ general: result.error || 'Email ou mot de passe incorrect' });
        toast.error(result.error || 'Email ou mot de passe incorrect');
      }
    } catch (error) {
      console.error('❌ Erreur connexion réservation:', error);
      
      if (error.message?.includes('network') || error.message?.includes('fetch')) {
        setErrors({ general: 'Erreur réseau. Vérifiez votre connexion.' });
        toast.error('Erreur réseau. Vérifiez votre connexion.');
      } else {
        setErrors({ general: 'Une erreur est survenue' });
        toast.error('Erreur lors de la connexion');
      }
    } finally {
      setLoading(false);
      setTimeout(() => {
        submitInProgress.current = false;
      }, 1000);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('reservation_client_id');
    localStorage.removeItem('reservation_client_email');
    sessionStorage.removeItem('reservation_client_id');
    sessionStorage.removeItem('reservation_client_email');
    toast.success('Déconnexion réussie');
    navigate('/');
  };

  const clientId = localStorage.getItem('reservation_client_id');
  const clientEmail = localStorage.getItem('reservation_client_email');

  // Si déjà connecté, afficher les options
  if (clientId) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full">
          <div className="bg-festival-dark rounded-2xl p-8 border border-festival-gray shadow-xl text-center">
            <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
              <Ticket className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Déjà connecté</h2>
            <p className="text-gray-400 mb-4">
              Vous êtes connecté en tant que <span className="text-festival-yellow">{clientEmail}</span>
            </p>
            <div className="flex flex-col gap-3">
              <button
                onClick={() => navigate('/reservation/mes-reservations')}
                className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition"
              >
                Voir mes réservations
              </button>
              <button
                onClick={() => navigate('/reservation/boutique')}
                className="w-full border border-festival-yellow text-festival-yellow font-bold py-3 rounded-lg hover:bg-festival-yellow/10 transition"
              >
                Voir les tickets disponibles
              </button>
              <button
                onClick={handleLogout}
                className="w-full bg-festival-red/20 text-festival-red font-bold py-3 rounded-lg hover:bg-festival-red/30 transition"
              >
                Se déconnecter
              </button>
            </div>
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
              <LogIn className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Connexion</h2>
            <p className="text-gray-400">
              Connectez-vous pour accéder à vos réservations
            </p>
          </div>

          {errors.general && (
            <div className="mb-6 p-4 bg-festival-red/10 border border-festival-red/30 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
              <p className="text-sm text-gray-300">{errors.general}</p>
            </div>
          )}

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
                  autoComplete="current-password"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader className="h-5 w-5 animate-spin" />
                  Connexion...
                </>
              ) : (
                'Se connecter'
              )}
            </button>
          </form>

          <div className="mt-6 text-center space-y-3">
            <Link to="/" className="inline-block text-gray-400 hover:text-festival-yellow transition text-sm">
              ← Retour à l'accueil
            </Link>
            <div className="text-xs text-gray-500">
              <p>
                Pas encore de compte ?{' '}
                <Link to="/reservation/inscription" className="text-festival-yellow hover:underline">
                  Créer un compte
                </Link>
              </p>
            </div>
          </div>

          <div className="mt-6 p-3 bg-festival-yellow/5 border border-festival-yellow/10 rounded-lg">
            <p className="text-xs text-gray-500 text-center">
              🔒 Connexion sécurisée. Vos réservations vous attendent.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}