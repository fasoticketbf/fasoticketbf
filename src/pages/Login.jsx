import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { supabaseAdmin } from '../lib/supabaseAdmin';
import { Lock, Mail, LogIn, Loader, AlertCircle, Eye, EyeOff, Key, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(null);
  const [loginType, setLoginType] = useState('auto'); // 'auto', 'client', 'organisateur'
  const { signIn, user, profile, loading: authLoading, initialized, compteExpire, renouvelerCompte } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectingRef = useRef(false);
  const toastShownRef = useRef(false);
  
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState(null);
  const [resetSuccess, setResetSuccess] = useState(false);
  
  const [passwordStrength, setPasswordStrength] = useState({ 
    hasMinLength: false, 
    hasUpperCase: false, 
    hasLowerCase: false, 
    hasSpecial: false 
  });

  const from = location.state?.from?.pathname || 
                new URLSearchParams(location.search).get('returnTo') || 
                '/';

  const checkPasswordStrength = (pwd) => {
    setPasswordStrength({
      hasMinLength: pwd.length >= 8,
      hasUpperCase: /[A-Z]/.test(pwd),
      hasLowerCase: /[a-z]/.test(pwd),
      hasSpecial: /[!@#$%^&*(),.?":{}|<>]/.test(pwd)
    });
  };

  const handlePasswordChange = (e) => {
    const pwd = e.target.value;
    setNewPassword(pwd);
    checkPasswordStrength(pwd);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    
    setResetError(null);
    
    if (!resetEmail.trim()) {
      setResetError('Veuillez entrer votre email');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(resetEmail.trim())) {
      setResetError('Format d\'email invalide');
      return;
    }
    
    if (!newPassword) {
      setResetError('Veuillez entrer un nouveau mot de passe');
      return;
    }
    
    if (!passwordStrength.hasMinLength) {
      setResetError('Le mot de passe doit contenir au moins 8 caractères');
      return;
    }
    if (!passwordStrength.hasUpperCase) {
      setResetError('Le mot de passe doit contenir au moins une majuscule');
      return;
    }
    if (!passwordStrength.hasLowerCase) {
      setResetError('Le mot de passe doit contenir au moins une minuscule');
      return;
    }
    if (!passwordStrength.hasSpecial) {
      setResetError('Le mot de passe doit contenir au moins un caractère spécial');
      return;
    }
    
    if (newPassword !== confirmPassword) {
      setResetError('Les mots de passe ne correspondent pas');
      return;
    }
    
    setResetLoading(true);
    
    try {
      // Chercher d'abord dans client_reservations
      const { data: clientData, error: clientError } = await supabase
        .from('client_reservations')
        .select('id, email')
        .eq('email', resetEmail.trim())
        .maybeSingle();
      
      if (!clientError && clientData) {
        // Mettre à jour le mot de passe du client
        const { error: updateError } = await supabase
          .from('client_reservations')
          .update({ password_hash: newPassword })
          .eq('id', clientData.id);
        
        if (updateError) throw updateError;
        
        setResetSuccess(true);
        toast.success('Mot de passe modifié avec succès !');
        
        setTimeout(() => {
          closeResetModal();
        }, 2000);
        
        setResetLoading(false);
        return;
      }
      
      // Chercher dans profiles (admin/organisateur)
      const { data: userData, error: userError } = await supabase
        .from('profiles')
        .select('id, email')
        .eq('email', resetEmail.trim())
        .maybeSingle();
      
      if (userError) throw userError;
      
      if (!userData) {
        setResetError('Aucun compte trouvé avec cet email');
        setResetLoading(false);
        return;
      }
      
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        userData.id,
        { password: newPassword }
      );
      
      if (updateError) throw updateError;
      
      await supabase
        .from('profiles')
        .update({ last_password_change: new Date().toISOString() })
        .eq('id', userData.id);
      
      setResetSuccess(true);
      toast.success('Mot de passe modifié avec succès !');
      
      setTimeout(() => {
        closeResetModal();
      }, 2000);
      
    } catch (error) {
      console.error('Erreur réinitialisation:', error);
      
      if (error.message?.includes('Email not confirmed')) {
        setResetError('Veuillez d\'abord confirmer votre email');
      } else if (error.message?.includes('User not found')) {
        setResetError('Aucun compte trouvé avec cet email');
      } else {
        setResetError(error.message || 'Erreur lors de la réinitialisation');
      }
      toast.error(error.message || 'Erreur lors de la réinitialisation');
    } finally {
      setResetLoading(false);
    }
  };

  const openResetModal = () => {
    setResetEmail(email);
    setResetError(null);
    setResetSuccess(false);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStrength({ hasMinLength: false, hasUpperCase: false, hasLowerCase: false, hasSpecial: false });
    setShowResetModal(true);
  };

  const closeResetModal = () => {
    setShowResetModal(false);
    setResetError(null);
    setResetSuccess(false);
    setResetEmail('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordStrength({ hasMinLength: false, hasUpperCase: false, hasLowerCase: false, hasSpecial: false });
  };

  useEffect(() => {
    if (!initialized || authLoading || redirectingRef.current) return;
    
    if (user && profile) {
      console.log('✅ Connexion réussie, rôle:', profile.role);
      
      if (profile.role === 'organisateur' && compteExpire) {
        console.log('⚠️ Compte expiré, redirection vers paiement');
        redirectingRef.current = true;
        
        if (!toastShownRef.current) {
          toastShownRef.current = true;
          toast.error('Votre compte a expiré. Veuillez renouveler votre abonnement.', { duration: 5000 });
        }
        
        setTimeout(() => {
          renouvelerCompte();
        }, 1500);
        return;
      }
      
      redirectingRef.current = true;
      
      let redirectPath = from;
      
      if (profile.role === 'admin') {
        redirectPath = '/admin/dashboard';
      } else if (profile.role === 'organisateur') {
        redirectPath = '/organisateur/dashboard';
      } else if (profile.role === 'agent') {
        redirectPath = '/agent/dashboard';
      }
      
      if (redirectPath === '/login') {
        if (profile.role === 'admin') redirectPath = '/admin/dashboard';
        else if (profile.role === 'organisateur') redirectPath = '/organisateur/dashboard';
        else if (profile.role === 'agent') redirectPath = '/agent/dashboard';
        else redirectPath = '/';
      }
      
      console.log('🔄 Redirection vers:', redirectPath);
      
      setTimeout(() => {
        navigate(redirectPath, { replace: true });
      }, 500);
    }
  }, [user, profile, initialized, authLoading, navigate, from, compteExpire, renouvelerCompte]);

  // Vérifier si un client est déjà connecté via localStorage
  useEffect(() => {
    const clientId = localStorage.getItem('reservation_client_id');
    if (clientId && !user) {
      // Le client est connecté via le système de réservation
      const redirectPath = localStorage.getItem('reservation_redirect_after_login') || '/reservation/boutique';
      localStorage.removeItem('reservation_redirect_after_login');
      navigate(redirectPath);
    }
  }, [user, navigate]);

  const handleClientLogin = async (email, password) => {
    try {
      const { data, error } = await supabase.rpc('connecter_client_reservation', {
        p_email: email.trim().toLowerCase(),
        p_password: password
      });
      
      if (error) throw error;
      
      if (data && data.success) {
        // Stocker les informations du client
        localStorage.setItem('reservation_client_id', data.client_id);
        localStorage.setItem('reservation_client_email', data.email);
        sessionStorage.setItem('reservation_client_id', data.client_id);
        sessionStorage.setItem('reservation_client_email', data.email);
        
        // Récupérer le profil complet
        const { data: profileData } = await supabase
          .from('client_reservations')
          .select('nom_complet, whatsapp')
          .eq('id', data.client_id)
          .single();
        
        if (profileData) {
          localStorage.setItem('reservation_client_nom', profileData.nom_complet || '');
          localStorage.setItem('reservation_client_whatsapp', profileData.whatsapp || '');
        }
        
        toast.success('Connexion réussie !');
        
        const redirectPath = localStorage.getItem('reservation_redirect_after_login') || '/reservation/boutique';
        localStorage.removeItem('reservation_redirect_after_login');
        
        navigate(redirectPath);
        return { success: true, role: 'client' };
      } else {
        return { success: false, error: data?.error || 'Email ou mot de passe incorrect' };
      }
    } catch (error) {
      console.error('Erreur connexion client:', error);
      return { success: false, error: 'Email ou mot de passe incorrect' };
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    setError(null);
    
    if (!email.trim()) {
      setError('Veuillez entrer votre email');
      return;
    }
    
    if (!password.trim()) {
      setError('Veuillez entrer votre mot de passe');
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Format d\'email invalide');
      return;
    }
    
    setLoading(true);
    
    try {
      // Déterminer automatiquement le type de compte
      if (loginType === 'auto') {
        // Essayer d'abord la connexion client
        const clientResult = await handleClientLogin(email, password);
        
        if (clientResult.success) {
          setLoading(false);
          return;
        }
        
        // Si échec, essayer la connexion organisateur/admin
        const result = await signIn(email, password);
        
        if (!result.success) {
          setError(result.error || 'Email ou mot de passe incorrect');
        } else if (result.compteExpire) {
          console.log('⚠️ Compte expiré détecté après connexion');
        }
      } else if (loginType === 'client') {
        const clientResult = await handleClientLogin(email, password);
        
        if (!clientResult.success) {
          setError(clientResult.error || 'Email ou mot de passe incorrect');
        }
      } else {
        const result = await signIn(email, password);
        
        if (!result.success) {
          setError(result.error || 'Email ou mot de passe incorrect');
        } else if (result.compteExpire) {
          console.log('⚠️ Compte expiré détecté après connexion');
        }
      }
    } catch (err) {
      console.error('Erreur de connexion:', err);
      setError('Une erreur est survenue lors de la connexion');
    } finally {
      setLoading(false);
    }
  };

  if ((user && profile) && !authLoading && initialized && redirectingRef.current) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Connexion réussie, redirection...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 bg-festival-black">
      <div className="max-w-md w-full">
        <div className="bg-festival-dark rounded-2xl p-8 border border-festival-gray shadow-xl">
          <div className="text-center mb-8">
            <div className="inline-block bg-festival-yellow/20 p-3 rounded-full mb-4">
              <LogIn className="h-8 w-8 text-festival-yellow" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Connexion</h2>
            <p className="text-gray-400">Accédez à votre espace</p>
          </div>

          {/* Sélecteur de type de connexion */}
          <div className="flex gap-2 mb-6">
            <button
              type="button"
              onClick={() => setLoginType('auto')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                loginType === 'auto'
                  ? 'bg-festival-yellow text-festival-black'
                  : 'bg-festival-black text-gray-400 border border-festival-gray hover:text-white'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => setLoginType('client')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                loginType === 'client'
                  ? 'bg-festival-yellow text-festival-black'
                  : 'bg-festival-black text-gray-400 border border-festival-gray hover:text-white'
              }`}
            >
              Client
            </button>
            <button
              type="button"
              onClick={() => setLoginType('organisateur')}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition ${
                loginType === 'organisateur'
                  ? 'bg-festival-yellow text-festival-black'
                  : 'bg-festival-black text-gray-400 border border-festival-gray hover:text-white'
              }`}
            >
              Organisateur
            </button>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-festival-red/10 border border-festival-red/30 rounded-lg flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-gray-300">{error}</p>
                {error.includes('profil') && (
                  <p className="text-xs text-gray-400 mt-1">
                    Contactez l'administrateur si le problème persiste.
                  </p>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-gray-300 mb-2 text-sm">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  className="w-full bg-festival-black text-white pl-10 pr-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition"
                  placeholder="votre@email.com"
                  disabled={loading}
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-gray-300 mb-2 text-sm">Mot de passe</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  className="w-full bg-festival-black text-white pl-10 pr-12 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition"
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
            <button
              onClick={openResetModal}
              className="inline-block text-gray-400 hover:text-festival-yellow transition text-sm flex items-center justify-center gap-1 mx-auto"
            >
              <Key className="h-4 w-4" />
              Mot de passe oublié ?
            </button>
            <div className="flex flex-col gap-2">
              <Link to="/" className="inline-block text-gray-400 hover:text-festival-yellow transition text-sm">
                ← Retour à l'accueil
              </Link>
              <Link to="/reservation/inscription" className="inline-block text-festival-yellow hover:text-yellow-400 transition text-sm font-medium">
                📝 Créer un compte client
              </Link>
              <Link to="/paiement" className="inline-block text-festival-yellow hover:text-yellow-400 transition text-sm font-medium">
                🚀 Devenir organisateur
              </Link>
            </div>
            <div className="text-xs text-gray-500">
              <p>Compte expiré ? Renouvelez votre abonnement</p>
            </div>
          </div>

          <div className="mt-6 p-3 bg-festival-yellow/5 border border-festival-yellow/10 rounded-lg">
            <p className="text-xs text-gray-500 text-center">
              🔒 Connexion sécurisée. Vos identifiants sont protégés.
            </p>
          </div>
        </div>
      </div>

      {/* Modal de réinitialisation du mot de passe */}
      {showResetModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-6 max-w-md w-full border border-festival-gray">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Key className="h-5 w-5 text-festival-yellow" />
                Réinitialiser le mot de passe
              </h3>
              <button onClick={closeResetModal} className="text-gray-400 hover:text-white">
                <XCircle className="h-5 w-5" />
              </button>
            </div>

            {resetSuccess ? (
              <div className="text-center py-6">
                <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4" />
                <h4 className="text-xl font-bold text-white mb-2">Mot de passe modifié !</h4>
                <p className="text-gray-400 mb-4">Vous pouvez maintenant vous connecter avec votre nouveau mot de passe.</p>
                <button
                  onClick={closeResetModal}
                  className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition"
                >
                  Se connecter
                </button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-gray-300 mb-2">Email</label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="votre@email.com"
                    required
                  />
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">Nouveau mot de passe</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={handlePasswordChange}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="••••••••"
                    required
                  />
                  <div className="mt-2 space-y-1">
                    <p className="text-xs flex items-center gap-1">
                      {passwordStrength.hasMinLength ? <CheckCircle className="h-3 w-3 text-green-500" /> : <XCircle className="h-3 w-3 text-gray-500" />}
                      <span className={passwordStrength.hasMinLength ? 'text-green-500' : 'text-gray-500'}>Au moins 8 caractères</span>
                    </p>
                    <p className="text-xs flex items-center gap-1">
                      {passwordStrength.hasUpperCase ? <CheckCircle className="h-3 w-3 text-green-500" /> : <XCircle className="h-3 w-3 text-gray-500" />}
                      <span className={passwordStrength.hasUpperCase ? 'text-green-500' : 'text-gray-500'}>Au moins une majuscule</span>
                    </p>
                    <p className="text-xs flex items-center gap-1">
                      {passwordStrength.hasLowerCase ? <CheckCircle className="h-3 w-3 text-green-500" /> : <XCircle className="h-3 w-3 text-gray-500" />}
                      <span className={passwordStrength.hasLowerCase ? 'text-green-500' : 'text-gray-500'}>Au moins une minuscule</span>
                    </p>
                    <p className="text-xs flex items-center gap-1">
                      {passwordStrength.hasSpecial ? <CheckCircle className="h-3 w-3 text-green-500" /> : <XCircle className="h-3 w-3 text-gray-500" />}
                      <span className={passwordStrength.hasSpecial ? 'text-green-500' : 'text-gray-500'}>Au moins un caractère spécial</span>
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 mb-2">Confirmer le mot de passe</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
                    placeholder="••••••••"
                    required
                  />
                </div>

                {resetError && (
                  <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-3 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-festival-red flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-gray-300">{resetError}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="flex-1 border border-festival-gray text-gray-300 py-2 rounded-lg hover:bg-festival-gray transition"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={resetLoading}
                    className="flex-1 bg-festival-yellow text-festival-black py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {resetLoading ? <Loader className="h-4 w-4 animate-spin" /> : 'Modifier le mot de passe'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}