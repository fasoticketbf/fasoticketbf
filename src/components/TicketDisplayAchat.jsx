import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Ticket, Crown, Sparkles, Building2, Sofa, Loader, Calendar, MapPin, User, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function TicketDisplayAchat({
  imageUrl,
  nom,
  categorie,
  badgeCouleur = '#FFD700',
  transactionId,
  qrValue,
  evenementNom,
  evenementDate,
  evenementLieu,
  evenementInfos,
  acheteurNom,
  acheteurWhatsapp,
  estUtilise = false,
  estTelecharge = false,
  estScanne = false,
  afficheUrl,
  dateAchat,
  montant
}) {
  const [qrLoaded, setQrLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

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

  const formatDateTime = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd/MM/yyyy HH:mm', { locale: fr });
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
      default: return <Ticket className="h-4 w-4" />;
    }
  };

  const getTypeLabel = () => {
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
    return { text: 'VALIDE', color: 'text-green-400', bgColor: 'bg-green-500/20', borderColor: 'border-green-500/30' };
  };

  const status = getStatusInfo();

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
      <div className="relative z-10 p-6">
        {/* En-tête : Type et Statut */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div 
              className="px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2"
              style={{ backgroundColor: badgeCouleur, color: '#000' }}
            >
              {getIconeForCategorie()}
              <span>{getTypeLabel()}</span>
            </div>
            <span className="text-white font-bold text-lg">{nom}</span>
          </div>
          <div className={`px-4 py-2 rounded-full text-xs font-bold ${status.bgColor} ${status.color} border ${status.borderColor}`}>
            {status.text}
          </div>
        </div>

        {/* Corps : 2 colonnes */}
        <div className="flex flex-col md:flex-row gap-4">
          {/* Colonne Gauche - Image du ticket */}
          <div className="md:w-1/2">
            {imageUrl && !imageError ? (
              <div className="rounded-xl overflow-hidden border-2 border-white/20">
                <img 
                  src={imageUrl} 
                  alt={nom}
                  className="w-full h-auto object-contain"
                  onError={() => setImageError(true)}
                />
              </div>
            ) : (
              <div className="rounded-xl bg-black/40 border-2 border-dashed border-white/20 p-8 text-center">
                <Ticket className="h-12 w-12 text-white/40 mx-auto mb-2" />
                <p className="text-white/60 text-sm">Image du ticket</p>
              </div>
            )}
            
            {/* CORRECTION 1 : QR Code + ID Transaction placés en bas de la photo du ticket */}
            <div className="mt-3 bg-black/40 backdrop-blur-sm rounded-xl p-4 border border-white/10">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-festival-yellow text-xs mb-2 flex items-center gap-1">
                    <CreditCard className="h-3 w-3" /> QR CODE
                  </p>
                  <p className="text-white text-xs font-mono break-all">{transactionId || 'N/A'}</p>
                </div>
                <div className="bg-white p-2 rounded-xl">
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
                      <Loader className="h-8 w-8 text-gray-400 animate-spin" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Colonne Droite - Infos */}
          <div className="md:w-1/2 space-y-4">
            {/* Événement */}
            <div className="bg-black/40 backdrop-blur-sm rounded-xl p-4 border border-white/10">
              <h3 className="text-white font-bold text-lg mb-3 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-festival-yellow" />
                {evenementNom || 'Événement'}
              </h3>
              <div className="space-y-2 text-gray-200 text-sm">
                {evenementDate && (
                  <div className="flex items-center gap-2">
                    <span className="text-festival-yellow">📅</span>
                    <span>{formatDate(evenementDate)} à {formatTime(evenementDate)}</span>
                  </div>
                )}
                {evenementLieu && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-festival-yellow" />
                    <span>{evenementLieu}</span>
                  </div>
                )}
                {evenementInfos && (
                  <div className="text-xs text-gray-400 italic mt-2">{evenementInfos}</div>
                )}
              </div>
            </div>

            {/* Acheteur et Détails */}
            <div className="bg-black/40 backdrop-blur-sm rounded-xl p-4 border border-white/10">
              <div className="space-y-3">
                {acheteurNom && (
                  <div>
                    <p className="text-festival-yellow text-xs mb-1 flex items-center gap-1">
                      <User className="h-3 w-3" /> ACHETEUR
                    </p>
                    <p className="text-white font-medium">{acheteurNom}</p>
                    {acheteurWhatsapp && (
                      <p className="text-gray-400 text-xs">{acheteurWhatsapp}</p>
                    )}
                  </div>
                )}
                
                {dateAchat && (
                  <div>
                    <p className="text-festival-yellow text-xs mb-1">DATE D'ACHAT</p>
                    <p className="text-white text-sm">{formatDateTime(dateAchat)}</p>
                  </div>
                )}
                
                {montant && (
                  <div>
                    <p className="text-festival-yellow text-xs mb-1">MONTANT</p>
                    <p className="text-festival-yellow font-bold text-lg">{montant.toLocaleString()} FCFA</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* CORRECTION 2 : Pied de page en JAUNE */}
        <div className="mt-4 pt-4 border-t border-white/10 text-center">
          <p className="text-festival-yellow text-xs">
            FASO TICKET - Billetterie sécurisée
          </p>
        </div>
      </div>
    </div>
  );
}