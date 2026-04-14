import React, { useState, useEffect } from 'react';
import { Save, Loader, Upload, X, Image as ImageIcon, Phone, Mail, FileText, AlertCircle, Trash2 } from 'lucide-react';
import { getConfigPaiement, updateConfigPaiement } from '../lib/supabase';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';

export default function ConfigPaiement() {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [hasLogo, setHasLogo] = useState(false);
  const [formData, setFormData] = useState({
    numero_orange: '',
    titre: '',
    slogan: ''
  });

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      const data = await getConfigPaiement();
      setConfig(data);
      setFormData({
        numero_orange: data.numero_orange || '66987175',
        titre: data.titre || 'BIENVENUE SUR FASOTICKET',
        slogan: data.slogan || 'La meilleure plateforme de billetterie en ligne'
      });
      
      // Vérifier si un logo existe
      if (data.logo_url && data.logo_url !== '/logo.png' && data.logo_url !== '') {
        setLogoPreview(data.logo_url);
        setHasLogo(true);
      } else {
        setLogoPreview(null);
        setHasLogo(false);
      }
    } catch (error) {
      console.error('Erreur chargement config:', error);
      toast.error('Erreur lors du chargement de la configuration');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    if (file.size > 2 * 1024 * 1024) {
      toast.error('L\'image ne doit pas dépasser 2 Mo');
      return;
    }
    
    if (!file.type.startsWith('image/')) {
      toast.error('Veuillez uploader une image');
      return;
    }
    
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setHasLogo(true);
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setHasLogo(false);
  };

  const uploadLogo = async (file) => {
    try {
      // Supprimer l'ancien logo s'il existe
      if (config?.logo_url && config.logo_url.includes('supabase.co')) {
        const oldPath = config.logo_url.split('/').slice(-2).join('/');
        await supabase.storage.from('evenements').remove([oldPath]);
      }
      
      const fileExt = file.name.split('.').pop();
      const fileName = `logo-${Date.now()}.${fileExt}`;
      const filePath = `config/${fileName}`;
      
      const { error: uploadError } = await supabase.storage
        .from('evenements')
        .upload(filePath, file);
      
      if (uploadError) throw uploadError;
      
      const { data: { publicUrl } } = supabase.storage
        .from('evenements')
        .getPublicUrl(filePath);
      
      return publicUrl;
    } catch (error) {
      console.error('Erreur upload logo:', error);
      throw error;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.numero_orange) {
      toast.error('Veuillez entrer un numéro Orange Money');
      return;
    }
    
    if (!formData.titre) {
      toast.error('Veuillez entrer un titre');
      return;
    }
    
    if (!formData.slogan) {
      toast.error('Veuillez entrer un slogan');
      return;
    }
    
    setSaving(true);
    
    try {
      let logoUrl = hasLogo ? (logoPreview || config?.logo_url) : null;
      
      if (logoFile) {
        setUploading(true);
        logoUrl = await uploadLogo(logoFile);
        setUploading(false);
      }
      
      // Si pas de logo, on met null ou une chaîne vide
      if (!hasLogo && !logoFile) {
        logoUrl = null;
      }
      
      const result = await updateConfigPaiement({
        numero_orange: formData.numero_orange,
        logo_url: logoUrl,
        titre: formData.titre,
        slogan: formData.slogan
      });
      
      if (result.success) {
        toast.success('Configuration mise à jour avec succès');
        await fetchConfig();
        setLogoFile(null);
      } else {
        toast.error(result.error || 'Erreur lors de la mise à jour');
      }
    } catch (error) {
      console.error('Erreur:', error);
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setSaving(false);
      setUploading(false);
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
      <div className="mb-6">
        <h2 className="text-xl font-bold text-white">Configuration de la page paiement</h2>
        <p className="text-gray-400 text-sm mt-1">Personnalisez les informations affichées sur la page d'abonnement</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Logo */}
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <label className="block text-gray-300 mb-2">Logo FASO TICKET</label>
          <div className="border-2 border-dashed border-festival-gray rounded-lg p-4 text-center hover:border-festival-yellow transition relative">
            {logoPreview ? (
              <div className="relative inline-block">
                <img 
                  src={logoPreview} 
                  alt="Logo aperçu" 
                  className="h-20 w-auto mx-auto rounded-lg object-contain"
                />
                <div className="flex gap-2 justify-center mt-3">
                  <label className="cursor-pointer bg-festival-yellow text-festival-black px-3 py-1 rounded-lg text-sm hover:bg-yellow-400 transition flex items-center gap-1">
                    <Upload className="h-3 w-3" />
                    Changer
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLogoUpload}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="bg-festival-red/20 text-festival-red px-3 py-1 rounded-lg text-sm hover:bg-festival-red/30 transition flex items-center gap-1"
                  >
                    <Trash2 className="h-3 w-3" />
                    Supprimer
                  </button>
                </div>
              </div>
            ) : (
              <>
                <ImageIcon className="h-10 w-10 text-gray-500 mx-auto mb-2" />
                <p className="text-gray-400 text-sm">Cliquez pour ajouter un logo</p>
                <p className="text-xs text-gray-500 mt-1">PNG, JPG (max 2 Mo) - Format carré recommandé</p>
                <label className="mt-3 inline-block cursor-pointer bg-festival-yellow text-festival-black px-4 py-2 rounded-lg text-sm hover:bg-yellow-400 transition">
                  Choisir une image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </>
            )}
          </div>
          {uploading && (
            <p className="text-xs text-festival-yellow mt-2 flex items-center gap-1">
              <Loader className="h-3 w-3 animate-spin" /> Upload en cours...
            </p>
          )}
          <p className="text-xs text-gray-500 mt-2">
            Laissez vide pour n'afficher aucun logo
          </p>
        </div>

        {/* Numéro Orange Money */}
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <label className="block text-gray-300 mb-2 flex items-center gap-2">
            <Phone className="h-4 w-4 text-festival-yellow" />
            Numéro Orange Money *
          </label>
          <input
            type="tel"
            name="numero_orange"
            value={formData.numero_orange}
            onChange={handleInputChange}
            className="w-full bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            placeholder="66987175"
            required
          />
          <p className="text-xs text-gray-500 mt-1">Les organisateurs enverront leur paiement sur ce numéro</p>
        </div>

        {/* Titre */}
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <label className="block text-gray-300 mb-2 flex items-center gap-2">
            <FileText className="h-4 w-4 text-festival-yellow" />
            Titre de la page *
          </label>
          <input
            type="text"
            name="titre"
            value={formData.titre}
            onChange={handleInputChange}
            className="w-full bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            placeholder="BIENVENUE SUR FASOTICKET"
            required
          />
        </div>

        {/* Slogan */}
        <div className="bg-festival-black rounded-xl p-4 border border-festival-gray">
          <label className="block text-gray-300 mb-2 flex items-center gap-2">
            <Mail className="h-4 w-4 text-festival-yellow" />
            Slogan *
          </label>
          <input
            type="text"
            name="slogan"
            value={formData.slogan}
            onChange={handleInputChange}
            className="w-full bg-festival-dark text-white px-4 py-3 rounded-lg border border-festival-gray focus:border-festival-yellow focus:outline-none"
            placeholder="La meilleure plateforme de billetterie en ligne"
            required
          />
        </div>

        {/* Aperçu */}
        <div className="bg-festival-dark rounded-xl p-4 border border-festival-gray">
          <h3 className="text-white font-bold mb-3">Aperçu de la page paiement</h3>
          <div className="bg-festival-black rounded-lg p-4 text-center">
            {logoPreview && (
              <img src={logoPreview} alt="Logo" className="h-12 w-auto mx-auto mb-2" />
            )}
            <p className="text-festival-yellow font-bold text-lg">{formData.titre}</p>
            <p className="text-gray-400 text-sm italic">{formData.slogan}</p>
            <div className="mt-3 p-2 bg-festival-yellow/10 rounded-lg inline-block">
              <p className="text-xs text-gray-300">📱 Paiement sur : <span className="text-festival-yellow font-bold">{formData.numero_orange}</span></p>
            </div>
          </div>
        </div>

        {/* Note d'information */}
        <div className="bg-festival-yellow/10 border border-festival-yellow/30 rounded-lg p-4">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-festival-yellow flex-shrink-0" />
            <div className="text-sm text-gray-300">
              <p className="font-bold text-festival-yellow mb-1">Information :</p>
              <ul className="list-disc list-inside space-y-1 text-xs">
                <li>Le numéro Orange Money est celui sur lequel les organisateurs enverront leur paiement</li>
                <li>Le titre et le slogan apparaissent en haut de la page d'abonnement</li>
                <li>Le logo doit être au format carré pour un meilleur rendu</li>
                <li>Les modifications sont immédiates</li>
                <li>Si aucun logo n'est défini, seul le texte s'affiche</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bouton de sauvegarde */}
        <button
          type="submit"
          disabled={saving || uploading}
          className="w-full bg-festival-yellow text-festival-black font-bold py-3 rounded-lg hover:bg-yellow-400 transition disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {saving || uploading ? (
            <><Loader className="h-5 w-5 animate-spin" /> Enregistrement...</>
          ) : (
            <><Save className="h-5 w-5" /> Enregistrer les modifications</>
          )}
        </button>
      </form>
    </div>
  );
}