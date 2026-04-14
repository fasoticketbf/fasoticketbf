import React, { useState, useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader, AlertCircle, WifiOff } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ProtectedRoute({ 
  children, 
  allowedRoles = [], 
  redirectTo = '/login', 
  fallbackPath = '/',
  requireActive = true
}) {
  const { 
    user, 
    profile, 
    loading, 
    initialized, 
    sessionExpired,
    networkError
  } = useAuth();
  
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const mountedRef = useRef(true);
  const toastShownRef = useRef({
    noRole: false,
    accessDenied: false
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (initialized) {
      setChecking(false);
    }
  }, [initialized]);

  if (!initialized || loading || checking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-festival-black">
        <Loader className="h-12 w-12 text-festival-yellow animate-spin mb-4" />
        <p className="text-gray-400 text-sm">Chargement...</p>
      </div>
    );
  }

  if (networkError) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Connexion perdue</h2>
          <p className="text-gray-400 mb-6">Vérifiez votre connexion internet et réessayez.</p>
          <button onClick={() => window.location.reload()} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Réessayer</button>
        </div>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Session expirée</h2>
          <p className="text-gray-400 mb-6">Veuillez vous reconnecter.</p>
          <button onClick={() => window.location.href = '/login'} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Se reconnecter</button>
        </div>
      </div>
    );
  }

  if (!user) {
    const returnUrl = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`${redirectTo}?returnTo=${returnUrl}`} state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0) {
    const userRole = profile?.role;
    
    if (!userRole) {
      if (!toastShownRef.current.noRole) {
        toastShownRef.current.noRole = true;
        toast.error('Profil utilisateur invalide. Contactez le support.');
        setTimeout(() => { toastShownRef.current.noRole = false; }, 5000);
      }
      return <Navigate to={fallbackPath} replace />;
    }
    
    if (!allowedRoles.includes(userRole)) {
      if (!toastShownRef.current.accessDenied) {
        toastShownRef.current.accessDenied = true;
        toast.error(`Accès non autorisé. Rôle requis: ${allowedRoles.join(', ')}`);
        setTimeout(() => { toastShownRef.current.accessDenied = false; }, 5000);
      }
      return <Navigate to={fallbackPath} replace />;
    }
  }

  if (requireActive && profile && profile.est_actif === false) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Compte désactivé</h2>
          <p className="text-gray-400 mb-6">Contactez l'administrateur.</p>
          <button onClick={() => window.location.href = '/'} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Accueil</button>
        </div>
      </div>
    );
  }

  // GESTION DE L'EXPIRATION - PAS DE TOAST, JUSTE BLOCAGE SI EXPIRE
  if (profile?.role === 'organisateur' && profile?.date_expiration) {
    const expirationDate = new Date(profile.date_expiration);
    const now = new Date();
    
    if (expirationDate < now) {
      return (
        <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Compte expiré</h2>
            <p className="text-gray-400 mb-6">Contactez l'administrateur.</p>
            <button onClick={() => window.location.href = '/'} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Accueil</button>
          </div>
        </div>
      );
    }
  }

  if (profile?.role === 'agent' && profile?.est_actif === false) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Compte agent désactivé</h2>
          <p className="text-gray-400 mb-6">Contactez votre organisateur.</p>
          <button onClick={() => window.location.href = '/'} className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition">Accueil</button>
        </div>
      </div>
    );
  }

  return children;
}