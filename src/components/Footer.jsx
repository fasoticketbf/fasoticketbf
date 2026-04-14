import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Facebook, MessageCircle, Users, Rocket, CalendarClock, Truck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { isTransportActive } from '../lib/supabase';

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const [sponsors, setSponsors] = useState([]);
  const [loadingSponsors, setLoadingSponsors] = useState(true);
  const [transportActive, setTransportActive] = useState(false);

  useEffect(() => {
    fetchSponsors();
    checkTransportActive();
  }, []);

  const fetchSponsors = async () => {
    try {
      setLoadingSponsors(true);
      
      const { data, error } = await supabase
        .from('sponsors')
        .select('*')
        .eq('est_actif', true)
        .order('ordre', { ascending: true });

      if (error) throw error;
      
      setSponsors(data || []);
    } catch (error) {
      console.error('Erreur chargement sponsors:', error);
    } finally {
      setLoadingSponsors(false);
    }
  };

  const checkTransportActive = async () => {
    try {
      const active = await isTransportActive();
      setTransportActive(active);
    } catch (error) {
      console.error('Erreur vérification transport:', error);
      setTransportActive(false);
    }
  };

  const handleWhatsAppClickJaune = () => {
    window.location.href = 'https://wa.me/22601765372';
  };

  const handleWhatsAppClickBlanc = () => {
    window.location.href = 'https://wa.me/22607396519';
  };

  const handleFacebookClick = () => {
    window.open('https://www.facebook.com/profile.php?id=61577649962184', '_blank');
  };

  return (
    <footer className="bg-festival-black border-t border-festival-yellow/20">
      <div className="container mx-auto px-4 py-8">
        {/* Première ligne : Logo + Contact + Réseaux */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Logo et description */}
          <div>
            <div className="flex items-center space-x-2 mb-4">
              <span className="text-xl font-bold text-white">
                FASO<span className="text-festival-yellow">TICKET</span>
              </span>
            </div>
            <p className="text-gray-400 text-sm mb-4">
              Solution de billetterie simple, rapide et sécurisée pour vos événements au Burkina Faso.
              Paiement mobile, tickets numériques et scan à l'entrée.
            </p>
            <Link
              to="/paiement"
              className="inline-flex items-center gap-2 bg-festival-yellow text-festival-black px-4 py-2 rounded-lg font-bold text-sm hover:bg-yellow-400 transition"
            >
              <Rocket className="h-4 w-4" />
              Commencer maintenant
            </Link>
          </div>

          {/* Liens utiles */}
          <div>
            <h3 className="text-white font-bold mb-4">Liens utiles</h3>
            <ul className="space-y-2">
              <li>
                <Link to="/" className="text-gray-400 hover:text-festival-yellow transition text-sm">
                  Accueil
                </Link>
              </li>
              <li>
                <Link to="/boutique" className="text-gray-400 hover:text-festival-yellow transition text-sm">
                  Billetterie
                </Link>
              </li>
              <li>
                <Link to="/reservation/inscription" className="text-gray-400 hover:text-festival-yellow transition text-sm flex items-center gap-1">
                  <CalendarClock className="h-3 w-3" /> Réserver un ticket
                </Link>
              </li>
              {transportActive && (
                <li>
                  <Link to="/transport" className="text-gray-400 hover:text-festival-yellow transition text-sm flex items-center gap-1">
                    <Truck className="h-3 w-3" /> Transport interurbain
                  </Link>
                </li>
              )}
              <li>
                <Link to="/partenaires" className="text-gray-400 hover:text-festival-yellow transition text-sm flex items-center gap-1">
                  <Users className="h-3 w-3" /> Nos partenaires
                </Link>
              </li>
              <li>
                <Link to="/login" className="text-gray-400 hover:text-festival-yellow transition text-sm">
                  Espace organisateur
                </Link>
              </li>
              <li>
                <Link to="/paiement" className="text-gray-400 hover:text-festival-yellow transition text-sm">
                  🚀 Devenir organisateur
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-bold mb-4">Contact</h3>
            <div className="space-y-2 text-gray-400">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-festival-yellow" />
                <a href="tel:+22601765372" className="hover:text-festival-yellow transition text-sm">
                  01 765 372
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-festival-yellow" />
                <a href="tel:+22607396519" className="hover:text-festival-yellow transition text-sm">
                  07 396 519
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-festival-yellow" />
                <a href="mailto:fasoticket@yahoo.com" className="hover:text-festival-yellow transition text-sm">
                  fasoticket@yahoo.com
                </a>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-festival-yellow" />
                <span className="text-sm">Ouagadougou, Burkina Faso</span>
              </div>
            </div>
          </div>

          {/* Réseaux sociaux */}
          <div>
            <h3 className="text-white font-bold mb-4">Suivez-nous</h3>
            <div className="flex space-x-4">
              <button
                onClick={handleFacebookClick}
                className="bg-festival-gray p-2 rounded-lg hover:bg-festival-yellow/20 transition"
                title="Facebook"
              >
                <Facebook className="h-5 w-5 text-festival-yellow" />
              </button>
              <button
                onClick={handleWhatsAppClickJaune}
                className="bg-festival-gray p-2 rounded-lg hover:bg-festival-yellow/20 transition"
                title="WhatsApp"
              >
                <MessageCircle className="h-5 w-5 text-festival-yellow" />
              </button>
              <button
                onClick={handleWhatsAppClickBlanc}
                className="bg-festival-gray p-2 rounded-lg hover:bg-festival-yellow/20 transition"
                title="WhatsApp"
              >
                <MessageCircle className="h-5 w-5 text-white" />
              </button>
            </div>
          </div>
        </div>

        {/* Section sponsors */}
        {sponsors.length > 0 && (
          <div className="border-t border-festival-gray pt-6 mb-6">
            <h3 className="text-white font-bold text-center mb-4">Nos sponsors</h3>
            <div className="flex flex-wrap justify-center gap-8">
              {sponsors.map((sponsor) => (
                <a
                  key={sponsor.id}
                  href={sponsor.site_web || '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col items-center"
                  title={sponsor.nom}
                >
                  {sponsor.logo_url ? (
                    <img
                      src={sponsor.logo_url}
                      alt={sponsor.nom}
                      className="w-12 h-12 object-contain rounded-full bg-white p-1 group-hover:scale-110 transition"
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = 'https://via.placeholder.com/48?text=' + sponsor.nom?.charAt(0);
                      }}
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-festival-yellow/10 flex items-center justify-center group-hover:bg-festival-yellow/20 transition">
                      <span className="text-festival-yellow font-bold text-lg">
                        {sponsor.nom?.charAt(0) || '?'}
                      </span>
                    </div>
                  )}
                  <p className="text-gray-400 text-xs text-center mt-2">{sponsor.nom}</p>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Copyright */}
        <div className="border-t border-festival-gray pt-6 text-center">
          <p className="text-gray-400 text-sm">
            © {currentYear} FASO TICKET. Tous droits réservés.
          </p>
        </div>
      </div>
    </footer>
  );
}