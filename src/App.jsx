import React, { useState, useEffect, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import InstallPrompt from './components/InstallPrompt';
import OfflineHandler from './components/OfflineHandler';
import { Loader, AlertCircle, WifiOff, RefreshCw } from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { useThemeDecorations } from './hooks/useThemeDecorations';
import { isTransportActive } from './lib/supabase';

// =====================================================
// IMPORTS DES PAGES
// =====================================================
import Accueil from './pages/Accueil';
import Boutique from './pages/Boutique';
import TicketDetail from './pages/TicketDetail';
import Achat from './pages/Achat';
import Login from './pages/Login';
import MonTicket from './pages/MonTicket';
import Redeem from './pages/Redeem';
import DashboardOrganisateur from './pages/DashboardOrganisateur';
import CreerEvenement from './pages/CreerEvenement';
import GestionAgents from './pages/GestionAgents';
import DashboardAdmin from './pages/DashboardAdmin';
import AgentDashboard from './pages/AgentDashboard';
import Scanner from './pages/Scanner';
import VerifyCode from './pages/VerifyCode';
import Partenaires from './pages/Partenaires';
import Paiement from './pages/Paiement';
import Reactivation from './pages/Reactivation';
import InscriptionReservation from './pages/InscriptionReservation';
import LoginReservation from './pages/LoginReservation';
import BoutiqueReservation from './pages/BoutiqueReservation';
import MesReservations from './pages/MesReservations';
import TransportAccueil from './pages/transport/TransportAccueil';
import TransportSociete from './pages/transport/TransportSociete';
import TransportAbonnement from './pages/transport/TransportAbonnement';
import TransportReservation from './pages/transport/TransportReservation';
import TransportPaiement from './pages/transport/TransportPaiement';
import TransportDashboard from './pages/transport/TransportDashboard';

// Composants
import Navbar from './components/Navbar';
import Footer from './components/Footer';

// =====================================================
// COMPOSANT DE CHARGEMENT
// =====================================================
function LoadingSpinner({ message = 'Chargement...' }) {
  const [showRetry, setShowRetry] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  
  useEffect(() => {
    const timer = setTimeout(() => setShowRetry(true), 5000);
    
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);
    
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);
  
  return (
    <div className="min-h-screen bg-festival-black flex items-center justify-center">
      <div className="text-center">
        {isOffline ? (
          <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
        ) : (
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
        )}
        <p className="text-gray-400">{isOffline ? 'Connexion internet perdue' : message}</p>
        {showRetry && !isOffline && (
          <button
            onClick={() => window.location.reload()}
            className="mt-4 bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition flex items-center gap-2 mx-auto"
          >
            <RefreshCw className="h-4 w-4" />
            Rafraîchir la page
          </button>
        )}
      </div>
    </div>
  );
}

// =====================================================
// COMPOSANT D'ERREUR
// =====================================================
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false, 
      error: null,
      isOffline: !navigator.onLine
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('❌ Erreur capturée:', error, errorInfo);
  }
  
  componentDidMount() {
    window.addEventListener('offline', () => this.setState({ isOffline: true }));
    window.addEventListener('online', () => this.setState({ isOffline: false }));
  }
  
  componentWillUnmount() {
    window.removeEventListener('offline', () => {});
    window.removeEventListener('online', () => {});
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
    setTimeout(() => window.location.reload(), 100);
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
            {this.state.isOffline ? (
              <WifiOff className="h-16 w-16 text-festival-red mx-auto mb-4" />
            ) : (
              <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            )}
            <h2 className="text-2xl font-bold text-white mb-2">
              {this.state.isOffline ? 'Connexion perdue' : 'Une erreur est survenue'}
            </h2>
            <p className="text-gray-400 mb-4">
              {this.state.isOffline 
                ? 'Vérifiez votre connexion internet et réessayez.'
                : this.state.error?.message || 'Erreur inconnue'}
            </p>
            <button
              onClick={this.handleRetry}
              className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
            >
              Rafraîchir la page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// =====================================================
// COMPOSANT DE REDIRECTION BASÉ SUR LE RÔLE
// =====================================================
function RoleBasedRedirect() {
  const { profile, user, initialized, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [redirected, setRedirected] = useState(false);
  const redirectAttemptedRef = React.useRef(false);

  useEffect(() => {
    if (!initialized || redirected || loading || redirectAttemptedRef.current) return;

    const currentPath = location.pathname;
    
    const publicPaths = [
      '/', '/boutique', '/ticket/', '/verify/', '/acheter/', '/login', 
      '/redeem', '/verify-code/', '/scan/', '/partenaires', '/paiement', '/reactivation',
      '/reservation/inscription', '/reservation/login',
      '/transport', '/transport/societe/', '/transport/abonnement', '/transport/reservation', '/transport/paiement'
    ];
    
    const isPublicPage = publicPaths.some(path => currentPath === path || currentPath.startsWith(path));
    
    if (isPublicPage) return;

    if (!user) {
      redirectAttemptedRef.current = true;
      setRedirected(true);
      const returnTo = encodeURIComponent(currentPath + location.search);
      navigate(`/login?returnTo=${returnTo}`, { replace: true });
      return;
    }

    if (user && profile) {
      redirectAttemptedRef.current = true;
      setRedirected(true);
      
      setTimeout(() => {
        if (profile.role === 'admin' && !currentPath.startsWith('/admin')) {
          navigate('/admin/dashboard', { replace: true });
        }
        else if (profile.role === 'organisateur' && !currentPath.startsWith('/organisateur')) {
          navigate('/organisateur/dashboard', { replace: true });
        }
        else if (profile.role === 'agent' && !currentPath.startsWith('/agent')) {
          navigate('/agent/dashboard', { replace: true });
        }
        else if (profile.role === 'societe_transport' && !currentPath.startsWith('/transport')) {
          navigate('/transport/dashboard', { replace: true });
        }
      }, 100);
    }
  }, [user, profile, initialized, redirected, navigate, location, loading]);

  return null;
}

// =====================================================
// COMPOSANT DE GESTION DU SERVICE WORKER
// =====================================================
function ServiceWorkerRegistration() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
          .then((registration) => {
            console.log('✅ Service Worker enregistré:', registration.scope);
          })
          .catch((error) => {
            console.log('❌ Échec Service Worker:', error);
          });
      });
    }
  }, []);

  return null;
}

