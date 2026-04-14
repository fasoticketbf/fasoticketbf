// src/hooks/useThemeDecorations.js
import { useEffect } from 'react';
import { useTheme } from './useTheme';

export function useThemeDecorations() {
  const { theme } = useTheme();

  useEffect(() => {
    // Supprimer les anciennes décorations
    const oldDecorations = document.querySelectorAll('.theme-decoration');
    oldDecorations.forEach(el => el.remove());

    if (!theme) return;

    const slug = theme.slug;
    const container = document.body;

    // Ajouter les décorations selon le thème
    switch (slug) {
      case 'noel':
        addNoelDecorations(container);
        break;
      case 'nouvel-an':
        addNouvelAnDecorations(container);
        break;
      case 'ramadan':
        addRamadanDecorations(container);
        break;
      case 'tabaski':
        addTabaskiDecorations(container);
        break;
      case 'independance-bf':
        addIndependanceBFDecorations(container);
        break;
      case 'femmes':
        addFemmesDecorations(container);
        break;
      case 'saint-valentin':
        addSaintValentinDecorations(container);
        break;
      case 'paques':
        addPaquesDecorations(container);
        break;
      case 'travail':
        addTravailDecorations(container);
        break;
      case 'independance-fr':
        addIndependanceFRDecorations(container);
        break;
      case 'halloween':
        addHalloweenDecorations(container);
        break;
      case 'black-friday':
        addBlackFridayDecorations(container);
        break;
      default:
        break;
    }
  }, [theme]);

  return null;
}

// =====================================================
// NOËL - Sapin à gauche, Père Noël à droite
// =====================================================
function addNoelDecorations(container) {
  // Sapin en haut à gauche
  const sapin = document.createElement('div');
  sapin.className = 'sapin theme-decoration';
  sapin.innerHTML = '🎄';
  sapin.style.position = 'fixed';
  sapin.style.top = '15px';
  sapin.style.left = '15px';
  sapin.style.fontSize = '35px';
  sapin.style.opacity = '0.5';
  sapin.style.pointerEvents = 'none';
  sapin.style.zIndex = '9999';
  sapin.style.animation = 'sapinShake 3s ease-in-out infinite';
  container.appendChild(sapin);

  // Père Noël en haut à droite
  const pereNoel = document.createElement('div');
  pereNoel.className = 'pere-noel theme-decoration';
  pereNoel.innerHTML = '🎅';
  pereNoel.style.position = 'fixed';
  pereNoel.style.top = '15px';
  pereNoel.style.right = '15px';
  pereNoel.style.fontSize = '40px';
  pereNoel.style.opacity = '0.5';
  pereNoel.style.pointerEvents = 'none';
  pereNoel.style.zIndex = '9999';
  pereNoel.style.animation = 'pereNoelWave 2s ease-in-out infinite';
  container.appendChild(pereNoel);
}

// =====================================================
// NOUVEL AN - Étoiles et champagne
// =====================================================
function addNouvelAnDecorations(container) {
  // Étoile en haut à gauche
  const star = document.createElement('div');
  star.className = 'star-nouvel-an theme-decoration';
  star.innerHTML = '⭐';
  star.style.position = 'fixed';
  star.style.top = '15px';
  star.style.left = '15px';
  star.style.fontSize = '30px';
  star.style.opacity = '0.5';
  star.style.pointerEvents = 'none';
  star.style.zIndex = '9999';
  star.style.animation = 'fireworkPulse 2s ease-in-out infinite';
  container.appendChild(star);

  // Champagne en haut à droite
  const champagne = document.createElement('div');
  champagne.className = 'champagne theme-decoration';
  champagne.innerHTML = '🥂';
  champagne.style.position = 'fixed';
  champagne.style.top = '15px';
  champagne.style.right = '15px';
  champagne.style.fontSize = '35px';
  champagne.style.opacity = '0.5';
  champagne.style.pointerEvents = 'none';
  champagne.style.zIndex = '9999';
  champagne.style.animation = 'float 3s ease-in-out infinite';
  container.appendChild(champagne);
}

