// =====================================================
// EXPORT PDF - RAPPORT COMPLET AVEC RÉSERVATIONS
// Logo en haut à gauche + à droite + GRAND filigrane
// =====================================================

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../lib/supabase';

// Fonction pour formater les dates
const formatDateTime = (date) => {
  if (!date) return '';
  try {
    const d = new Date(date);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  } catch {
    return '';
  }
};

const formatDateSimple = (date) => {
  if (!date) return '';
  try {
    const d = new Date(date);
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`;
  } catch {
    return '';
  }
};

// Récupération du logo depuis la base de données
let cachedLogoUrl = null;

const getLogoUrl = async () => {
  if (cachedLogoUrl) return cachedLogoUrl;
  
  try {
    const { data, error } = await supabase
      .from('config_paiement')
      .select('logo_url')
      .eq('id', 1)
      .single();
    
    if (error) {
      console.warn('Logo non trouvé');
      return null;
    }
    cachedLogoUrl = data?.logo_url || null;
    return cachedLogoUrl;
  } catch (error) {
    console.warn('Erreur récupération logo:', error);
    return null;
  }
};

// Ajout des logos dans le PDF (gauche + droite + GRAND filigrane)
const addLogosToPDF = (doc, logoUrl, callback) => {
  if (!logoUrl) {
    callback();
    return;
  }
  
  try {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.src = logoUrl;
    
    img.onload = () => {
      try {
        // 1. Logo en haut à gauche (25mm x 25mm)
        doc.addImage(img, 'PNG', 15, 10, 25, 25);
        
        // 2. Logo en haut à droite (25mm x 25mm)
        const pageWidth = doc.internal.pageSize.getWidth();
        doc.addImage(img, 'PNG', pageWidth - 40, 10, 25, 25);
        
        // 3. GRAND logo en filigrane (centré, transparent, TRÈS GRAND)
        doc.saveGraphicsState();
        doc.setGState(new doc.GState({ opacity: 0.08 }));
        const centerX = pageWidth / 2;
        const centerY = doc.internal.pageSize.getHeight() / 2;
        doc.addImage(img, 'PNG', centerX - 60, centerY - 60, 120, 120);
        doc.restoreGraphicsState();
        
        callback();
      } catch (e) {
        console.warn('Erreur ajout logos:', e);
        callback();
      }
    };
    
    img.onerror = () => {
      console.warn('Impossible de charger le logo');
      callback();
    };
  } catch (error) {
    console.warn('Erreur ajout logos:', error);
    callback();
  }
};

// Génération du rapport complet
export const generateFullReportPDF = async (ventes, evenements, organisateurNom) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('📊 Génération du rapport complet...');
      
      // Récupérer le logo
      const logoUrl = await getLogoUrl();
      
      // Récupérer les réservations de l'organisateur
      let reservations = [];
      if (evenements && evenements.length > 0) {
        const organisateurId = evenements[0]?.organisateur_id;
        if (organisateurId) {
          const { data: resData, error: resError } = await supabase
            .rpc('get_reservations_organisateur', { p_organisateur_id: organisateurId });
          
          if (!resError && resData?.success) {
            reservations = resData.reservations || [];
          }
        }
      }
      
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      addLogosToPDF(doc, logoUrl, () => {
        try {
          // ========== EN-TÊTE ==========
          doc.setFontSize(22);
          doc.setTextColor(255, 215, 0);
          doc.setFont('helvetica', 'bold');
          doc.text('RAPPORT D\'ACTIVITÉ', doc.internal.pageSize.getWidth() / 2, 28, { align: 'center' });
          
          // Ligne décorative
          doc.setDrawColor(255, 215, 0);
          doc.setLineWidth(0.5);
          doc.line(30, 35, doc.internal.pageSize.getWidth() - 30, 35);
          
          // Informations organisateur
          doc.setFontSize(11);
          doc.setTextColor(80, 80, 80);
          doc.setFont('helvetica', 'normal');
          doc.text(`Organisateur: ${organisateurNom}`, doc.internal.pageSize.getWidth() / 2, 45, { align: 'center' });
          doc.text(`Généré le: ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`, doc.internal.pageSize.getWidth() / 2, 52, { align: 'center' });

          // ==============================================
          // SECTION 1 : RÉSUMÉ GLOBAL
          // ==============================================
          const totalVentes = ventes?.length || 0;
          const totalRevenus = ventes?.reduce((sum, v) => sum + (v.montant_paye || 0), 0) || 0;
          const totalScannes = ventes?.filter(v => v.is_scanned).length || 0;
          const totalEvenements = evenements?.length || 0;
          
          // Stats réservations
          const resEnAttente = reservations.filter(r => r.statut === 'en_attente' && new Date(r.date_limite) > new Date()).length;
          const resAchetees = reservations.filter(r => r.statut === 'achete').length;
          const resExpirees = reservations.filter(r => r.statut === 'expire' || (r.statut === 'en_attente' && new Date(r.date_limite) <= new Date())).length;

          doc.setFontSize(14);
          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.text('1. RÉSUMÉ GLOBAL', 20, 70);
          
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text(`• Nombre total d'événements : ${totalEvenements}`, 25, 80);
          doc.text(`• Nombre total de ventes : ${totalVentes}`, 25, 88);
          doc.text(`• Revenus totaux : ${totalRevenus.toLocaleString()} FCFA`, 25, 96);
          doc.text(`• Tickets scannés : ${totalScannes}`, 25, 104);
          doc.text(`• Réservations en attente : ${resEnAttente}`, 25, 112);
          doc.text(`• Réservations achetées : ${resAchetees}`, 25, 120);
          doc.text(`• Réservations expirées : ${resExpirees}`, 25, 128);

          let currentY = 140;

          // ==============================================
          // SECTION 2 : LISTE DES ÉVÉNEMENTS
          // ==============================================
          if (evenements && evenements.length > 0) {
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('2. LISTE DES ÉVÉNEMENTS', 20, currentY);
            currentY += 8;

            const eventsData = evenements.map(event => {
              const ventesEvent = ventes?.filter(v => v && v.evenement_id === event.id) || [];
              const totalVentesEvent = ventesEvent.length;
              const totalRevenusEvent = ventesEvent.reduce((sum, v) => sum + (v.montant_paye || 0), 0);
              
              return [
                event.nom || '-',
                formatDateSimple(event.date_event),
                event.lieu || '-',
                totalVentesEvent.toString(),
                `${totalRevenusEvent.toLocaleString()} FCFA`,
                event.est_actif ? 'Actif' : 'Inactif'
              ];
            });

            autoTable(doc, {
              startY: currentY,
              head: [['Événement', 'Date', 'Lieu', 'Ventes', 'Revenus', 'Statut']],
              body: eventsData,
              theme: 'grid',
              headStyles: { 
                fillColor: [255, 215, 0], 
                textColor: [0, 0, 0], 
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 9
              },
              bodyStyles: { fontSize: 8, textColor: [50, 50, 50] },
              alternateRowStyles: { fillColor: [250, 250, 250] },
              margin: { left: 15, right: 15 }
            });
            currentY = doc.lastAutoTable.finalY + 10;
          }

          // ==============================================
          // SECTION 3 : RÉSERVATIONS
          // ==============================================
          if (reservations && reservations.length > 0) {
            if (currentY > 250) {
              doc.addPage();
              addLogosToPDF(doc, logoUrl, () => {});
              currentY = 30;
            }
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('3. RÉSERVATIONS', 20, currentY);
            currentY += 8;

            const reservationsData = reservations.map(res => {
              let statut = res.statut;
              if (statut === 'en_attente' && new Date(res.date_limite) <= new Date()) {
                statut = 'expire';
              }
              
              return [
                res.client_email || '-',
                res.evenement_nom || '-',
                res.ticket_nom || '-',
                res.quantite?.toString() || '1',
                formatDateSimple(res.date_limite),
                statut === 'achete' ? 'Acheté' : (statut === 'expire' ? 'Expiré' : 'En attente')
              ];
            });

            autoTable(doc, {
              startY: currentY,
              head: [['Client', 'Événement', 'Ticket', 'Qté', 'Date limite', 'Statut']],
              body: reservationsData,
              theme: 'grid',
              headStyles: { 
                fillColor: [255, 215, 0], 
                textColor: [0, 0, 0], 
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 9
              },
              bodyStyles: { fontSize: 8, textColor: [50, 50, 50] },
              alternateRowStyles: { fillColor: [250, 250, 250] },
              margin: { left: 15, right: 15 }
            });
            currentY = doc.lastAutoTable.finalY + 10;
          }

          // ==============================================
          // SECTION 4 : DÉTAIL DES VENTES
          // ==============================================
          if (ventes && ventes.length > 0) {
            if (currentY > 250) {
              doc.addPage();
              addLogosToPDF(doc, logoUrl, () => {});
              currentY = 30;
            }
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('4. DÉTAIL DES VENTES', 20, currentY);
            currentY += 8;

            const ventesData = ventes.map(vente => {
              const event = evenements?.find(e => e && e.id === vente.evenement_id);
              
              return [
                formatDateTime(vente.created_at),
                vente.nom_acheteur || '-',
                vente.whatsapp_acheteur || '-',
                event?.nom || '-',
                vente.ticket_types?.nom || '-',
                `${(vente.montant_paye || 0).toLocaleString()} FCFA`,
                vente.is_scanned ? 'Scanné' : 'En attente',
                vente.est_telecharge ? 'Oui' : 'Non'
              ];
            });

            autoTable(doc, {
              startY: currentY,
              head: [['Date', 'Acheteur', 'WhatsApp', 'Événement', 'Type', 'Montant', 'Statut', 'Téléchargé']],
              body: ventesData,
              theme: 'grid',
              headStyles: { 
                fillColor: [255, 215, 0], 
                textColor: [0, 0, 0], 
                fontStyle: 'bold',
                halign: 'center',
                fontSize: 9
              },
              bodyStyles: { fontSize: 8, textColor: [50, 50, 50] },
              alternateRowStyles: { fillColor: [250, 250, 250] },
              margin: { left: 15, right: 15 }
            });
          }

          // ========== PIED DE PAGE ==========
          const pageCount = doc.internal.getNumberOfPages();
          for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            
            if (i > 1) {
              const pageLogoUrl = cachedLogoUrl;
              if (pageLogoUrl) {
                const img = new Image();
                img.crossOrigin = 'Anonymous';
                img.src = pageLogoUrl;
                img.onload = () => {
                  try {
                    doc.addImage(img, 'PNG', 15, 10, 25, 25);
                    const pageWidth = doc.internal.pageSize.getWidth();
                    doc.addImage(img, 'PNG', pageWidth - 40, 10, 25, 25);
                    doc.saveGraphicsState();
                    doc.setGState(new doc.GState({ opacity: 0.08 }));
                    const centerX = pageWidth / 2;
                    const centerY = doc.internal.pageSize.getHeight() / 2;
                    doc.addImage(img, 'PNG', centerX - 60, centerY - 60, 120, 120);
                    doc.restoreGraphicsState();
                  } catch (e) {}
                };
              }
            }
            
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.setFont('helvetica', 'italic');
            doc.text(`FASO TICKET - Document généré le ${new Date().toLocaleDateString('fr-FR')} - Page ${i}/${pageCount}`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
          }

          const fileName = `rapport_${organisateurNom.replace(/\s/g, '_')}_${Date.now()}.pdf`;
          console.log('💾 Sauvegarde du rapport unique:', fileName);
          doc.save(fileName);
          
          console.log('✅ Rapport complet généré avec succès');
          resolve(true);
          
        } catch (error) {
          console.error('❌ Erreur génération contenu:', error);
          reject(error);
        }
      });
      
    } catch (error) {
      console.error('❌ Erreur génération PDF:', error);
      reject(error);
    }
  });
};

export default generateFullReportPDF;