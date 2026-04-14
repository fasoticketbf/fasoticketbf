import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export function useTheme() {
  const [theme, setTheme] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchActiveTheme = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('themes_saisonniers')
        .select('*')
        .eq('est_actif', true)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setTheme(data);
        
        // Appliquer la classe au body
        document.body.classList.add(`theme-${data.slug}`);
        
        // Appliquer les variables CSS personnalisées
        document.documentElement.style.setProperty('--theme-primary', data.primary_color);
        document.documentElement.style.setProperty('--theme-secondary', data.secondary_color);
        
        // Charger le CSS du thème si nécessaire
        const themeLink = document.getElementById('theme-stylesheet');
        if (themeLink) {
          themeLink.href = `/themes/${data.slug}.css`;
        } else {
          const link = document.createElement('link');
          link.id = 'theme-stylesheet';
          link.rel = 'stylesheet';
          link.href = `/themes/${data.slug}.css`;
          document.head.appendChild(link);
        }
      } else {
        // Aucun thème actif, nettoyer
        if (theme) {
          document.body.classList.forEach(className => {
            if (className.startsWith('theme-')) {
              document.body.classList.remove(className);
            }
          });
          document.documentElement.style.removeProperty('--theme-primary');
          document.documentElement.style.removeProperty('--theme-secondary');
          
          const themeLink = document.getElementById('theme-stylesheet');
          if (themeLink) {
            themeLink.remove();
          }
        }
        setTheme(null);
      }
    } catch (error) {
      console.error('Erreur chargement thème actif:', error);
    } finally {
      setLoading(false);
    }
  }, [theme]);

  useEffect(() => {
    fetchActiveTheme();

    // Écouter les changements en temps réel (si admin active/désactive un thème)
    const subscription = supabase
      .channel('themes-changes')
      .on('postgres_changes', 
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'themes_saisonniers' 
        }, 
        () => {
          console.log('🎨 Thème modifié, mise à jour...');
          fetchActiveTheme();
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchActiveTheme]);

  return { theme, loading, refresh: fetchActiveTheme };
}