// =====================================================
// RAMADAN - Croissant lune et étoile
// =====================================================
function addRamadanDecorations(container) {
  // Croissant lune en haut à gauche
  const moon = document.createElement('div');
  moon.className = 'moon theme-decoration';
  moon.innerHTML = '🌙';
  moon.style.position = 'fixed';
  moon.style.top = '15px';
  moon.style.left = '15px';
  moon.style.fontSize = '35px';
  moon.style.opacity = '0.5';
  moon.style.pointerEvents = 'none';
  moon.style.zIndex = '9999';
  moon.style.animation = 'moonGlow 3s ease-in-out infinite';
  container.appendChild(moon);

  // Étoile en haut à droite
  const star = document.createElement('div');
  star.className = 'star-ramadan theme-decoration';
  star.innerHTML = '⭐';
  star.style.position = 'fixed';
  star.style.top = '15px';
  star.style.right = '15px';
  star.style.fontSize = '25px';
  star.style.opacity = '0.5';
  star.style.pointerEvents = 'none';
  star.style.zIndex = '9999';
  star.style.animation = 'starTwinkle 2s ease-in-out infinite';
  container.appendChild(star);
}

// =====================================================
// TABASKI - Moutons
// =====================================================
function addTabaskiDecorations(container) {
  // Mouton en haut à gauche
  const sheepLeft = document.createElement('div');
  sheepLeft.className = 'sheep-left theme-decoration';
  sheepLeft.innerHTML = '🐑';
  sheepLeft.style.position = 'fixed';
  sheepLeft.style.top = '15px';
  sheepLeft.style.left = '15px';
  sheepLeft.style.fontSize = '35px';
  sheepLeft.style.opacity = '0.5';
  sheepLeft.style.pointerEvents = 'none';
  sheepLeft.style.zIndex = '9999';
  sheepLeft.style.animation = 'sheepBounce 2s ease-in-out infinite';
  container.appendChild(sheepLeft);

  // Mouton en haut à droite
  const sheepRight = document.createElement('div');
  sheepRight.className = 'sheep-right theme-decoration';
  sheepRight.innerHTML = '🐏';
  sheepRight.style.position = 'fixed';
  sheepRight.style.top = '15px';
  sheepRight.style.right = '15px';
  sheepRight.style.fontSize = '35px';
  sheepRight.style.opacity = '0.5';
  sheepRight.style.pointerEvents = 'none';
  sheepRight.style.zIndex = '9999';
  sheepRight.style.animation = 'sheepBounce 2s ease-in-out infinite 0.5s';
  container.appendChild(sheepRight);
}

// =====================================================
// INDÉPENDANCE BURKINA - Drapeau
// =====================================================
function addIndependanceBFDecorations(container) {
  // Drapeau Burkina en haut à gauche
  const flag = document.createElement('div');
  flag.className = 'flag theme-decoration';
  flag.innerHTML = '🇧🇫';
  flag.style.position = 'fixed';
  flag.style.top = '15px';
  flag.style.left = '15px';
  flag.style.fontSize = '40px';
  flag.style.opacity = '0.5';
  flag.style.pointerEvents = 'none';
  flag.style.zIndex = '9999';
  flag.style.animation = 'flagWave 2s ease-in-out infinite';
  container.appendChild(flag);

  // Étoile en haut à droite
  const star = document.createElement('div');
  star.className = 'star-bf theme-decoration';
  star.innerHTML = '⭐';
  star.style.position = 'fixed';
  star.style.top = '15px';
  star.style.right = '15px';
  star.style.fontSize = '30px';
  star.style.opacity = '0.5';
  star.style.pointerEvents = 'none';
  star.style.zIndex = '9999';
  star.style.animation = 'starPulse 2s ease-in-out infinite';
  container.appendChild(star);
}

// =====================================================
// FÊTE DES FEMMES - Fleurs
// =====================================================
function addFemmesDecorations(container) {
  // Fleur en haut à gauche
  const flowerLeft = document.createElement('div');
  flowerLeft.className = 'flower-left theme-decoration';
  flowerLeft.innerHTML = '🌹';
  flowerLeft.style.position = 'fixed';
  flowerLeft.style.top = '15px';
  flowerLeft.style.left = '15px';
  flowerLeft.style.fontSize = '35px';
  flowerLeft.style.opacity = '0.5';
  flowerLeft.style.pointerEvents = 'none';
  flowerLeft.style.zIndex = '9999';
  flowerLeft.style.animation = 'flowerFloat 4s ease-in-out infinite';
  container.appendChild(flowerLeft);

  // Fleur en haut à droite
  const flowerRight = document.createElement('div');
  flowerRight.className = 'flower-right theme-decoration';
  flowerRight.innerHTML = '🌸';
  flowerRight.style.position = 'fixed';
  flowerRight.style.top = '15px';
  flowerRight.style.right = '15px';
  flowerRight.style.fontSize = '35px';
  flowerRight.style.opacity = '0.5';
  flowerRight.style.pointerEvents = 'none';
  flowerRight.style.zIndex = '9999';
  flowerRight.style.animation = 'flowerFloat 4s ease-in-out infinite 0.5s';
  container.appendChild(flowerRight);
}