// =====================================================
// COMPOSANT DE PROTECTION DES ROUTES DE RÉSERVATION
// =====================================================
function ReservationRoute({ children }) {
  const clientId = localStorage.getItem('reservation_client_id');
  
  if (!clientId) {
    return <Navigate to="/reservation/login" replace />;
  }
  
  return children;
}

// =====================================================
// COMPOSANT DE PROTECTION DES ROUTES TRANSPORT
// =====================================================
function TransportRoute({ children, requiredRole = null }) {
  const { profile, user } = useAuth();
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (requiredRole && profile?.role !== requiredRole) {
    return <Navigate to="/" replace />;
  }
  
  return children;
}

// =====================================================
// COMPOSANT DE PAGE TRANSPORT AVEC VÉRIFICATION
// =====================================================
function TransportPage({ children }) {
  const [transportActive, setTransportActive] = useState(null);
  const [checking, setChecking] = useState(true);
  const checkAttemptedRef = React.useRef(false);

  useEffect(() => {
    if (checkAttemptedRef.current) return;
    checkAttemptedRef.current = true;
    
    const checkTransport = async () => {
      try {
        const active = await isTransportActive();
        setTransportActive(active);
      } catch (error) {
        console.error('Erreur vérification transport:', error);
        setTransportActive(false);
      } finally {
        setChecking(false);
      }
    };
    
    const timeout = setTimeout(() => {
      if (checking) {
        setChecking(false);
        setTransportActive(false);
      }
    }, 10000);
    
    checkTransport();
    
    return () => clearTimeout(timeout);
  }, []);

  if (checking) {
    return <LoadingSpinner message="Vérification du module..." />;
  }

  if (!transportActive) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// =====================================================
// COMPOSANT D'APPLICATION AVEC THÈME
// =====================================================
function ThemedApp() {
  const { loading: themeLoading } = useTheme();
  useThemeDecorations();
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 100);
    return () => clearTimeout(timer);
  }, []);

  if (!showContent && themeLoading) {
    return <LoadingSpinner message="Application du thème..." />;
  }

  return <AppRoutes />;
}

