// =====================================================
// EXPORT PDF ADMIN - MÊME DESIGN QUE LES ORGANISATEURS
// Logo en haut à gauche + à droite + GRAND filigrane
// =====================================================

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../lib/supabase';

// Fonction pour formater les dates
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

// Génération du rapport complet pour l'admin
export const generateAdminReportPDF = async (evenements, users, stats, abonnements, adminNom) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('📊 Génération du rapport admin...');
      
      // Récupérer le logo
      const logoUrl = await getLogoUrl();
      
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
          doc.text('RAPPORT ADMINISTRATEUR', doc.internal.pageSize.getWidth() / 2, 28, { align: 'center' });
          
          // Ligne décorative
          doc.setDrawColor(255, 215, 0);
          doc.setLineWidth(0.5);
          doc.line(30, 35, doc.internal.pageSize.getWidth() - 30, 35);
          
          // Informations - AVEC LE NOM DE L'ADMIN CONNECTÉ
          doc.setFontSize(11);
          doc.setTextColor(80, 80, 80);
          doc.setFont('helvetica', 'normal');
          doc.text(`Administrateur: ${adminNom}`, doc.internal.pageSize.getWidth() / 2, 45, { align: 'center' });
          doc.text(`Généré le: ${new Date().toLocaleDateString('fr-FR')} à ${new Date().toLocaleTimeString('fr-FR')}`, doc.internal.pageSize.getWidth() / 2, 52, { align: 'center' });

          // ==============================================
          // SECTION 1 : RÉSUMÉ GLOBAL
          // ==============================================
          const totalUsers = stats?.totalUsers || users?.length || 0;
          const totalOrganisateurs = stats?.totalOrganisateurs || users?.filter(u => u.role === 'organisateur').length || 0;
          const totalEvenements = stats?.totalEvenements || evenements?.length || 0;
          const totalAgents = stats?.totalAgents || 0;
          const totalVentesPlans = stats?.totalVentesPlans || abonnements?.filter(a => a.statut === 'actif' || a.statut === 'payé').length || 0;
          const totalRevenusPlans = stats?.totalRevenusPlans || abonnements?.reduce((sum, a) => sum + (a.montant_paye || 0), 0) || 0;
          const expiredCount = stats?.expiredCount || 0;
          
          doc.setFontSize(14);
          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.text('1. RÉSUMÉ GLOBAL', 20, 70);
          
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text(`• Nombre total d'utilisateurs : ${totalUsers}`, 25, 80);
          doc.text(`• Nombre d'organisateurs : ${totalOrganisateurs}`, 25, 88);
          doc.text(`• Nombre d'agents : ${totalAgents}`, 25, 96);
          doc.text(`• Nombre total d'événements : ${totalEvenements}`, 25, 104);
          doc.text(`• Plans vendus : ${totalVentesPlans}`, 25, 112);
          doc.text(`• Revenus des plans : ${totalRevenusPlans.toLocaleString()} FCFA`, 25, 120);
          doc.text(`• Comptes expirés : ${expiredCount}`, 25, 128);

          let currentY = 140;

          // ==============================================
          // SECTION 2 : LISTE DES ORGANISATEURS
          // ==============================================
          const organisateurs = users?.filter(u => u.role === 'organisateur') || [];
          
          if (organisateurs.length > 0) {
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('2. LISTE DES ORGANISATEURS', 20, currentY);
            currentY += 8;

            const organisateursData = organisateurs.map(org => [
              org.nom_structure || '-',
              org.email || '-',
              org.telephone || '-',
              org.est_actif ? 'Actif' : 'Inactif',
              org.date_expiration ? formatDateSimple(org.date_expiration) : '-'
            ]);

            autoTable(doc, {
              startY: currentY,
              head: [['Structure', 'Email', 'Téléphone', 'Statut', 'Expiration']],
              body: organisateursData,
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
          // SECTION 3 : LISTE DES ÉVÉNEMENTS
          // ==============================================
          if (evenements && evenements.length > 0) {
            if (currentY > 250) {
              doc.addPage();
              addLogosToPDF(doc, logoUrl, () => {});
              currentY = 30;
            }
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('3. LISTE DES ÉVÉNEMENTS', 20, currentY);
            currentY += 8;

            const eventsData = evenements.map(event => {
              return [
                event.nom || '-',
                formatDateSimple(event.date_event),
                event.lieu || '-',
                event.profiles?.nom_structure || '-',
                event.est_actif ? 'Actif' : 'Inactif'
              ];
            });

            autoTable(doc, {
              startY: currentY,
              head: [['Événement', 'Date', 'Lieu', 'Organisateur', 'Statut']],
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
          // SECTION 4 : VENTES DE PLANS (ABONNEMENTS)
          // ==============================================
          if (abonnements && abonnements.length > 0) {
            if (currentY > 250) {
              doc.addPage();
              addLogosToPDF(doc, logoUrl, () => {});
              currentY = 30;
            }
            
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('4. VENTES DE PLANS', 20, currentY);
            currentY += 8;

            const abonnementsData = abonnements.slice(0, 50).map(ab => {
              const organisateur = users?.find(u => u.id === ab.organisateur_id);
              return [
                formatDateSimple(ab.date_debut),
                organisateur?.nom_structure || organisateur?.email || '-',
                ab.plan || '-',
                `${(ab.montant_paye || 0).toLocaleString()} FCFA`,
                ab.statut || '-',
                ab.date_fin ? formatDateSimple(ab.date_fin) : '-'
              ];
            });

            autoTable(doc, {
              startY: currentY,
              head: [['Date', 'Organisateur', 'Plan', 'Montant', 'Statut', 'Expiration']],
              body: abonnementsData,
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
            
            doc.setFontSize(8);
            doc.setTextColor(150, 150, 150);
            doc.setFont('helvetica', 'italic');
            doc.text(`FASO TICKET - Rapport Administrateur - Généré le ${new Date().toLocaleDateString('fr-FR')} - Page ${i}/${pageCount}`, doc.internal.pageSize.getWidth() / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
          }

          const fileName = `rapport_admin_${new Date().toISOString().split('T')[0]}.pdf`;
          console.log('💾 Sauvegarde du rapport admin:', fileName);
          doc.save(fileName);
          
          console.log('✅ Rapport admin généré avec succès');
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

export default generateAdminReportPDF;