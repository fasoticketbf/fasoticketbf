import React, { useState, useEffect } from 'react';
import { Palette, Check, Loader, RefreshCw, Sparkles, Moon, Sun, Star, Heart, Gift, Crown, Flower2, Snowflake } from 'lucide-react';
import { getAllThemes, activerTheme, desactiverThemeActif, getThemeActif } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function ThemeManager() {
  const [themes, setThemes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(null);
  const [activeThemeId, setActiveThemeId] = useState(null);

  useEffect(() => {
    fetchThemes();
  }, []);

  const fetchThemes = async () => {
    try {
      setLoading(true);
      const data = await getAllThemes();
      setThemes(data);
      
      // Trouver le thème actif
      const active = data.find(t => t.est_actif === true);
      if (active) {
        setActiveThemeId(active.id);
      }
    } catch (error) {
      console.error('Erreur chargement thèmes:', error);
      toast.error('Erreur lors du chargement des thèmes');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateTheme = async (themeId) => {
    setActivating(themeId);
    
    try {
      const result = await activerTheme(themeId);
      
      if (result.success) {
        setActiveThemeId(themeId);
        const theme = themes.find(t => t.id === themeId);
        toast.success(`Thème "${theme?.nom}" activé avec succès !`);
        
        // Recharger les thèmes pour mettre à jour les statuts
        await fetchThemes();
        
        // Recharger la page pour appliquer le thème
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        toast.error(result.error || 'Erreur lors de l\'activation');
      }
    } catch (error) {
      console.error('Erreur activation thème:', error);
      toast.error('Erreur lors de l\'activation du thème');
    } finally {
      setActivating(null);
    }
  };

  const handleDesactivateTheme = async () => {
    setActivating('desactivate');
    
    try {
      const result = await desactiverThemeActif();
      
      if (result.success) {
        setActiveThemeId(null);
        toast.success('Thème désactivé, retour au thème par défaut');
        
        // Recharger les thèmes
        await fetchThemes();
        
        // Recharger la page pour appliquer
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        toast.error(result.error || 'Erreur lors de la désactivation');
      }
    } catch (error) {
      console.error('Erreur désactivation thème:', error);
      toast.error('Erreur lors de la désactivation du thème');
    } finally {
      setActivating(null);
    }
  };

  const getThemeIcon = (slug) => {
    switch(slug) {
      case 'noel': return <Snowflake className="h-5 w-5" />;
      case 'nouvel-an': return <Sparkles className="h-5 w-5" />;
      case 'ramadan': return <Moon className="h-5 w-5" />;
      case 'tabaski': return <Star className="h-5 w-5" />;
      case 'independance-bf': return <Sun className="h-5 w-5" />;
      case 'femmes': return <Flower2 className="h-5 w-5" />;
      case 'saint-valentin': return <Heart className="h-5 w-5" />;
      case 'paques': return <Gift className="h-5 w-5" />;
      case 'travail': return <Star className="h-5 w-5" />;
      case 'independance-fr': return <Crown className="h-5 w-5" />;
      case 'halloween': return <Moon className="h-5 w-5" />;
      case 'black-friday': return <Star className="h-5 w-5" />;
      default: return <Palette className="h-5 w-5" />;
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
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Thèmes saisonniers</h2>
          <p className="text-gray-400 text-sm mt-1">Personnalisez l'apparence du site selon les occasions</p>
        </div>
        {activeThemeId && (
          <button
            onClick={handleDesactivateTheme}
            disabled={activating === 'desactivate'}
            className="bg-festival-red/20 text-festival-red px-4 py-2 rounded-lg font-bold hover:bg-festival-red/30 transition flex items-center gap-2 text-sm"
          >
            {activating === 'desactivate' ? (
              <Loader className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Désactiver le thème
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {themes.map((theme) => {
          const isActive = activeThemeId === theme.id;
          const isActivating = activating === theme.id;
          
          return (
            <div
              key={theme.id}
              className={`bg-festival-black rounded-xl p-4 border transition ${
                isActive
                  ? 'border-festival-yellow bg-festival-yellow/5'
                  : 'border-festival-gray hover:border-festival-yellow/30'
              }`}
              style={{
                borderLeftColor: isActive ? theme.primary_color : undefined,
                borderLeftWidth: isActive ? '4px' : undefined
              }}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div 
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: theme.primary_color + '20' }}
                  >
                    {getThemeIcon(theme.slug)}
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{theme.nom}</h3>
                    <div className="flex items-center gap-1 mt-1">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: theme.primary_color }}
                      />
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: theme.secondary_color }}
                      />
                    </div>
                  </div>
                </div>
                {isActive && (
                  <span className="bg-festival-yellow/20 text-festival-yellow px-2 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                    <Check className="h-3 w-3" /> Actif
                  </span>
                )}
              </div>
              
              <div className="space-y-2 text-sm mb-4">
                <p className="text-gray-400 text-xs">
                  Couleur primaire : <span style={{ color: theme.primary_color }}>{theme.primary_color}</span>
                </p>
                <p className="text-gray-400 text-xs">
                  Couleur secondaire : <span style={{ color: theme.secondary_color }}>{theme.secondary_color}</span>
                </p>
                {theme.animation_class && (
                  <p className="text-gray-500 text-xs">
                    Animation : {theme.animation_class}
                  </p>
                )}
              </div>
              
              <button
                onClick={() => handleActivateTheme(theme.id)}
                disabled={isActive || isActivating}
                className={`w-full py-2 rounded-lg font-bold text-sm transition flex items-center justify-center gap-2 ${
                  isActive
                    ? 'bg-green-500/20 text-green-500 cursor-default'
                    : 'bg-festival-yellow text-festival-black hover:bg-yellow-400'
                }`}
              >
                {isActivating ? (
                  <><Loader className="h-4 w-4 animate-spin" /> Activation...</>
                ) : isActive ? (
                  <><Check className="h-4 w-4" /> Activé</>
                ) : (
                  <><Palette className="h-4 w-4" /> Activer ce thème</>
                )}
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-6 bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
        <div className="flex gap-3">
          <Sparkles className="h-5 w-5 text-festival-yellow flex-shrink-0" />
          <div className="text-sm text-gray-300">
            <p className="font-bold text-festival-yellow mb-1">À propos des thèmes :</p>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>Un seul thème peut être actif à la fois</li>
              <li>L'activation d'un thème désactive automatiquement l'autre</li>
              <li>Les thèmes modifient les couleurs et ajoutent des animations</li>
              <li>Le thème par défaut est appliqué quand aucun thème n'est actif</li>
              <li>Les thèmes sont visibles par tous les visiteurs du site</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}