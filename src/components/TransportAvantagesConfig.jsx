import React, { useState, useEffect } from 'react';
import { 
  Loader, Save, Users, Store, Route, Clock, Ticket, 
  Headphones, BarChart, MessageCircle, FileSpreadsheet, 
  FileText, TrendingUp, MapPin, Bus, Smartphone, 
  Percent, Award, Zap, GraduationCap, Code, Bell, 
  History, Wifi, WifiOff, QrCode, RotateCcw, Check, X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

const AVANTAGES_ICONES = {
  staff: Users,
  guichets: Store,
  trajets_illimites: Route,
  horaires_illimites: Clock,
  ventes_illimitees: Ticket,
  support_24_7: Headphones,
  tableau_bord_temps_reel: BarChart,
  gestion_avis: MessageCircle,
  export_csv: FileSpreadsheet,
  export_excel: FileSpreadsheet,
  export_pdf: FileText,
  statistiques_avancees: TrendingUp,
  gps_bus: MapPin,
  communication_interne: MessageCircle,
  marketing_sms: Smartphone,
  marketing_email: MessageCircle,
  personnalisation_ticket: Ticket,
  multi_villes: MapPin,
  paiement_orange: Smartphone,
  paiement_moov: Smartphone,
  commission_reduite: Percent,
  badge_premium: Award,
  priorite_support: Zap,
  formation_gratuite: GraduationCap,
  api_acces: Code,
  rapports_personnalises: FileText,
  alerte_stock: Bell,
  historique_illimite: History,
  multi_utilisateurs: Users,
  mode_hors_ligne: WifiOff,
  scan_qr_rapide: QrCode,
  annulation_gratuite: RotateCcw,
  remboursement_automatique: RotateCcw
};

export default function TransportAvantagesConfig() {
  const [avantages, setAvantages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('basique');

  useEffect(() => {
    fetchAvantages();
  }, []);

  const fetchAvantages = async () => {
    try {
      setLoading(true);
      
      // Vérifier si la table existe et a des données
      const { data, error } = await supabase
        .from('transport_avantages_plans')
        .select('*')
        .order('ordre', { ascending: true });
      
      if (error) {
        // Si la table n'existe pas encore, on initialise avec les avantages par défaut
        if (error.code === 'PGRST116' || error.message?.includes('does not exist')) {
          await initializeAvantages();
          return;
        }
        throw error;
      }
      
      if (data && data.length > 0) {
        setAvantages(data);
      } else {
        await initializeAvantages();
      }
    } catch (error) {
      console.error('Erreur chargement avantages:', error);
      toast.error('Erreur lors du chargement des avantages');
    } finally {
      setLoading(false);
    }
  };

  const initializeAvantages = async () => {
    const defaultAvantages = [
      // Basique et Premium (communs)
      { plan_type: 'basique', avantage_key: 'trajets_illimites', avantage_nom: 'Trajets illimités', est_actif: true, ordre: 1 },
      { plan_type: 'premium', avantage_key: 'trajets_illimites', avantage_nom: 'Trajets illimités', est_actif: true, ordre: 1 },
      { plan_type: 'basique', avantage_key: 'horaires_illimites', avantage_nom: 'Horaires illimités', est_actif: true, ordre: 2 },
      { plan_type: 'premium', avantage_key: 'horaires_illimites', avantage_nom: 'Horaires illimités', est_actif: true, ordre: 2 },
      { plan_type: 'basique', avantage_key: 'ventes_illimitees', avantage_nom: 'Ventes illimitées', est_actif: true, ordre: 3 },
      { plan_type: 'premium', avantage_key: 'ventes_illimitees', avantage_nom: 'Ventes illimitées', est_actif: true, ordre: 3 },
      { plan_type: 'basique', avantage_key: 'support_24_7', avantage_nom: 'Support client 24/7', est_actif: true, ordre: 4 },
      { plan_type: 'premium', avantage_key: 'support_24_7', avantage_nom: 'Support client 24/7', est_actif: true, ordre: 4 },
      { plan_type: 'basique', avantage_key: 'tableau_bord_temps_reel', avantage_nom: 'Tableau de bord temps réel', est_actif: true, ordre: 5 },
      { plan_type: 'premium', avantage_key: 'tableau_bord_temps_reel', avantage_nom: 'Tableau de bord temps réel', est_actif: true, ordre: 5 },
      { plan_type: 'basique', avantage_key: 'gestion_avis', avantage_nom: 'Gestion des avis clients', est_actif: true, ordre: 6 },
      { plan_type: 'premium', avantage_key: 'gestion_avis', avantage_nom: 'Gestion des avis clients', est_actif: true, ordre: 6 },
      { plan_type: 'basique', avantage_key: 'personnalisation_ticket', avantage_nom: 'Personnalisation du ticket', est_actif: true, ordre: 7 },
      { plan_type: 'premium', avantage_key: 'personnalisation_ticket', avantage_nom: 'Personnalisation du ticket', est_actif: true, ordre: 7 },
      { plan_type: 'basique', avantage_key: 'multi_villes', avantage_nom: 'Multi-villes', est_actif: true, ordre: 8 },
      { plan_type: 'premium', avantage_key: 'multi_villes', avantage_nom: 'Multi-villes', est_actif: true, ordre: 8 },
      { plan_type: 'basique', avantage_key: 'paiement_orange', avantage_nom: 'Paiement Orange Money', est_actif: true, ordre: 9 },
      { plan_type: 'premium', avantage_key: 'paiement_orange', avantage_nom: 'Paiement Orange Money', est_actif: true, ordre: 9 },
      { plan_type: 'basique', avantage_key: 'paiement_moov', avantage_nom: 'Paiement Moov Money', est_actif: true, ordre: 10 },
      { plan_type: 'premium', avantage_key: 'paiement_moov', avantage_nom: 'Paiement Moov Money', est_actif: true, ordre: 10 },
      { plan_type: 'basique', avantage_key: 'alerte_stock', avantage_nom: 'Alertes de stock', est_actif: true, ordre: 11 },
      { plan_type: 'premium', avantage_key: 'alerte_stock', avantage_nom: 'Alertes de stock', est_actif: true, ordre: 11 },
      { plan_type: 'basique', avantage_key: 'historique_illimite', avantage_nom: 'Historique illimité', est_actif: true, ordre: 12 },
      { plan_type: 'premium', avantage_key: 'historique_illimite', avantage_nom: 'Historique illimité', est_actif: true, ordre: 12 },
      { plan_type: 'basique', avantage_key: 'multi_utilisateurs', avantage_nom: 'Multi-utilisateurs', est_actif: true, ordre: 13 },
      { plan_type: 'premium', avantage_key: 'multi_utilisateurs', avantage_nom: 'Multi-utilisateurs', est_actif: true, ordre: 13 },
      { plan_type: 'basique', avantage_key: 'scan_qr_rapide', avantage_nom: 'Scan QR rapide', est_actif: true, ordre: 14 },
      { plan_type: 'premium', avantage_key: 'scan_qr_rapide', avantage_nom: 'Scan QR rapide', est_actif: true, ordre: 14 },
      
      // Spécifiques Basique
      { plan_type: 'basique', avantage_key: 'staff', avantage_nom: '35 Agents de bord', avantage_description: 'Maximum 35 agents', est_actif: true, ordre: 20 },
      { plan_type: 'basique', avantage_key: 'guichets', avantage_nom: '15 Guichets', avantage_description: 'Maximum 15 points de vente', est_actif: true, ordre: 21 },
      { plan_type: 'basique', avantage_key: 'export_csv', avantage_nom: 'Export CSV', est_actif: true, ordre: 22 },
      
      // Spécifiques Premium
      { plan_type: 'premium', avantage_key: 'staff', avantage_nom: '50 Agents de bord', avantage_description: 'Maximum 50 agents', est_actif: true, ordre: 20 },
      { plan_type: 'premium', avantage_key: 'guichets', avantage_nom: '30 Guichets', avantage_description: 'Maximum 30 points de vente', est_actif: true, ordre: 21 },
      { plan_type: 'premium', avantage_key: 'export_excel', avantage_nom: 'Export Excel', est_actif: true, ordre: 22 },
      { plan_type: 'premium', avantage_key: 'export_pdf', avantage_nom: 'Export PDF', est_actif: true, ordre: 23 },
      { plan_type: 'premium', avantage_key: 'statistiques_avancees', avantage_nom: 'Statistiques avancées', est_actif: true, ordre: 24 },
      { plan_type: 'premium', avantage_key: 'gps_bus', avantage_nom: 'GPS des bus', est_actif: true, ordre: 25 },
      { plan_type: 'premium', avantage_key: 'communication_interne', avantage_nom: 'Communication interne', est_actif: true, ordre: 26 },
      { plan_type: 'premium', avantage_key: 'marketing_sms', avantage_nom: 'Marketing SMS', est_actif: true, ordre: 27 },
      { plan_type: 'premium', avantage_key: 'marketing_email', avantage_nom: 'Marketing Email', est_actif: true, ordre: 28 },
      { plan_type: 'premium', avantage_key: 'commission_reduite', avantage_nom: 'Commission réduite (3%)', avantage_description: 'Au lieu de 5%', est_actif: true, ordre: 29 },
      { plan_type: 'premium', avantage_key: 'badge_premium', avantage_nom: 'Badge Premium', avantage_description: 'Votre société mise en avant', est_actif: true, ordre: 30 },
      { plan_type: 'premium', avantage_key: 'priorite_support', avantage_nom: 'Support prioritaire', avantage_description: 'Réponse sous 2h', est_actif: true, ordre: 31 },
      { plan_type: 'premium', avantage_key: 'formation_gratuite', avantage_nom: 'Formation gratuite', est_actif: true, ordre: 32 },
      { plan_type: 'premium', avantage_key: 'api_acces', avantage_nom: 'Accès API', est_actif: true, ordre: 33 },
      { plan_type: 'premium', avantage_key: 'rapports_personnalises', avantage_nom: 'Rapports personnalisés', est_actif: true, ordre: 34 },
      { plan_type: 'premium', avantage_key: 'mode_hors_ligne', avantage_nom: 'Mode hors ligne', est_actif: true, ordre: 35 },
      { plan_type: 'premium', avantage_key: 'annulation_gratuite', avantage_nom: 'Annulation gratuite', est_actif: true, ordre: 36 },
      { plan_type: 'premium', avantage_key: 'remboursement_automatique', avantage_nom: 'Remboursement automatique', est_actif: true, ordre: 37 },
    ];
    
    try {
      const { error } = await supabase
        .from('transport_avantages_plans')
        .insert(defaultAvantages);
      
      if (error) throw error;
      
      await fetchAvantages();
      toast.success('Avantages initialisés avec succès');
    } catch (error) {
      console.error('Erreur initialisation avantages:', error);
      toast.error('Erreur lors de l\'initialisation');
    }
  };

  const handleToggleAvantage = async (avantageId, estActif) => {
    try {
      const { error } = await supabase
        .from('transport_avantages_plans')
        .update({ est_actif: !estActif, updated_at: new Date().toISOString() })
        .eq('id', avantageId);
      
      if (error) throw error;
      
      setAvantages(prev => prev.map(a => 
        a.id === avantageId ? { ...a, est_actif: !estActif } : a
      ));
      
      toast.success(`Avantage ${!estActif ? 'activé' : 'désactivé'}`);
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de la modification');
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      // Rafraîchir juste pour confirmer
      await fetchAvantages();
      toast.success('Configuration enregistrée');
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const avantagesBasique = avantages.filter(a => a.plan_type === 'basique').sort((a, b) => a.ordre - b.ordre);
  const avantagesPremium = avantages.filter(a => a.plan_type === 'premium').sort((a, b) => a.ordre - b.ordre);

  const avantagesAffiches = activeTab === 'basique' ? avantagesBasique : avantagesPremium;

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4">
          Configuration des avantages par plan
        </h3>
        <p className="text-gray-400 text-sm mb-6">
          Activez ou désactivez les avantages pour chaque plan. 
          Les modifications sont appliquées immédiatement sur la page de paiement.
        </p>

        {/* Onglets Basique / Premium */}
        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab('basique')}
            className={`px-6 py-3 rounded-lg font-bold transition flex items-center gap-2 ${
              activeTab === 'basique'
                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                : 'bg-festival-black text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            <Ticket className="h-5 w-5" />
            Plan Basique (100 000 FCFA)
          </button>
          <button
            onClick={() => setActiveTab('premium')}
            className={`px-6 py-3 rounded-lg font-bold transition flex items-center gap-2 ${
              activeTab === 'premium'
                ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                : 'bg-festival-black text-gray-400 hover:text-white border border-festival-gray'
            }`}
          >
            <Award className="h-5 w-5" />
            Plan Premium (175 000 FCFA)
          </button>
        </div>

        {/* Liste des avantages */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[500px] overflow-y-auto p-2">
          {avantagesAffiches.map((avantage) => {
            const IconComponent = AVANTAGES_ICONES[avantage.avantage_key] || Check;
            
            return (
              <div
                key={avantage.id}
                className={`bg-festival-black rounded-lg p-4 border transition ${
                  avantage.est_actif 
                    ? 'border-green-500/30 bg-green-500/5' 
                    : 'border-festival-gray opacity-60'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className={`p-2 rounded-lg ${
                      avantage.est_actif 
                        ? 'bg-green-500/20 text-green-500' 
                        : 'bg-gray-500/20 text-gray-400'
                    }`}>
                      <IconComponent className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-sm">
                        {avantage.avantage_nom}
                      </h4>
                      {avantage.avantage_description && (
                        <p className="text-xs text-gray-400 mt-1">
                          {avantage.avantage_description}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleToggleAvantage(avantage.id, avantage.est_actif)}
                    className={`p-2 rounded-lg transition ${
                      avantage.est_actif
                        ? 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
                        : 'bg-gray-500/20 text-gray-400 hover:bg-gray-500/30'
                    }`}
                    title={avantage.est_actif ? 'Désactiver' : 'Activer'}
                  >
                    {avantage.est_actif ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Statistiques des avantages */}
        <div className="mt-6 p-4 bg-festival-black rounded-lg border border-festival-gray">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-400 text-sm">
                Avantages actifs pour le plan <span className="text-festival-yellow capitalize">{activeTab}</span>
              </p>
              <p className="text-2xl font-bold text-white">
                {avantagesAffiches.filter(a => a.est_actif).length} / {avantagesAffiches.length}
              </p>
            </div>
            <button
              onClick={handleSaveAll}
              disabled={saving}
              className="bg-festival-yellow text-festival-black px-6 py-2 rounded-lg font-bold hover:bg-yellow-400 transition disabled:opacity-50 flex items-center gap-2"
            >
              {saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}