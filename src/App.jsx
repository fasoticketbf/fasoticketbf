import React, { useState, useEffect, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import InstallPrompt from './components/InstallPrompt';
import OfflineHandler from './components/OfflineHandler';
import { Loader, AlertCircle, WifiOff } from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { useThemeDecorations } from './hooks/useThemeDecorations';
import { isTransportActive } from './lib/supabase';

// =====================================================
// IMPORT LAZY DES PAGES
// =====================================================
const Accueil = lazy(() => import('./pages/Accueil'));
const Boutique = lazy(() => import('./pages/Boutique'));
const TicketDetail = lazy(() => import('./pages/TicketDetail'));
const Achat = lazy(() => import('./pages/Achat'));
const Login = lazy(() => import('./pages/Login'));
const MonTicket = lazy(() => import('./pages/MonTicket'));
const Redeem = lazy(() => import('./pages/Redeem'));
const DashboardOrganisateur = lazy(() => import('./pages/DashboardOrganisateur'));
const CreerEvenement = lazy(() => import('./pages/CreerEvenement'));
const GestionAgents = lazy(() => import('./pages/GestionAgents'));
const DashboardAdmin = lazy(() => import('./pages/DashboardAdmin'));
const AgentDashboard = lazy(() => import('./pages/AgentDashboard'));
const Scanner = lazy(() => import('./pages/Scanner'));
const VerifyCode = lazy(() => import('./pages/VerifyCode'));
const Partenaires = lazy(() => import('./pages/Partenaires'));
const Paiement = lazy(() => import('./pages/Paiement'));
const Reactivation = lazy(() => import('./pages/Reactivation'));

// Pages de réservation
const InscriptionReservation = lazy(() => import('./pages/InscriptionReservation'));
const LoginReservation = lazy(() => import('./pages/LoginReservation'));
const BoutiqueReservation = lazy(() => import('./pages/BoutiqueReservation'));
const MesReservations = lazy(() => import('./pages/MesReservations'));

// Pages Transport
const TransportAccueil = lazy(() => import('./pages/transport/TransportAccueil'));
const TransportSociete = lazy(() => import('./pages/transport/TransportSociete'));
const TransportAbonnement = lazy(() => import('./pages/transport/TransportAbonnement'));
const TransportReservation = lazy(() => import('./pages/transport/TransportReservation'));
const TransportPaiement = lazy(() => import('./pages/transport/TransportPaiement'));
const TransportDashboard = lazy(() => import('./pages/transport/TransportDashboard'));

// Composants non-lazy
import Navbar from './components/Navbar';
import Footer from './components/Footer';

// =====================================================
// COMPOSANT DE CHARGEMENT
// =====================================================
function LoadingSpinner({ message = 'Chargement...' }) {
  return (
    <div className="min-h-screen bg-festival-black flex items-center justify-center">
      <div className="text-center">
        <Loader className="h-16 w-16 text-festival-yellow animate-spin mx-auto mb-4" />
        <p className="text-gray-400">{message}</p>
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
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('❌ Erreur capturée par ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-festival-black flex items-center justify-center p-4">
          <div className="bg-festival-dark rounded-xl p-8 border border-festival-red/30 max-w-md w-full text-center">
            <AlertCircle className="h-16 w-16 text-festival-red mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Une erreur est survenue</h2>
            <p className="text-gray-400 mb-4">{this.state.error?.message || 'Erreur inconnue'}</p>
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
  const redirectTimeoutRef = React.useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimeoutRef.current) clearTimeout(redirectTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!initialized || redirected || loading) return;

    const currentPath = location.pathname;
    
    // Chemins publics
    const publicPaths = [
      '/', '/boutique', '/ticket/', '/verify/', '/acheter/', '/login', 
      '/redeem', '/verify-code/', '/scan/', '/partenaires', '/paiement', '/reactivation',
      '/reservation/inscription', '/reservation/login',
      '/transport', '/transport/societe/', '/transport/abonnement', '/transport/reservation', '/transport/paiement'
    ];
    
    const isPublicPage = publicPaths.some(path => currentPath === path || currentPath.startsWith(path));
    
    if (isPublicPage) return;

    if (!user) {
      setRedirected(true);
      const returnTo = encodeURIComponent(currentPath + location.search);
      navigate(`/login?returnTo=${returnTo}`, { replace: true });
      return;
    }

    if (user && profile) {
      setRedirected(true);
      
      redirectTimeoutRef.current = setTimeout(() => {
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
  }, [user, profile, initialized, redirected, navigate, location]);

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
            console.log('✅ Service Worker enregistré avec succès:', registration.scope);
          })
          .catch((error) => {
            console.log('❌ Échec de l\'enregistrement du Service Worker:', error);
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

  useEffect(() => {
    const checkTransport = async () => {
      try {
        const active = await isTransportActive();
        console.log('🚛 Transport actif ?', active);
        setTransportActive(active);
      } catch (error) {
        console.error('Erreur vérification transport:', error);
        setTransportActive(false);
      } finally {
        setChecking(false);
      }
    };
    checkTransport();
  }, []);

  if (checking) {
    return <LoadingSpinner message="Vérification du module..." />;
  }

  // Si le module est actif, afficher la page, sinon rediriger
  if (!transportActive) {
    console.log('🚫 Module Transport désactivé, redirection vers accueil');
    return <Navigate to="/" replace />;
  }

  return children;
}

// =====================================================
// COMPOSANT D'APPLICATION AVEC THÈME ET DÉCORATIONS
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

  if (!initialized) {
    return <LoadingSpinner message="Chargement de l'application..." />;
  }

  if (loading) {
    return <LoadingSpinner message="Chargement de votre profil..." />;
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
    <Suspense fallback={<LoadingSpinner message="Chargement de la page..." />}>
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

        {/* ===================================================== */}
        {/* ROUTES TRANSPORT - AVEC VÉRIFICATION D'ACTIVATION */}
        {/* ===================================================== */}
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
        
        {/* Dashboard Société Transport */}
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
    </Suspense>
  );
}

// =====================================================
// COMPOSANT PRINCIPAL
// =====================================================
function App() {
  const [routerReady, setRouterReady] = useState(false);

  useEffect(() => {
    setRouterReady(true);
  }, []);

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
              <ThemedApp />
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
                loading: {
                  duration: 2000,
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