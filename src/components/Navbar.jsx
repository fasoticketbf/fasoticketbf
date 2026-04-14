import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogOut, Ticket, Menu, X, Home, ShoppingBag, User, Shield, QrCode, LayoutDashboard, Users, CalendarClock, Truck } from 'lucide-react';
import { useState, useEffect } from 'react';
import { isTransportActive } from '../lib/supabase';

export default function Navbar() {
  const { user, profile, signOut, isAdmin, isOrganisateur, isAgent, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [transportActive, setTransportActive] = useState(false);

  // Effet pour détecter le scroll
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Vérifier si le module Transport est activé
  useEffect(() => {
    const checkTransport = async () => {
      try {
        const active = await isTransportActive();
        setTransportActive(active);
      } catch (error) {
        console.error('Erreur vérification transport:', error);
        setTransportActive(false);
      }
    };
    checkTransport();
  }, []);

  // Fermer le menu mobile lors du changement de page
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/');
      setIsMenuOpen(false);
    } catch (error) {
      console.error('Erreur déconnexion:', error);
      window.location.href = '/';
    }
  };

  // Déterminer si l'utilisateur est authentifié avec un rôle valide
  const isAuthenticated = user && (isAdmin || isOrganisateur || isAgent);

  // Ne pas afficher le menu pendant le chargement de l'auth
  if (loading) {
    return (
      <nav className="bg-festival-black border-b border-festival-yellow/20 sticky top-0 z-50 h-16">
        <div className="container mx-auto px-4 h-full flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Ticket className="h-8 w-8 text-festival-yellow animate-pulse" />
            <span className="text-xl font-bold text-white">
              FASO<span className="text-festival-yellow">TICKET</span>
            </span>
          </div>
          <div className="w-24 h-8 bg-festival-gray/50 rounded animate-pulse"></div>
        </div>
      </nav>
    );
  }

  // Navigation items pour le menu
  const navItems = [
    { path: '/', label: 'Accueil', icon: Home, showWhen: true },
    { path: '/boutique', label: 'Boutique', icon: ShoppingBag, showWhen: true },
    { path: '/reservation/inscription', label: 'Réserver', icon: CalendarClock, showWhen: true },
    { path: '/transport', label: 'Transport', icon: Truck, showWhen: transportActive },
    { path: '/partenaires', label: 'Partenaires', icon: Users, showWhen: true },
    { path: '/organisateur/dashboard', label: 'Dashboard', icon: LayoutDashboard, showWhen: isOrganisateur },
    { path: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, showWhen: isAdmin },
    { path: '/agent/dashboard', label: 'Dashboard', icon: LayoutDashboard, showWhen: isAgent },
    { path: '/scanner', label: 'Scanner', icon: QrCode, showWhen: isOrganisateur || isAdmin || isAgent },
  ];

  // Filtrer les items visibles
  const visibleNavItems = navItems.filter(item => item.showWhen);

  return (
    <nav className={`bg-festival-black border-b border-festival-yellow/20 sticky top-0 z-50 transition-shadow duration-300 ${scrolled ? 'shadow-lg shadow-festival-yellow/5' : ''}`}>
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2 group">
            <Ticket className="h-8 w-8 text-festival-yellow transition-transform group-hover:scale-110" />
            <span className="text-xl font-bold text-white">
              FASO<span className="text-festival-yellow">TICKET</span>
            </span>
          </Link>

          {/* Menu Desktop */}
          <div className="hidden md:flex items-center space-x-6">
            {visibleNavItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 transition ${
                  location.pathname === item.path
                    ? 'text-festival-yellow font-medium'
                    : 'text-gray-300 hover:text-festival-yellow'
                }`}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            ))}
            
            {user ? (
              <div className="flex items-center gap-4 ml-4 pl-4 border-l border-festival-gray">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-festival-yellow/20 flex items-center justify-center">
                    <span className="text-sm text-festival-yellow font-bold">
                      {profile?.nom_structure?.charAt(0) || profile?.nom_complet?.charAt(0) || user?.email?.charAt(0) || 'U'}
                    </span>
                  </div>
                  <span className="text-sm text-gray-300 hidden lg:block">
                    {profile?.nom_structure || profile?.nom_complet || user?.email?.split('@')[0]}
                  </span>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center space-x-1 text-festival-red hover:text-red-400 transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Déconnexion</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg hover:bg-yellow-400 transition font-medium"
              >
                Connexion
              </Link>
            )}
          </div>

          {/* Menu Mobile Button */}
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="md:hidden text-white focus:outline-none p-2 rounded-lg hover:bg-festival-gray/50 transition"
            aria-label="Menu"
          >
            {isMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {/* Menu Mobile Dropdown */}
        <div
          className={`md:hidden overflow-hidden transition-all duration-300 ease-in-out ${
            isMenuOpen ? 'max-h-[500px] py-4 border-t border-festival-yellow/20' : 'max-h-0'
          }`}
        >
          <div className="flex flex-col space-y-3">
            {visibleNavItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-2 py-2 rounded-lg transition ${
                  location.pathname === item.path
                    ? 'bg-festival-yellow/10 text-festival-yellow font-medium'
                    : 'text-gray-300 hover:bg-festival-gray/20 hover:text-festival-yellow'
                }`}
              >
                <item.icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            ))}
            
            {user ? (
              <>
                <div className="flex items-center gap-3 px-2 py-2 border-t border-festival-gray pt-3 mt-1">
                  <div className="w-8 h-8 rounded-full bg-festival-yellow/20 flex items-center justify-center">
                    <User className="h-4 w-4 text-festival-yellow" />
                  </div>
                  <div>
                    <p className="text-white text-sm font-medium">
                      {profile?.nom_structure || profile?.nom_complet || user?.email?.split('@')[0]}
                    </p>
                    <p className="text-xs text-gray-500">{user?.email}</p>
                  </div>
                </div>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-3 text-festival-red hover:text-red-400 transition px-2 py-2 rounded-lg hover:bg-festival-red/10"
                >
                  <LogOut className="h-5 w-5" />
                  <span>Déconnexion</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                className="bg-festival-yellow text-festival-black px-4 py-2 rounded-lg hover:bg-yellow-400 transition font-medium text-center mt-2"
              >
                Connexion
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}