// =====================================================
// SAINT-VALENTIN - Cœurs
// =====================================================
function addSaintValentinDecorations(container) {
  // Cœur en haut à gauche
  const heartLeft = document.createElement('div');
  heartLeft.className = 'heart-left theme-decoration';
  heartLeft.innerHTML = '❤️';
  heartLeft.style.position = 'fixed';
  heartLeft.style.top = '15px';
  heartLeft.style.left = '15px';
  heartLeft.style.fontSize = '35px';
  heartLeft.style.opacity = '0.5';
  heartLeft.style.pointerEvents = 'none';
  heartLeft.style.zIndex = '9999';
  heartLeft.style.animation = 'heartFloat 3s ease-in-out infinite';
  container.appendChild(heartLeft);

  // Cœur en haut à droite
  const heartRight = document.createElement('div');
  heartRight.className = 'heart-right theme-decoration';
  heartRight.innerHTML = '💖';
  heartRight.style.position = 'fixed';
  heartRight.style.top = '15px';
  heartRight.style.right = '15px';
  heartRight.style.fontSize = '35px';
  heartRight.style.opacity = '0.5';
  heartRight.style.pointerEvents = 'none';
  heartRight.style.zIndex = '9999';
  heartRight.style.animation = 'heartFloat 3s ease-in-out infinite 0.5s';
  container.appendChild(heartRight);
}

// =====================================================
// PÂQUES - Lapin et œuf
// =====================================================
function addPaquesDecorations(container) {
  // Lapin en haut à gauche
  const rabbit = document.createElement('div');
  rabbit.className = 'rabbit theme-decoration';
  rabbit.innerHTML = '🐰';
  rabbit.style.position = 'fixed';
  rabbit.style.top = '15px';
  rabbit.style.left = '15px';
  rabbit.style.fontSize = '35px';
  rabbit.style.opacity = '0.5';
  rabbit.style.pointerEvents = 'none';
  rabbit.style.zIndex = '9999';
  rabbit.style.animation = 'rabbitHop 2s ease-in-out infinite';
  container.appendChild(rabbit);

  // Œuf en haut à droite
  const egg = document.createElement('div');
  egg.className = 'egg theme-decoration';
  egg.innerHTML = '🥚';
  egg.style.position = 'fixed';
  egg.style.top = '15px';
  egg.style.right = '15px';
  egg.style.fontSize = '30px';
  egg.style.opacity = '0.5';
  egg.style.pointerEvents = 'none';
  egg.style.zIndex = '9999';
  egg.style.animation = 'eggSpin 4s linear infinite';
  container.appendChild(egg);
}

// =====================================================
// FÊTE DU TRAVAIL - Rubans
// =====================================================
function addTravailDecorations(container) {
  // Ruban en haut à gauche
  const ribbonLeft = document.createElement('div');
  ribbonLeft.className = 'ribbon-left theme-decoration';
  ribbonLeft.innerHTML = '🎗️';
  ribbonLeft.style.position = 'fixed';
  ribbonLeft.style.top = '15px';
  ribbonLeft.style.left = '15px';
  ribbonLeft.style.fontSize = '35px';
  ribbonLeft.style.opacity = '0.5';
  ribbonLeft.style.pointerEvents = 'none';
  ribbonLeft.style.zIndex = '9999';
  ribbonLeft.style.animation = 'ribbonWave 2s ease-in-out infinite';
  container.appendChild(ribbonLeft);

  // Ruban en haut à droite
  const ribbonRight = document.createElement('div');
  ribbonRight.className = 'ribbon-right theme-decoration';
  ribbonRight.innerHTML = '🎀';
  ribbonRight.style.position = 'fixed';
  ribbonRight.style.top = '15px';
  ribbonRight.style.right = '15px';
  ribbonRight.style.fontSize = '35px';
  ribbonRight.style.opacity = '0.5';
  ribbonRight.style.pointerEvents = 'none';
  ribbonRight.style.zIndex = '9999';
  ribbonRight.style.animation = 'ribbonWave 2s ease-in-out infinite 0.5s';
  container.appendChild(ribbonRight);
}

