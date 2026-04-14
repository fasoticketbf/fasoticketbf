import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Award, Ticket, Crown, Sparkles, Building2, Sofa, Loader, Shield, Calendar, MapPin, User } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function TicketDisplay({
  imageUrl,
  nom,
  categorie,
  badgeCouleur = '#FFD700',
  code,
  qrValue,
  evenementNom,
  evenementDate,
  evenementLieu,
  evenementInfos,
  beneficiaireNom,
  role,
  photoIdentiteUrl,
  avantages = [],
  utilisationsRestantes,
  utilisationsMax,
  estUtilise = false,
  estTelecharge = false,
  estScanne = false,
  expiresAt = null,
  afficheUrl
}) {
  const [qrLoaded, setQrLoaded] = useState(false);
  const [photoIdentiteError, setPhotoIdentiteError] = useState(false);
  const [ticketImageError, setTicketImageError] = useState(false);

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'EEEE dd MMMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const formatTime = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'HH:mm', { locale: fr });
    } catch {
      return '';
    }
  };

  const getIconeForCategorie = () => {
    switch(categorie) {
      case 'vip': return <Crown className="h-4 w-4" />;
      case 'vvip': return <Sparkles className="h-4 w-4" />;
      case 'stand': return <Building2 className="h-4 w-4" />;
      case 'salon': return <Sofa className="h-4 w-4" />;
      case 'badge': return <Award className="h-4 w-4" />;
      default: return <Ticket className="h-4 w-4" />;
    }
  };

  const getTypeLabel = () => {
    if (categorie === 'badge') return 'BADGE';
    return categorie?.toUpperCase() || 'TICKET';
  };

  const getStatusInfo = () => {
    if (estScanne) {
      return { text: 'SCANNÉ', color: 'text-red-400', bgColor: 'bg-red-500/20', borderColor: 'border-red-500/30' };
    }
    if (estUtilise && !estScanne) {
      return { text: 'UTILISÉ', color: 'text-orange-400', bgColor: 'bg-orange-500/20', borderColor: 'border-orange-500/30' };
    }
    if (estTelecharge && !estScanne && !estUtilise) {
      return { text: 'TÉLÉCHARGÉ', color: 'text-yellow-400', bgColor: 'bg-yellow-500/20', borderColor: 'border-yellow-500/30' };
    }
    if (expiresAt && new Date(expiresAt) < new Date()) {
      return { text: 'EXPIRÉ', color: 'text-red-400', bgColor: 'bg-red-500/20', borderColor: 'border-red-500/30' };
    }
    return { text: 'VALIDE', color: 'text-green-400', bgColor: 'bg-green-500/20', borderColor: 'border-green-500/30' };
  };

  const status = getStatusInfo();
  const hasValidPhoto = photoIdentiteUrl && photoIdentiteUrl !== '' && photoIdentiteUrl !== null && !photoIdentiteError;

  useEffect(() => {
    if (qrValue && qrValue !== '') {
      setQrLoaded(true);
    }
  }, [qrValue]);

  const hasValidQr = qrValue && qrValue !== '';

  return (
    <div className="relative rounded-2xl overflow-hidden shadow-2xl w-full" style={{ maxWidth: '1000px', marginLeft: 'auto', marginRight: 'auto' }}>
      {/* Fond avec affiche de l'événement */}
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ 
          backgroundImage: afficheUrl ? `url(${afficheUrl})` : 'none',
          filter: 'blur(8px) brightness(0.3)',
          transform: 'scale(1.1)'
        }}
      />
      
      {/* Overlay de couleur */}
      <div className="absolute inset-0 bg-black/60" />
      
      {/* Contenu principal */}
      <div className="relative z-10 p-5">
        {/* En-tête : Type et Statut */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div 
              className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5"
              style={{ backgroundColor: badgeCouleur, color: '#000' }}
            >
              {getIconeForCategorie()}
              <span>{getTypeLabel()}</span>
            </div>
            <span className="text-white font-bold text-base">{nom}</span>
          </div>
          <div className={`px-3 py-1.5 rounded-full text-xs font-bold ${status.bgColor} ${status.color} border ${status.borderColor}`}>
            {status.text}
          </div>
        </div>

        {/* Ligne 1 : Photo d'identité + QR Code + Photo du ticket */}
        <div className="flex items-stretch gap-2 mb-2">
          {/* Photo d'identité - Cadre horizontal */}
          <div className="flex-1 bg-black/40 backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden" style={{ minHeight: '120px' }}>
            {hasValidPhoto ? (
              <img 
                src={photoIdentiteUrl} 
                alt="Pièce d'identité"
                className="w-full h-full object-cover"
                onError={() => setPhotoIdentiteError(true)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3">
                <Shield className="h-8 w-8 text-white/30 mb-1" />
                <p className="text-white/50 text-xs text-center">Photo d'identité</p>
              </div>
            )}
          </div>

          {/* QR Code - Petit et carré */}
          <div className="bg-black/40 backdrop-blur-sm rounded-xl border border-white/10 p-2 flex items-center justify-center" style={{ width: '100px', minWidth: '100px' }}>
            {hasValidQr ? (
              <QRCodeSVG 
                value={qrValue}
                size={80}
                level="H"
                includeMargin={false}
                bgColor="#FFFFFF"
                fgColor="#000000"
              />
            ) : (
              <div className="w-20 h-20 flex items-center justify-center">
                <Loader className="h-6 w-6 text-white/40 animate-spin" />
              </div>
            )}
          </div>

          {/* Photo du ticket - Cadre horizontal */}
          <div className="flex-1 bg-black/40 backdrop-blur-sm rounded-xl border border-white/10 overflow-hidden" style={{ minHeight: '120px' }}>
            {imageUrl && !ticketImageError ? (
              <img 
                src={imageUrl} 
                alt={nom}
                className="w-full h-full object-cover"
                onError={() => setTicketImageError(true)}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3">
                <Ticket className="h-8 w-8 text-white/30 mb-1" />
                <p className="text-white/50 text-xs text-center">Image du ticket</p>
              </div>
            )}
          </div>
        </div>

        {/* Espace réduit */}
        
        {/* Ligne 2 : Événement */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2 mb-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-white text-xs">
            <span className="text-festival-yellow">📋</span>
            {evenementNom && <span className="font-medium">{evenementNom}</span>}
            {evenementDate && (
              <>
                <span className="text-white/30">•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-festival-yellow" />
                  {formatDate(evenementDate)} {formatTime(evenementDate)}
                </span>
              </>
            )}
            {evenementLieu && (
              <>
                <span className="text-white/30">•</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-festival-yellow" />
                  {evenementLieu}
                </span>
              </>
            )}
          </div>
          {/* CORRECTION 1 : infos sur le lieu placé EN DESSOUS DU LIEU */}
          {evenementInfos && (
            <div className="text-white/40 text-xs mt-1 ml-5">{evenementInfos}</div>
          )}
        </div>

        {/* Espace réduit */}
        
        {/* Ligne 3 : Bénéficiaire + Rôle */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2 mb-1.5">
          <div className="flex items-baseline gap-4">
            {beneficiaireNom && (
              <div className="flex items-center gap-2">
                <span className="text-festival-yellow text-xs">👤 BÉNÉFICIAIRE:</span>
                <span className="text-white font-medium text-sm">{beneficiaireNom}</span>
              </div>
            )}
            {role && (
              <div className="flex items-center gap-2">
                <span className="text-festival-yellow text-xs">🎭 RÔLE:</span>
                <span className="text-white text-sm">{role}</span>
              </div>
            )}
          </div>
        </div>

        {/* Espace réduit */}
        
        {/* Ligne 4 : Code unique */}
        <div className="bg-black/40 backdrop-blur-sm rounded-lg border border-white/10 px-3 py-2">
          <div className="flex items-center gap-2">
            <span className="text-festival-yellow text-xs">🔑 CODE UNIQUE:</span>
            <span className="text-festival-yellow font-mono text-sm tracking-wider">{code}</span>
          </div>
        </div>

        {/* CORRECTION 2 : Pied de page en JAUNE */}
        <div className="mt-3 text-center">
          <p className="text-festival-yellow text-[10px]">
            FASO TICKET - Billetterie sécurisée
          </p>
        </div>
      </div>
    </div>
  );
}