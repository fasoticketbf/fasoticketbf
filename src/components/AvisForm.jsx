import React, { useState } from 'react';
import { Star, Loader, CheckCircle, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function AvisForm({ onAvisSubmitted }) {
  const [nom, setNom] = useState('');
  const [note, setNote] = useState(0);
  const [hoverNote, setHoverNote] = useState(0);
  const [commentaire, setCommentaire] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!nom.trim()) {
      toast.error('Veuillez entrer votre nom');
      return;
    }

    if (note === 0) {
      toast.error('Veuillez sélectionner une note');
      return;
    }

    if (commentaire && commentaire.length > 500) {
      toast.error('Le commentaire ne peut pas dépasser 500 caractères');
      return;
    }

    if (submitting) {
      toast.info('Envoi en cours, veuillez patienter...');
      return;
    }

    setSubmitting(true);
    setLoading(true);
    setError(null);

    try {
      const { data, error: insertError } = await supabase
        .from('avis')
        .insert({
          nom_utilisateur: nom.trim(),
          note: note,
          commentaire: commentaire.trim() || null,
          est_approuve: false,
          created_at: new Date().toISOString()
        })
        .select();

      if (insertError) throw insertError;

      setSubmitted(true);
      setNom('');
      setNote(0);
      setCommentaire('');
      toast.success('Merci pour votre avis ! Il sera visible après validation.');
      
      if (onAvisSubmitted) {
        onAvisSubmitted();
      }

    } catch (err) {
      console.error('Erreur envoi avis:', err);
      setError(err.message || 'Une erreur est survenue');
      toast.error(err.message || 'Erreur lors de l\'envoi de votre avis');
    } finally {
      setLoading(false);
      setTimeout(() => setSubmitting(false), 1000);
    }
  };

  const renderStars = () => {
    const stars = [];
    const currentHover = hoverNote || note;

    for (let i = 1; i <= 5; i++) {
      stars.push(
        <button
          key={i}
          type="button"
          onClick={() => setNote(i)}
          onMouseEnter={() => setHoverNote(i)}
          onMouseLeave={() => setHoverNote(0)}
          className="focus:outline-none transition-transform hover:scale-110"
          disabled={loading || submitted}
          aria-label={`Noter ${i} étoile${i > 1 ? 's' : ''}`}
        >
          <Star
            className={`h-8 w-8 ${
              i <= currentHover
                ? 'fill-festival-yellow text-festival-yellow'
                : 'text-gray-500 fill-none'
            } transition-colors`}
          />
        </button>
      );
    }
    return stars;
  };

  if (submitted) {
    return (
      <div className="bg-festival-dark rounded-xl p-8 border border-festival-gray text-center">
        <div className="flex justify-center mb-4">
          <CheckCircle className="h-16 w-16 text-green-500" />
        </div>
        <h3 className="text-xl font-bold text-white mb-2">
          Merci pour votre avis !
        </h3>
        <p className="text-gray-400">
          Votre avis a été enregistré et sera visible après validation par notre équipe.
        </p>
        <button
          onClick={() => {
            setSubmitted(false);
            setError(null);
          }}
          className="mt-4 text-festival-yellow hover:text-yellow-400 transition text-sm"
        >
          Donner un autre avis
        </button>
      </div>
    );
  }

  return (
    <div className="bg-festival-dark rounded-xl p-6 border border-festival-gray">
      <h3 className="text-xl font-bold text-white mb-2 text-center">
        Donnez votre avis
      </h3>
      <p className="text-gray-400 text-center mb-6">
        Votre avis nous aide à nous améliorer
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-gray-300 mb-2 text-sm">
            Votre nom <span className="text-festival-red">*</span>
          </label>
          <input
            type="text"
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder="Jean Dupont"
            className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none transition"
            disabled={loading}
            maxLength={100}
            required
          />
        </div>

        <div>
          <label className="block text-gray-300 mb-2 text-sm">
            Votre note <span className="text-festival-red">*</span>
          </label>
          <div className="flex gap-1 justify-center sm:justify-start">
            {renderStars()}
          </div>
          <p className="text-xs text-gray-500 mt-2 text-center sm:text-left">
            {note === 0 && "Cliquez sur les étoiles pour noter"}
            {note === 1 && "⭐ Très déçu"}
            {note === 2 && "⭐⭐ Déçu"}
            {note === 3 && "⭐⭐⭐ Satisfait"}
            {note === 4 && "⭐⭐⭐⭐ Très satisfait"}
            {note === 5 && "⭐⭐⭐⭐⭐ Excellent !"}
          </p>
        </div>

        <div>
          <label className="block text-gray-300 mb-2 text-sm">
            Votre commentaire <span className="text-gray-500 text-xs">(optionnel)</span>
          </label>
          <textarea
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            placeholder="Partagez votre expérience..."
            rows="3"
            className="w-full bg-festival-black text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none resize-none"
            disabled={loading}
            maxLength={500}
          />
          <div className="flex justify-end mt-1">
            <span className="text-xs text-gray-500">
              {commentaire.length}/500 caractères
            </span>
          </div>
        </div>

        {error && (
          <div className="bg-festival-red/10 border border-festival-red/30 rounded-lg p-3 flex items-start gap-2">
            <AlertCircle className="h-5 w-5 text-festival-red flex-shrink-0 mt-0.5" />
            <p className="text-sm text-gray-300">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading || note === 0 || !nom.trim()}
          className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader className="h-5 w-5 animate-spin" />
              Envoi en cours...
            </>
          ) : (
            'Envoyer mon avis'
          )}
        </button>

        <p className="text-xs text-gray-500 text-center">
          Les avis sont modérés avant publication
        </p>
      </form>
    </div>
  );
}