// =====================================================
// INDÉPENDANCE FRANCE - Drapeau
// =====================================================
function addIndependanceFRDecorations(container) {
  // Drapeau France en haut à gauche
  const flagLeft = document.createElement('div');
  flagLeft.className = 'flag-left theme-decoration';
  flagLeft.innerHTML = '🇫🇷';
  flagLeft.style.position = 'fixed';
  flagLeft.style.top = '15px';
  flagLeft.style.left = '15px';
  flagLeft.style.fontSize = '40px';
  flagLeft.style.opacity = '0.5';
  flagLeft.style.pointerEvents = 'none';
  flagLeft.style.zIndex = '9999';
  flagLeft.style.animation = 'flagWave 2s ease-in-out infinite';
  container.appendChild(flagLeft);

  // Étoile en haut à droite
  const star = document.createElement('div');
  star.className = 'star-fr theme-decoration';
  star.innerHTML = '⭐';
  star.style.position = 'fixed';
  star.style.top = '15px';
  star.style.right = '15px';
  star.style.fontSize = '30px';
  star.style.opacity = '0.5';
  star.style.pointerEvents = 'none';
  star.style.zIndex = '9999';
  star.style.animation = 'starPulse 2s ease-in-out infinite';
  container.appendChild(star);
}

// =====================================================
// HALLOWEEN - Citrouille et fantôme
// =====================================================
function addHalloweenDecorations(container) {
  // Citrouille en haut à gauche
  const pumpkin = document.createElement('div');
  pumpkin.className = 'pumpkin theme-decoration';
  pumpkin.innerHTML = '🎃';
  pumpkin.style.position = 'fixed';
  pumpkin.style.top = '15px';
  pumpkin.style.left = '15px';
  pumpkin.style.fontSize = '35px';
  pumpkin.style.opacity = '0.5';
  pumpkin.style.pointerEvents = 'none';
  pumpkin.style.zIndex = '9999';
  pumpkin.style.animation = 'pumpkinGlow 2s ease-in-out infinite';
  container.appendChild(pumpkin);

  // Fantôme en haut à droite
  const ghost = document.createElement('div');
  ghost.className = 'ghost theme-decoration';
  ghost.innerHTML = '👻';
  ghost.style.position = 'fixed';
  ghost.style.top = '15px';
  ghost.style.right = '15px';
  ghost.style.fontSize = '35px';
  ghost.style.opacity = '0.5';
  ghost.style.pointerEvents = 'none';
  ghost.style.zIndex = '9999';
  ghost.style.animation = 'ghostFloat 3s ease-in-out infinite';
  container.appendChild(ghost);
}

// =====================================================
// BLACK FRIDAY - Éclairs
// =====================================================
function addBlackFridayDecorations(container) {
  // Éclair en haut à gauche
  const lightningLeft = document.createElement('div');
  lightningLeft.className = 'lightning-left theme-decoration';
  lightningLeft.innerHTML = '⚡';
  lightningLeft.style.position = 'fixed';
  lightningLeft.style.top = '15px';
  lightningLeft.style.left = '15px';
  lightningLeft.style.fontSize = '35px';
  lightningLeft.style.opacity = '0.5';
  lightningLeft.style.pointerEvents = 'none';
  lightningLeft.style.zIndex = '9999';
  lightningLeft.style.animation = 'lightningFlash 1.5s ease-in-out infinite';
  container.appendChild(lightningLeft);

  // Éclair en haut à droite
  const lightningRight = document.createElement('div');
  lightningRight.className = 'lightning-right theme-decoration';
  lightningRight.innerHTML = '⚡';
  lightningRight.style.position = 'fixed';
  lightningRight.style.top = '15px';
  lightningRight.style.right = '15px';
  lightningRight.style.fontSize = '35px';
  lightningRight.style.opacity = '0.5';
  lightningRight.style.pointerEvents = 'none';
  lightningRight.style.zIndex = '9999';
  lightningRight.style.animation = 'lightningFlash 1.5s ease-in-out infinite 0.5s';
  container.appendChild(lightningRight);
}