// =====================================================
// COMPOSANT PRINCIPAL DES ROUTES
// =====================================================
function AppRoutes() {
  const { initialized, loading, networkError } = useAuth();
  const [manualRetry, setManualRetry] = useState(false);
  const [stuckTimeout, setStuckTimeout] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (loading && initialized) {
        setStuckTimeout(true);
      }
    }, 15000);
    
    return () => clearTimeout(timer);
  }, [loading, initialized]);

  if (!initialized) {
    return <LoadingSpinner message="Initialisation de l'application..." />;
  }

  if (loading && !manualRetry) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center">
        <div className="text-center">
          <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Chargement de votre profil...</p>
          {stuckTimeout && (
            <button
              onClick={() => setManualRetry(true)}
              className="mt-4 text-festival-yellow text-sm hover:underline"
            >
              Bloqué ? Cliquez ici
            </button>
          )}
        </div>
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
          <button
            onClick={() => window.location.reload()}
            className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <RoleBasedRedirect />
      <OfflineHandler />
      <InstallPrompt />
      <Routes>
        {/* Pages publiques - Événementiel */}
        <Route path="/" element={<Accueil />} />
        <Route path="/boutique" element={<Boutique />} />
        <Route path="/ticket/:id" element={<TicketDetail />} />
        <Route path="/acheter/:id" element={<Achat />} />
        <Route path="/verify/:id" element={<MonTicket />} />
        <Route path="/login" element={<Login />} />
        <Route path="/redeem" element={<Redeem />} />
        <Route path="/partenaires" element={<Partenaires />} />
        <Route path="/paiement" element={<Paiement />} />
        <Route path="/reactivation" element={<Reactivation />} />
        
        {/* Pages pour les tickets codes */}
        <Route path="/verify-code/:id" element={<VerifyCode />} />
        <Route path="/scan/:id" element={<Scanner />} />

        {/* Routes pour le système de réservation */}
        <Route path="/reservation/inscription" element={<InscriptionReservation />} />
        <Route path="/reservation/login" element={<LoginReservation />} />
        <Route path="/reservation/boutique" element={
          <ReservationRoute>
            <BoutiqueReservation />
          </ReservationRoute>
        } />
        <Route path="/reservation/mes-reservations" element={
          <ReservationRoute>
            <MesReservations />
          </ReservationRoute>
        } />

        {/* ROUTES TRANSPORT */}
        <Route path="/transport" element={
          <TransportPage>
            <TransportAccueil />
          </TransportPage>
        } />
        <Route path="/transport/societe/:slug" element={
          <TransportPage>
            <TransportSociete />
          </TransportPage>
        } />
        <Route path="/transport/abonnement" element={
          <TransportPage>
            <TransportAbonnement />
          </TransportPage>
        } />
        <Route path="/transport/reservation/:societeSlug/:trajetId" element={
          <TransportPage>
            <TransportReservation />
          </TransportPage>
        } />
        <Route path="/transport/paiement/:reservationId" element={
          <TransportPage>
            <TransportPaiement />
          </TransportPage>
        } />
        
        <Route path="/transport/dashboard" element={
          <TransportPage>
            <TransportRoute requiredRole="societe_transport">
              <TransportDashboard />
            </TransportRoute>
          </TransportPage>
        } />

        {/* Pages protégées - Organisateur */}
        <Route path="/organisateur/dashboard" element={
          <ProtectedRoute allowedRoles={['organisateur', 'admin']}>
            <DashboardOrganisateur />
          </ProtectedRoute>
        } />
        <Route path="/organisateur/evenement/nouveau" element={
          <ProtectedRoute allowedRoles={['organisateur', 'admin']}>
            <CreerEvenement />
          </ProtectedRoute>
        } />
        <Route path="/organisateur/agents" element={
          <ProtectedRoute allowedRoles={['organisateur', 'admin']}>
            <GestionAgents />
          </ProtectedRoute>
        } />

        {/* Pages protégées - Admin */}
        <Route path="/admin/dashboard" element={
          <ProtectedRoute allowedRoles={['admin']}>
            <DashboardAdmin />
          </ProtectedRoute>
        } />

        {/* Pages protégées - Agent */}
        <Route path="/agent/dashboard" element={
          <ProtectedRoute allowedRoles={['agent']}>
            <AgentDashboard />
          </ProtectedRoute>
        } />

        {/* Scanner - accessible à plusieurs rôles */}
        <Route path="/scanner" element={
          <ProtectedRoute allowedRoles={['organisateur', 'admin', 'agent']}>
            <Scanner />
          </ProtectedRoute>
        } />

        {/* Route par défaut */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================
function App() {
  const [routerReady, setRouterReady] = useState(false);
  const [initError, setInitError] = useState(null);

  useEffect(() => {
    try {
      setRouterReady(true);
    } catch (error) {
      console.error('Erreur initialisation:', error);
      setInitError(error);
    }
  }, []);

  if (initError) {
    return (
      <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
        <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
          <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Erreur d'initialisation</h2>
          <p className="text-gray-400 mb-6">{initError.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-festival-yellow text-festival-black px-6 py-3 rounded-lg font-bold hover:bg-yellow-400 transition"
          >
            Rafraîchir la page
          </button>
        </div>
      </div>
    );
  }

  if (!routerReady) {
    return <LoadingSpinner message="Préparation de l'application..." />;
  }

  return (
    <ErrorBoundary>
      <Router
        future={{
          v7_startTransition: true,
          v7_relativeSplatPath: true
        }}
      >
        <AuthProvider>
          <div className="min-h-screen flex flex-col bg-festival-black">
            <Navbar />
            <main className="flex-grow">
              <Suspense fallback={<LoadingSpinner message="Chargement de la page..." />}>
                <ThemedApp />
              </Suspense>
            </main>
            <Footer />
            <ServiceWorkerRegistration />
            <Toaster 
              position="top-center"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#2D2D2D',
                  color: '#fff',
                  border: '1px solid #FFD700',
                  borderRadius: '8px',
                },
                success: {
                  iconTheme: { primary: '#FFD700', secondary: '#000000' },
                  duration: 3000,
                },
                error: {
                  iconTheme: { primary: '#E63946', secondary: '#FFFFFF' },
                  duration: 4000,
                },
              }}
            />
          </div>
        </AuthProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;