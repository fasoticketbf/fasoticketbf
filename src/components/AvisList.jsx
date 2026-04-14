import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Star, Loader, MessageCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

export default function AvisList({ refreshTrigger }) {
  const [avis, setAvis] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);
  
  const mountedRef = useRef(true);
  const AVIS_PER_PAGE = 6;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchAvis = useCallback(async (reset = false) => {
    if (!mountedRef.current) return;

    const currentPage = reset ? 0 : page;
    const offset = currentPage * AVIS_PER_PAGE;

    try {
      setLoading(true);
      setError(null);

      const { data, error: queryError } = await supabase
        .from('avis')
        .select('id, nom_utilisateur, note, commentaire, created_at')
        .eq('est_approuve', true)
        .order('created_at', { ascending: false })
        .range(offset, offset + AVIS_PER_PAGE - 1);

      if (queryError) throw queryError;

      if (mountedRef.current) {
        if (reset) {
          setAvis(data || []);
        } else {
          setAvis(prev => [...prev, ...(data || [])]);
        }
        setHasMore((data || []).length === AVIS_PER_PAGE);
      }

    } catch (err) {
      console.error('Erreur chargement avis:', err);
      if (mountedRef.current) {
        setError(err.message || 'Erreur lors du chargement des avis');
      }
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, [page]);

  useEffect(() => {
    fetchAvis(true);
    setPage(0);
  }, [refreshTrigger]);

  useEffect(() => {
    if (page > 0) {
      fetchAvis();
    }
  }, [page]);

  const loadMore = () => {
    if (!loading && hasMore) {
      setPage(prev => prev + 1);
    }
  };

  const formatDate = (date) => {
    if (!date) return '';
    try {
      return format(new Date(date), 'dd MMMM yyyy', { locale: fr });
    } catch {
      return '';
    }
  };

  const renderStars = (note) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Star
          key={i}
          className={`h-4 w-4 ${
            i <= note
              ? 'fill-festival-yellow text-festival-yellow'
              : 'text-gray-500 fill-none'
          }`}
        />
      );
    }
    return stars;
  };

  if (loading && avis.length === 0) {
    return (
      <div className="text-center py-8">
        <Loader className="h-8 w-8 text-festival-yellow animate-spin mx-auto mb-4" />
        <p className="text-gray-400">Chargement des avis...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 bg-festival-red/10 rounded-xl border border-festival-red/30">
        <AlertCircle className="h-8 w-8 text-festival-red mx-auto mb-3" />
        <p className="text-gray-400 text-sm">Impossible de charger les avis pour le moment</p>
        <button 
          onClick={() => {
            setPage(0);
            fetchAvis(true);
          }}
          className="mt-3 text-festival-yellow text-sm hover:underline"
        >
          Réessayer
        </button>
      </div>
    );
  }

  if (avis.length === 0 && !loading) {
    return (
      <div className="text-center py-8 bg-festival-dark rounded-xl border border-festival-gray">
        <MessageCircle className="h-12 w-12 text-gray-500 mx-auto mb-3" />
        <p className="text-gray-400">Soyez le premier à donner votre avis !</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {avis.map((item) => (
        <div
          key={item.id}
          className="bg-festival-dark rounded-xl p-4 border border-festival-gray hover:border-festival-yellow/50 transition group"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex gap-1">
              {renderStars(item.note)}
            </div>
            <span className="text-xs text-gray-500">
              {formatDate(item.created_at)}
            </span>
          </div>

          {item.commentaire && (
            <p className="text-gray-300 text-sm mb-3 line-clamp-3">
              "{item.commentaire}"
            </p>
          )}

          <div className="flex items-center gap-2 pt-2 border-t border-festival-gray">
            <div className="w-6 h-6 rounded-full bg-festival-yellow/20 flex items-center justify-center">
              <span className="text-festival-yellow font-bold text-xs">
                {item.nom_utilisateur?.charAt(0).toUpperCase() || '?'}
              </span>
            </div>
            <span className="text-white text-sm">{item.nom_utilisateur}</span>
          </div>
        </div>
      ))}

      {hasMore && avis.length >= AVIS_PER_PAGE && (
        <div className="text-center pt-2">
          <button
            onClick={loadMore}
            disabled={loading}
            className="text-festival-yellow text-sm hover:underline disabled:opacity-50"
          >
            {loading ? 'Chargement...' : 'Voir plus d\'avis'}
          </button>
        </div>
      )}
    </div>
  );
}