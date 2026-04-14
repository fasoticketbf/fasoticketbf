import React, { useState, useEffect, useRef } from 'react';
import { 
  Loader, AlertCircle, Save, Settings, Power, PowerOff,
  Globe, DollarSign, MapPin, CreditCard, Eye
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function TransportConfigTab() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configExists, setConfigExists] = useState(false);
  
  const [config, setConfig] = useState({
    est_actif: false,
    titre_page: 'Transport interurbain',
    slogan: 'Voyagez en toute simplicité avec FASO TICKET',
    devise_defaut: 'FCFA',
    pays_defaut: 'Burkina Faso',
    modes_paiement: ['orange_money']
  });
  
  const [pays, setPays] = useState([]);
  const [devises, setDevises] = useState([
    'FCFA', 'GNF', 'XOF', 'EUR', 'USD', 'CAD', 'GBP'
  ]);
  
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    fetchConfig();
    fetchPays();
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('config_transport')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      
      if (error) {
        console.error('Erreur chargement config:', error);
      }
      
      if (mountedRef.current) {
        if (data) {
          setConfigExists(true);
          setConfig({
            est_actif: data.est_actif || false,
            titre_page: data.titre_page || 'Transport interurbain',
            slogan: data.slogan || 'Voyagez en toute simplicité avec FASO TICKET',
            devise_defaut: data.devise_defaut || 'FCFA',
            pays_defaut: data.pays_defaut || 'Burkina Faso',
            modes_paiement: data.modes_paiement || ['orange_money']
          });
        } else {
          setConfigExists(false);
        }
      }
    } catch (error) {
      console.error('Erreur chargement config:', error);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const fetchPays = async () => {
    const paysList = [
      'Burkina Faso', 'Côte d\'Ivoire', 'Mali', 'Sénégal', 'Guinée',
      'Niger', 'Togo', 'Bénin', 'Ghana', 'Nigeria', 'Cameroun',
      'Gabon', 'Congo', 'RDC', 'Tchad', 'Mauritanie'
    ];
    setPays(paysList);
  };

  const handleToggleModePaiement = (mode) => {
    const modes = [...config.modes_paiement];
    if (modes.includes(mode)) {
      // Ne pas permettre de désactiver Orange Money pour l'instant
      if (mode === 'orange_money') {
        toast.info('Orange Money est obligatoire pour le moment');
        return;
      }
      setConfig({...config, modes_paiement: modes.filter(m => m !== mode)});
    } else {
      setConfig({...config, modes_paiement: [...modes, mode]});
    }
  };

  const handleSave = async () => {
    setSaving(true);
    
    try {
      const configData = {
        est_actif: config.est_actif,
        titre_page: config.titre_page,
        slogan: config.slogan,
        devise_defaut: config.devise_defaut,
        pays_defaut: config.pays_defaut,
        modes_paiement: config.modes_paiement,
        updated_at: new Date().toISOString()
      };
      
      let error;
      
      if (configExists) {
        // Mise à jour si la configuration existe déjà
        const result = await supabase
          .from('config_transport')
          .update(configData)
          .eq('id', 1);
        error = result.error;
      } else {
        // Insertion si la configuration n'existe pas
        const result = await supabase
          .from('config_transport')
          .insert({ id: 1, ...configData, created_at: new Date().toISOString() });
        error = result.error;
      }
      
      if (error) {
        console.error('Erreur Supabase:', error);
        
        // Message d'erreur plus explicite
        if (error.message?.includes('permission denied')) {
          toast.error('Erreur de permission. Veuillez exécuter ce SQL dans Supabase SQL Editor :');
          console.log('SQL à exécuter :');
          console.log(`
-- Activer RLS sur la table
ALTER TABLE config_transport ENABLE ROW LEVEL SECURITY;

-- Politique pour la lecture (tout le monde peut lire)
CREATE POLICY "Tout le monde peut voir la config"
ON config_transport FOR SELECT
USING (true);

-- Politique pour l'insertion/mise à jour (admin uniquement)
CREATE POLICY "Seul l'admin peut modifier la config"
ON config_transport FOR ALL
USING (auth.uid() IN (SELECT id FROM profiles WHERE role = 'admin'))
WITH CHECK (auth.uid() IN (SELECT id FROM profiles WHERE role = 'admin'));
          `);
        }
        
        throw error;
      }
      
      toast.success('Configuration enregistrée avec succès');
      setConfigExists(true);
      
      // Rafraîchir les données après sauvegarde
      await fetchConfig();
      
    } catch (error) {
      console.error('Erreur sauvegarde config:', error);
      toast.error('Erreur lors de l\'enregistrement: ' + (error.message || ''));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Message d'information */}
      <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">🚧 Module en cours de développement</p>
            <p className="text-xs">
              Activez ou désactivez le module Transport. Les paramètres sont globaux.
            </p>
          </div>
        </div>
      </div>

      {/* Activation du module */}
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
              config.est_actif ? 'bg-green-500/20' : 'bg-gray-500/20'
            }`}>
              {config.est_actif ? (
                <Power className="h-6 w-6 text-green-500" />
              ) : (
                <PowerOff className="h-6 w-6 text-gray-400" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Module Transport</h3>
              <p className="text-gray-400 text-sm">
                {config.est_actif 
                  ? 'Le module est actif et visible par tous les utilisateurs' 
                  : 'Le module est désactivé et invisible'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setConfig({...config, est_actif: !config.est_actif})}
            className={`px-6 py-3 rounded-lg font-bold transition ${
              config.est_actif
                ? 'bg-festival-red/20 text-festival-red hover:bg-festival-red/30'
                : 'bg-green-500/20 text-green-500 hover:bg-green-500/30'
            }`}
          >
            {config.est_actif ? 'Désactiver' : 'Activer'}
          </button>
        </div>
      </div>

      {/* Paramètres généraux */}
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Settings className="h-5 w-5 text-festival-yellow" />
          Paramètres généraux
        </h3>
        
        <div className="space-y-4">
          <div>
            <label className="block text-gray-300 mb-2">Titre de la page</label>
            <input
              type="text"
              value={config.titre_page}
              onChange={(e) => setConfig({...config, titre_page: e.target.value})}
              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            />
          </div>
          
          <div>
            <label className="block text-gray-300 mb-2">Slogan</label>
            <input
              type="text"
              value={config.slogan}
              onChange={(e) => setConfig({...config, slogan: e.target.value})}
              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Paramètres régionaux */}
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Globe className="h-5 w-5 text-festival-yellow" />
          Paramètres régionaux
        </h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-gray-300 mb-2 flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Pays par défaut
            </label>
            <select
              value={config.pays_defaut}
              onChange={(e) => setConfig({...config, pays_defaut: e.target.value})}
              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            >
              {pays.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          
          <div>
            <label className="block text-gray-300 mb-2 flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              Devise par défaut
            </label>
            <select
              value={config.devise_defaut}
              onChange={(e) => setConfig({...config, devise_defaut: e.target.value})}
              className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            >
              {devises.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Modes de paiement */}
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-festival-yellow" />
          Modes de paiement disponibles
        </h3>
        
        <p className="text-xs text-gray-400 mb-4">
          Ces modes de paiement seront disponibles pour toutes les sociétés.
          Chaque société pourra ensuite choisir parmi ces modes activés.
        </p>
        
        <div className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.modes_paiement.includes('orange_money')}
              onChange={() => handleToggleModePaiement('orange_money')}
              disabled={true}
              className="w-4 h-4"
            />
            <span className="text-gray-300">Orange Money (obligatoire)</span>
          </label>
          
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={config.modes_paiement.includes('moov_money')}
              onChange={() => handleToggleModePaiement('moov_money')}
              className="w-4 h-4"
            />
            <span className="text-gray-300">Moov Money</span>
          </label>
          
          <label className="flex items-center gap-3 cursor-not-allowed opacity-50">
            <input
              type="checkbox"
              disabled
              className="w-4 h-4"
            />
            <span className="text-gray-500">Carte bancaire (bientôt disponible)</span>
          </label>
          
          <label className="flex items-center gap-3 cursor-not-allowed opacity-50">
            <input
              type="checkbox"
              disabled
              className="w-4 h-4"
            />
            <span className="text-gray-500">Wave (bientôt disponible)</span>
          </label>
        </div>
      </div>

      {/* Aperçu */}
      <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Eye className="h-5 w-5 text-festival-yellow" />
          Aperçu
        </h3>
        
        <div className="bg-festival-black rounded-lg p-4">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-festival-yellow">{config.titre_page}</h2>
            <p className="text-gray-400 text-sm italic mt-1">{config.slogan}</p>
            
            <div className="mt-4 p-3 bg-festival-yellow/10 rounded-lg">
              <p className="text-xs text-gray-300">
                <span className="font-bold text-festival-yellow">Configuration :</span><br />
                • Module : {config.est_actif ? '✅ Actif' : '❌ Inactif'}<br />
                • Pays : {config.pays_defaut} | Devise : {config.devise_defaut}<br />
                • Paiement : {config.modes_paiement.map(m => 
                  m === 'orange_money' ? 'Orange Money' : 
                  m === 'moov_money' ? 'Moov Money' : m
                ).join(', ')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bouton de sauvegarde */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-festival-yellow text-festival-black font-bold py-4 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2 text-lg"
      >
        {saving ? (
          <><Loader className="h-5 w-5 animate-spin" /> Enregistrement...</>
        ) : (
          <><Save className="h-5 w-5" /> Enregistrer la configuration</>
        )}
      </button>
    </div>
  );
}