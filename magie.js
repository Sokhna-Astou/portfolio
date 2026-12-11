// =====================================================
//  LA MAGIE DE LA NUIT ET DU NOM
//    1. Un ciel étoilé avec une Voie lactée
//    2. Ton nom écrit par les pétales du cerisier
//    3. Ta signature en constellation (section Contact)
//  Ce fichier s'ajoute aux autres : il ne les remplace pas.
// =====================================================
(function () {
  "use strict";

  const reduireMouvement = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const avecSouris = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  // =====================================================
  //  1. TES RÉGLAGES
  // =====================================================
  const CIEL = {
    NB_ETOILES: 2200, // nombre d'étoiles sur un écran moyen (moins = plus léger)
    VOIE_LACTEE: true, // false = seulement des étoiles
    INTENSITE: 0.9, // la force de la Voie lactée : 0.6 plus discrète, 1.3 plus forte
    ETOILES_FILANTES: true,
    DELAI_FILANTE: [7000, 16000], // une étoile filante toutes les 7 à 16 secondes
  };

  const NOM = {
          PETALES_MAX: 5000, // nombre maximum de pétales (baisse à 900 si le site ralentit)
    RAYON_SOURIS: 60, // la zone où la souris repousse les pétales
    ATTENTE_DEPART: 1400, // le temps d'attente après l'intro, en millisecondes
  };

  const SIGNATURE = {
    TEXTE: "Sokhna Astou Diagne",
    LEGENDE: "✦ Merci pour ta visite",
  };

  // =====================================================
  //  2. LES OUTILS
  // =====================================================
  const aleatoire = (min, max) => Math.random() * (max - min) + min;
  const limiter = (x) => Math.min(Math.max(x, 0), 1);

  // Une courbe douce : 0 avant a, 1 après b
  function lisser(a, b, x) {
    const t = limiter((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

  // N'exécute la fonction qu'une fois que les événements (comme un redimensionnement) se sont calmés
  function antiRebond(fonction, delai) {
    let minuteur = 0;
    return function () {
      clearTimeout(minuteur);
      minuteur = setTimeout(fonction, delai);
    };
  }

  // Attend la fin de l'écran d'intro avant de lancer une action
  function quandPret(action) {
    if (!document.body.classList.contains("chargement")) {
      action();
      return;
    }

    const observateur = new MutationObserver(() => {
      if (!document.body.classList.contains("chargement")) {
        observateur.disconnect();
        action();
      }
    });
    observateur.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }

  // Attend que les polices du site soient chargées (on en a besoin pour dessiner le nom)
  function chargerPolices() {
    if (!document.fonts) return Promise.resolve();

    const demandes = ["400 60px 'Pinyon Script'", "600 60px 'Bodoni Moda'"].map((police) =>
      document.fonts.load(police).catch(() => null)
    );
    return Promise.all(demandes).then(() => document.fonts.ready);
  }

  // Un bruit "naturel" : il sert à dessiner les nuages de la Voie lactée
  function hachage(ix, iy) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function bruit(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);

    const a = hachage(ix, iy);
    const b = hachage(ix + 1, iy);
    const c = hachage(ix, iy + 1);
    const d = hachage(ix + 1, iy + 1);

    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  // Plusieurs bruits superposés, de plus en plus fins : on obtient des nuages détaillés (entre 0 et 1)
  function fbm(x, y) {
    let somme = 0;
    let amplitude = 0.5;
    let frequence = 1;

    for (let i = 0; i < 5; i++) {
      somme += amplitude * bruit(x * frequence, y * frequence);
      frequence *= 2.03;
      amplitude *= 0.5;
    }
    return somme / 0.97;
  }

  // =====================================================
  //  3. LE CIEL ÉTOILÉ ET LA VOIE LACTÉE
  // =====================================================
  function cielEtoile() {
    const ciel = document.getElementById("ciel");
    if (!ciel) return;

    const canevas = document.createElement("canvas");
    canevas.className = "ciel-voie-lactee";
    canevas.setAttribute("aria-hidden", "true");
    ciel.appendChild(canevas);
    const ctx = canevas.getContext("2d");

    let dernierLargeur = 0;
    let dernierHauteur = 0;

    function dessiner() {
      const largeur = window.innerWidth;
      const hauteur = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dernierLargeur = largeur;
      dernierHauteur = hauteur;

      canevas.width = Math.round(largeur * dpr);
      canevas.height = Math.round(hauteur * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canevas.width, canevas.height);

      // ----- La Voie lactée : calculée en petit (4 fois moins de pixels), puis agrandie -----
      const echelle = 4;
      const w = Math.ceil(largeur / echelle);
      const h = Math.ceil(hauteur / echelle);
      const densite = new Float32Array(w * h); // où la Voie lactée est la plus dense (pour y semer plus d'étoiles)

      if (CIEL.VOIE_LACTEE) {
        const petit = document.createElement("canvas");
        petit.width = w;
        petit.height = h;
        const pctx = petit.getContext("2d");
        const image = pctx.createImageData(w, h);
        const pixels = image.data;
        const aspect = largeur / hauteur;

        // La bande : une ligne qui traverse le ciel en diagonale, du bas gauche vers le haut droite
        const ax = 0.26 * aspect;
        const ay = 0.7;
        const bx = 0.95 * aspect;
        const by = -0.1;
        const longueurBande = Math.hypot(bx - ax, by - ay);
        const ux = (bx - ax) / longueurBande;
        const uy = (by - ay) / longueurBande;
        const vx = -uy; // la direction perpendiculaire à la bande
        const vy = ux;
        const positionCoeur = longueurBande * 0.3; // où se trouve le cœur lumineux, le long de la bande

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const nx = (x / w) * aspect;
            const ny = y / h;
            const dx = nx - ax;
            const dy = ny - ay;
            const enAvant = dx * ux + dy * uy; // la position le long de la bande
            const decalage = dx * vx + dy * vy; // la distance par rapport au centre de la bande

            // La bande est plus ou moins large selon l'endroit
            const largeurBande = 0.085 + 0.05 * fbm(enAvant * 2.2 + 7, 3.1);
            const bande = Math.exp(-(decalage * decalage) / (2 * largeurBande * largeurBande));

            // Des nuages de lumière
            const grain = fbm(nx * 5 + 11, ny * 5 + 4);
            const nuage = fbm(nx * 11 + 3, ny * 11 + 9);
            let lumiere = bande * (0.35 + 1.1 * grain) * (0.75 + 0.5 * nuage);

            // Les zones sombres de poussière, au milieu de la bande
            const poussiere =
              lisser(0.5, 0.74, fbm(nx * 7 + 21, ny * 7 + 13)) *
              Math.exp(-(decalage * decalage) / (2 * Math.pow(largeurBande * 0.55, 2)));
            lumiere *= 1 - 0.82 * poussiere;

            // Le cœur lumineux
            const distanceCoeur = (enAvant - positionCoeur) / (longueurBande * 0.16);
            const coeur = Math.exp(-(distanceCoeur * distanceCoeur) / 2) * bande;
            lumiere = (lumiere + coeur * 0.85) * CIEL.INTENSITE;
            const clair = limiter(lumiere);

            // La couleur : violet vers bleu, rose au cœur, presque blanc dans les zones les plus claires
            const melange = limiter(grain * 1.2);
            let rouge = 120 + (100 - 120) * melange;
            let vert = 90 + (130 - 90) * melange;
            let bleu = 200 + (235 - 200) * melange;

            const rose = limiter(coeur * 1.5);
            rouge += (255 - rouge) * rose;
            vert += (150 - vert) * rose;
            bleu += (205 - bleu) * rose;

            const blanc = limiter((lumiere - 0.8) * 1.2);
            rouge += (255 - rouge) * blanc;
            vert += (240 - vert) * blanc;
            bleu += (255 - bleu) * blanc;

            const i = (y * w + x) * 4;
            pixels[i] = rouge;
            pixels[i + 1] = vert;
            pixels[i + 2] = bleu;
            pixels[i + 3] = clair * 200;
            densite[y * w + x] = clair;
          }
        }

        pctx.putImageData(image, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(petit, 0, 0, canevas.width, canevas.height);
      }

      // ----- Les étoiles : plus nombreuses dans la Voie lactée -----
      const nombre = Math.round(CIEL.NB_ETOILES * ((largeur * hauteur) / (1440 * 900)));
      const teintes = ["255,255,255", "255,247,230", "214,228,255", "255,214,232", "230,214,255"];

      for (let i = 0; i < nombre; i++) {
        let x = Math.random();
        let y = Math.random();

        // Deux étoiles sur cinq sont semées de préférence dans la Voie lactée
        if (CIEL.VOIE_LACTEE && i % 5 < 2) {
          for (let essai = 0; essai < 14; essai++) {
            const colonne = Math.min(w - 1, Math.floor(x * w));
            const ligne = Math.min(h - 1, Math.floor(y * h));
            if (densite[ligne * w + colonne] > Math.random() * 0.9) break;
            x = Math.random();
            y = Math.random();
          }
        }

        const grosse = Math.random() < 0.04;
        const rayon = (grosse ? aleatoire(1.4, 2.2) : aleatoire(0.45, 1.1)) * dpr;
        const eclat = aleatoire(0.35, 1);
        const cx = x * canevas.width;
        const cy = y * canevas.height;
        const teinte = teintes[Math.floor(Math.random() * teintes.length)];

        if (grosse) {
          // un petit halo autour des plus grosses étoiles
          ctx.fillStyle = "rgba(" + teinte + "," + (eclat * 0.12).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(cx, cy, rayon * 3.4, 0, 6.2832);
          ctx.fill();
        }

        ctx.fillStyle = "rgba(" + teinte + "," + eclat.toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(cx, cy, rayon, 0, 6.2832);
        ctx.fill();
      }
    }

    dessiner();

    // On redessine si la fenêtre change vraiment de taille (pas pour la barre d'adresse d'un téléphone)
    window.addEventListener(
      "resize",
      antiRebond(() => {
        const changementLargeur = Math.abs(window.innerWidth - dernierLargeur) >= 2;
        const changementHauteur = Math.abs(window.innerHeight - dernierHauteur) >= 120;
        if (changementLargeur || changementHauteur) dessiner();
      }, 300)
    );
  }

  // =====================================================
  //  4. LES ÉTOILES FILANTES
  // =====================================================
  function etoilesFilantes() {
    const ciel = document.getElementById("ciel");
    if (!ciel || !CIEL.ETOILES_FILANTES || reduireMouvement) return;

    function lancer() {
      // On n'en lance que quand il fait bien nuit
      const nuit = parseFloat(getComputedStyle(ciel).getPropertyValue("--etoiles")) || 0;

      if (nuit > 0.6 && !document.hidden) {
        const filante = document.createElement("span");
        filante.className = "etoile-filante";
        filante.style.left = aleatoire(5, 65) + "%";
        filante.style.top = aleatoire(4, 38) + "%";
        ciel.appendChild(filante);
        setTimeout(() => filante.remove(), 1500);
      }

      setTimeout(lancer, aleatoire(CIEL.DELAI_FILANTE[0], CIEL.DELAI_FILANTE[1]));
    }

    setTimeout(lancer, 4000);
  }

  // =====================================================
  //  5. TON NOM, ÉCRIT PAR LES PÉTALES DU CERISIER
  // =====================================================
  function nomEnPetales() {
    if (reduireMouvement) return; // le vrai texte reste visible, sans animation

    const hero = document.getElementById("accueil");
    const nom = document.querySelector(".hero .nom");
    const prenom = nom ? nom.querySelector(".prenom") : null;
    const famille = nom ? nom.querySelector(".nom-famille") : null;
    if (!hero || !prenom || !famille) return;

    // Le vrai texte se cache le temps que les pétales arrivent
    nom.classList.add("petales-actifs");

    const canevas = document.createElement("canvas");
    canevas.className = "nom-petales";
    canevas.setAttribute("aria-hidden", "true");
    hero.appendChild(canevas);
    const ctx = canevas.getContext("2d");

    // ----- Les petits dessins de pétales : 9 couleurs, du rose doux au rose puis à la lavande -----
    const LARGEUR_SPRITE = 14;
    const HAUTEUR_SPRITE = 20;
    const NB_COULEURS = 9;

    function creerSprite(rouge, vert, bleu) {
      const sprite = document.createElement("canvas");
      sprite.width = LARGEUR_SPRITE * 2;
      sprite.height = HAUTEUR_SPRITE * 2;

      const sctx = sprite.getContext("2d");
      sctx.translate(sprite.width / 2, sprite.height / 2);
      sctx.scale(2, 2);

      const degrade = sctx.createLinearGradient(0, -HAUTEUR_SPRITE / 2, 0, HAUTEUR_SPRITE / 2);
      degrade.addColorStop(
        0,
        "rgb(" + Math.min(255, rouge + 25) + "," + Math.min(255, vert + 25) + "," + Math.min(255, bleu + 20) + ")"
      );
      degrade.addColorStop(1, "rgb(" + rouge + "," + vert + "," + bleu + ")");

      sctx.fillStyle = degrade;
      sctx.beginPath();
      sctx.moveTo(0, -9);
      sctx.bezierCurveTo(7, -6, 7, 5, 0, 9);
      sctx.bezierCurveTo(-7, 5, -7, -6, 0, -9);
      sctx.closePath();
      sctx.fill();
      return sprite;
    }

    const sprites = [];
    for (let i = 0; i < NB_COULEURS; i++) {
      const t = i / (NB_COULEURS - 1);
      let rouge;
      let vert;
      let bleu;

      if (t < 0.5) {
        const k = t / 0.5; // du rose doux au rose
        rouge = 255;
        vert = 214 + (183 - 214) * k;
        bleu = 224 + (197 - 224) * k;
      } else {
        const k = (t - 0.5) / 0.5; // du rose à la lavande
        rouge = 255 + (205 - 255) * k;
        vert = 183 + (180 - 183) * k;
        bleu = 197 + (219 - 197) * k;
      }
      sprites.push(creerSprite(Math.round(rouge), Math.round(vert), Math.round(bleu)));
    }

    // ----- L'état de l'animation -----
    let largeurCss = 0;
    let hauteurCss = 0;
    let dpr = 1;
    let pas = 4;
    let particules = [];
        let zoneNom = null;
    let finDuVol = 0;
    let debut = 0;
    let termine = false;
    let enCours = false;
    const souris = { x: -999, y: -999, actif: false };

    // Écrit un des deux textes (en blanc) sur un canevas invisible, à la même place que le vrai texte
    function ecrireTexte(dctx, element, rectHero) {
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const majuscules = style.textTransform === "uppercase";
      const texte = majuscules ? element.textContent.trim().toUpperCase() : element.textContent.trim();
      const ecart = parseFloat(style.letterSpacing) || 0;
      const margeGauche = parseFloat(style.paddingLeft) || 0;

      dctx.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;

      let x = rect.left - rectHero.left + margeGauche;
      const y = rect.top - rectHero.top + rect.height / 2;

          // On épaissit un peu l'écriture fine du prénom, pour qu'elle reçoive assez de pétales
      const epaisseur = ecart > 0 ? 0 : 2.6;
      dctx.lineWidth = epaisseur;
      dctx.lineJoin = "round";
      dctx.strokeStyle = "#ffffff";

      if (ecart > 0) {
        for (const lettre of texte) {
          dctx.fillText(lettre, x, y);
          x += dctx.measureText(lettre).width + ecart;
        }
      } else {
        dctx.fillText(texte, x, y);
        if (epaisseur > 0) dctx.strokeText(texte, x, y);
      }
    }

    // Prépare tout : où se posent les pétales, et d'où ils partent
    function preparer() {
      const rectHero = hero.getBoundingClientRect();
      const rectNom = nom.getBoundingClientRect();

      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      largeurCss = Math.round(rectHero.width);
      hauteurCss = Math.max(Math.round(rectNom.bottom - rectHero.top + 50), 100);

      canevas.width = Math.round(largeurCss * dpr);
      canevas.height = Math.round(hauteurCss * dpr);
      canevas.style.width = largeurCss + "px";
      canevas.style.height = hauteurCss + "px";

            // La zone autour du nom : les pétales reviennent quand la souris y entre
      zoneNom = {
        x0: rectNom.left - rectHero.left - 60,
        y0: rectNom.top - rectHero.top - 60,
        x1: rectNom.right - rectHero.left + 60,
        y1: rectNom.bottom - rectHero.top + 60,
      };
      // 1. On écrit le nom (en blanc) sur un canevas invisible
      const dessin = document.createElement("canvas");
      dessin.width = largeurCss;
      dessin.height = hauteurCss;
      const dctx = dessin.getContext("2d", { willReadFrequently: true });
      dctx.fillStyle = "#ffffff";
      dctx.textBaseline = "middle";
      ecrireTexte(dctx, prenom, rectHero);
      ecrireTexte(dctx, famille, rectHero);

      // 2. On repère les points qui forment les lettres
           pas = largeurCss < 700 ? 4 : 3;
      const pixels = dctx.getImageData(0, 0, largeurCss, hauteurCss).data;
      const cibles = [];

      for (let y = 0; y < hauteurCss; y += pas) {
        for (let x = 0; x < largeurCss; x += pas) {
                 if (pixels[(y * largeurCss + x) * 4 + 3] > 60) {
                       cibles.push({ x: x + aleatoire(-1.5, 1.5), y: y + aleatoire(-1.5, 1.5) });
            cibles.push({ x: x + aleatoire(-1.5, 1.5), y: y + aleatoire(-1.5, 1.5) });
          }
        }
      }

      // 3. Pas trop de pétales, pour rester fluide
      if (cibles.length > NOM.PETALES_MAX) {
        for (let i = cibles.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const echange = cibles[i];
          cibles[i] = cibles[j];
          cibles[j] = echange;
        }
        cibles.length = NOM.PETALES_MAX;
      }

      let minX = Infinity;
      let maxX = -Infinity;
      cibles.forEach((c) => {
        minX = Math.min(minX, c.x);
        maxX = Math.max(maxX, c.x);
      });
      const etendue = Math.max(maxX - minX, 1);

      // 4. Chaque pétale reçoit sa destination, son point de départ (dans le feuillage, en haut à droite) et son trajet
            const basPrenom = prenom.getBoundingClientRect().bottom - rectHero.top;
      particules = cibles.map((cible) => {
        const ratio = (cible.x - minX) / etendue; // 0 à gauche du nom, 1 à droite
        const departX = aleatoire(largeurCss * 0.58, largeurCss * 0.98);
        const departY = aleatoire(10, Math.min(hauteurCss * 0.5, 260));
        const dx = cible.x - departX;
        const dy = cible.y - departY;
        const distance = Math.hypot(dx, dy) || 1;

        return {
          tx: cible.x,
          ty: cible.y,
          sx: departX,
          sy: departY,
          perpX: -dy / distance, // la direction de l'arc, perpendiculaire au trajet
          perpY: dx / distance,
          arc: aleatoire(-120, 120),
          delai: ratio * 1.8 + aleatoire(0, 0.6), // le nom s'écrit de gauche à droite
          duree: aleatoire(1.3, 2.1),
          rot0: aleatoire(0, 6.28),
          rot1: aleatoire(-0.7, 0.7),
          phase: aleatoire(0, 6.28),
                             taille: pas * (cible.y < basPrenom ? aleatoire(1.3, 1.8) : aleatoire(1.9, 2.6)),
          sprite: Math.max(0, Math.min(NB_COULEURS - 1, Math.round((ratio + aleatoire(-0.12, 0.12)) * (NB_COULEURS - 1)))),
          ox: 0, // le décalage dû à la souris
          oy: 0,
          vx: 0,
          vy: 0,
        };
      });

      let dernierArrive = 0;
      particules.forEach((p) => {
        dernierArrive = Math.max(dernierArrive, p.delai + p.duree);
      });
      finDuVol = dernierArrive + 0.2;
    }

    // Dessine tous les pétales. Renvoie true tant qu'il y a du mouvement.
    function rendre(T) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canevas.width, canevas.height);

      const rayon = NOM.RAYON_SOURIS;
      let actif = false;

      for (let i = 0; i < particules.length; i++) {
        const p = particules[i];
        let x;
        let y;
        let rotation;
        let alpha = 1;

        if (!termine) {
          // En vol : un arc de cercle, de plus en plus lent à l'arrivée
          if (T < p.delai) {
            actif = true;
            continue;
          }
          const t = limiter((T - p.delai) / p.duree);
          const e = 1 - Math.pow(1 - t, 3);
          const arc = Math.sin(Math.PI * e) * p.arc;

          x = p.sx + (p.tx - p.sx) * e + p.perpX * arc;
          y = p.sy + (p.ty - p.sy) * e + p.perpY * arc;
          rotation = p.rot0 + (p.rot1 - p.rot0) * e + Math.sin(t * 9 + p.phase) * 0.5 * (1 - e);
          alpha = limiter(t * 6);
          if (t < 1) actif = true;
        } else {
          // Posé : la souris le repousse, puis il revient comme un ressort
          if (souris.actif) {
            const dx = p.tx + p.ox - souris.x;
            const dy = p.ty + p.oy - souris.y;
            const distance2 = dx * dx + dy * dy;

            if (distance2 < rayon * rayon && distance2 > 0.01) {
              const distance = Math.sqrt(distance2);
              const force = (1 - distance / rayon) * 2.4;
              p.vx += (dx / distance) * force;
              p.vy += (dy / distance) * force;
            }
          }

          p.vx += -p.ox * 0.07;
          p.vy += -p.oy * 0.07;
          p.vx *= 0.84;
          p.vy *= 0.84;
          p.ox += p.vx;
          p.oy += p.vy;

          if (Math.abs(p.ox) > 0.05 || Math.abs(p.oy) > 0.05 || Math.abs(p.vx) > 0.03 || Math.abs(p.vy) > 0.03) {
            actif = true;
          }

          x = p.tx + p.ox;
          y = p.ty + p.oy;
          rotation = p.rot1 + p.vx * 0.04;
        }

        const echelle = p.taille / HAUTEUR_SPRITE;
        const c = Math.cos(rotation) * echelle * dpr;
        const s = Math.sin(rotation) * echelle * dpr;

        ctx.globalAlpha = alpha;
        ctx.setTransform(c, s, -s, c, x * dpr, y * dpr);
        ctx.drawImage(sprites[p.sprite], -LARGEUR_SPRITE / 2, -HAUTEUR_SPRITE / 2, LARGEUR_SPRITE, HAUTEUR_SPRITE);
      }

      ctx.globalAlpha = 1;
      return actif;
    }

    // Les pétales sont tous posés : le vrai texte apparaît doucement dessous
        function finaliser() {
      termine = true;
      canevas.style.opacity = "0"; // les pétales fondent dans l'écriture
      nom.classList.remove("petales-actifs");
      nom.classList.add("petales-pret");
    }

    function image(maintenant) {
      const T = (maintenant - debut) / 1000;
      if (!termine && T > finDuVol) finaliser();

      const actif = rendre(T);

           if (actif || !termine || souris.actif) {
        requestAnimationFrame(image);
      } else {
        enCours = false; // plus rien ne bouge : on arrête de dessiner (économie de batterie)
      }
    }

    function lancer() {
      preparer();
      debut = performance.now();
      enCours = true;
      requestAnimationFrame(image);
    }

    // La souris repousse les pétales
    if (avecSouris) {
      window.addEventListener(
        "pointermove",
        (evenement) => {
          if (!termine) return;

          const rect = canevas.getBoundingClientRect();
          souris.x = evenement.clientX - rect.left;
          souris.y = evenement.clientY - rect.top;
                    souris.actif =
            zoneNom !== null &&
            souris.x > zoneNom.x0 && souris.x < zoneNom.x1 &&
            souris.y > zoneNom.y0 && souris.y < zoneNom.y1;
          canevas.style.opacity = souris.actif ? "1" : "0"; // les pétales reviennent près de la souris
          if (souris.actif && !enCours) {
            enCours = true;
            requestAnimationFrame(image);
          }
        },
        { passive: true }
      );
    }

    // Si la fenêtre change de taille, on refait le nom tout de suite, sans le vol
    window.addEventListener(
      "resize",
      antiRebond(() => {
        if (particules.length === 0) return;
        preparer();
        finaliser();
        rendre(0);
      }, 300)
    );

    chargerPolices().then(() => {
      quandPret(() => {
        setTimeout(() => {
          try {
            lancer();
          } catch (erreur) {
            console.error("Le nom en pétales n'a pas pu démarrer :", erreur);
            nom.classList.remove("petales-actifs"); // on remet le vrai texte, par sécurité
          }
        }, NOM.ATTENTE_DEPART);
      });
    });
  }

  // =====================================================
  //  6. TA SIGNATURE EN CONSTELLATION (section Contact)
  // =====================================================
  function signatureConstellation() {
    const contact = document.querySelector("#contact .conteneur");
    if (!contact) return;

    const bloc = document.createElement("div");
    bloc.className = "signature";

    const canevas = document.createElement("canvas");
    canevas.className = "signature-etoiles";
    canevas.setAttribute("aria-hidden", "true");

    const legende = document.createElement("p");
    legende.className = "signature-legende";
    legende.textContent = SIGNATURE.LEGENDE;

    bloc.appendChild(canevas);
    bloc.appendChild(legende);
    contact.appendChild(bloc);
    const ctx = canevas.getContext("2d");

    let etoiles = [];
    let liens = [];
    let largeurCss = 0;
    let hauteurCss = 0;
    let dpr = 1;
    let debutRevelation = null;
    let visible = false;
    let enCours = false;

    function construire() {
      largeurCss = Math.max(Math.round(bloc.clientWidth), 280);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      // Le texte : sur une ligne, ou sur deux lignes sur petit écran
      const mots = SIGNATURE.TEXTE.split(" ");
      const lignes =
        largeurCss < 640 && mots.length > 1
          ? [mots.slice(0, -1).join(" "), mots[mots.length - 1]]
          : [SIGNATURE.TEXTE];

      // On calcule la taille des lettres pour que la signature remplisse bien la largeur
      const mesure = document.createElement("canvas").getContext("2d");
      mesure.font = "400 100px 'Pinyon Script', cursive";
      const largeurMax = Math.max(...lignes.map((ligne) => mesure.measureText(ligne).width));
      const taille = Math.min(115, (100 * largeurCss * 0.9) / largeurMax);
      hauteurCss = Math.round(taille * (lignes.length === 1 ? 1.8 : 3.2));

      canevas.width = Math.round(largeurCss * dpr);
      canevas.height = Math.round(hauteurCss * dpr);
      canevas.style.width = largeurCss + "px";
      canevas.style.height = hauteurCss + "px";

      // On écrit la signature (en blanc) sur un canevas invisible
      const dessin = document.createElement("canvas");
      dessin.width = largeurCss;
      dessin.height = hauteurCss;
      const dctx = dessin.getContext("2d", { willReadFrequently: true });
      dctx.fillStyle = "#ffffff";
      dctx.textAlign = "center";
      dctx.textBaseline = "middle";
      dctx.font = "400 " + taille + "px 'Pinyon Script', cursive";
      lignes.forEach((ligne, i) => {
        dctx.fillText(ligne, largeurCss / 2, (hauteurCss * (i + 1)) / (lignes.length + 1));
      });

      const pixels = dctx.getImageData(0, 0, largeurCss, hauteurCss).data;

      // On sème des étoiles le long des traits de l'écriture, à distance régulière les unes des autres
      const espace = Math.max(taille / 10, 6);
      const pasGrille = espace / 2;
      const casiers = new Map(); // pour retrouver vite les étoiles voisines
      etoiles = [];

      for (let y = 0; y < hauteurCss; y += pasGrille) {
        for (let x = 0; x < largeurCss; x += pasGrille) {
          if (pixels[(Math.floor(y) * largeurCss + Math.floor(x)) * 4 + 3] < 140) continue;

          const cx = Math.floor(x / espace);
          const cy = Math.floor(y / espace);
          let tropProche = false;

          for (let dx = -1; dx <= 1 && !tropProche; dx++) {
            for (let dy = -1; dy <= 1 && !tropProche; dy++) {
              const voisines = casiers.get(cx + dx + "," + (cy + dy));
              if (!voisines) continue;

              for (const autre of voisines) {
                const ecartX = autre.x - x;
                const ecartY = autre.y - y;
                if (ecartX * ecartX + ecartY * ecartY < espace * espace) {
                  tropProche = true;
                  break;
                }
              }
            }
          }
          if (tropProche) continue;

          const etoile = {
            x: x,
            y: y,
            taille: aleatoire(1.1, 2.4),
            phase: aleatoire(0, 6.28),
            vitesse: aleatoire(1.4, 3.4),
            brillante: Math.random() < 0.1,
            ordre: x / largeurCss, // les étoiles apparaissent de gauche à droite
            relie: true,
            a: 0,
          };
          etoiles.push(etoile);

          const cle = cx + "," + cy;
          if (!casiers.has(cle)) casiers.set(cle, []);
          casiers.get(cle).push(etoile);
        }
      }

      // On relie chaque étoile à ses deux plus proches voisines
      liens = [];
      const lienMax = espace * 1.85;
      const dejaVus = new Set();

      etoiles.forEach((etoile, i) => {
        const proches = [];

        etoiles.forEach((autre, j) => {
          if (i === j) return;
          const distance = Math.hypot(autre.x - etoile.x, autre.y - etoile.y);
          if (distance <= lienMax) proches.push({ j: j, distance: distance });
        });

        proches.sort((a, b) => a.distance - b.distance);
        proches.slice(0, 2).forEach((voisine) => {
          const cle = i < voisine.j ? i + "-" + voisine.j : voisine.j + "-" + i;
          if (!dejaVus.has(cle)) {
            dejaVus.add(cle);
            liens.push([i, voisine.j]);
          }
        });
      });

      // Quelques étoiles de décor, non reliées
      for (let k = 0; k < 60; k++) {
        etoiles.push({
          x: aleatoire(0, largeurCss),
          y: aleatoire(0, hauteurCss),
          taille: aleatoire(0.7, 1.5),
          phase: aleatoire(0, 6.28),
          vitesse: aleatoire(1.4, 3.4),
          brillante: false,
          ordre: Math.random(),
          relie: false,
          a: 0,
        });
      }
    }

    // Dessine la signature. T = le temps écoulé depuis l'apparition, en secondes.
    function rendre(T) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largeurCss, hauteurCss);

      const avancement = reduireMouvement ? 1 : limiter(T / 3.4);

      etoiles.forEach((etoile) => {
        etoile.a = reduireMouvement ? 1 : limiter((avancement - etoile.ordre * 0.78) / 0.22);
      });

      // Les traits entre les étoiles
      ctx.lineWidth = 0.9;
      liens.forEach((lien) => {
        const premiere = etoiles[lien[0]];
        const seconde = etoiles[lien[1]];
        const a = Math.min(premiere.a, seconde.a);
        if (a <= 0.01) return;

        ctx.strokeStyle = "rgba(255, 214, 228, " + (0.42 * a).toFixed(3) + ")";
        ctx.beginPath();
        ctx.moveTo(premiere.x, premiere.y);
        ctx.lineTo(seconde.x, seconde.y);
        ctx.stroke();
      });

      // Les étoiles, qui scintillent
      etoiles.forEach((etoile) => {
        if (etoile.a <= 0.01) return;

        const scintillement = reduireMouvement ? 1 : 0.72 + 0.28 * Math.sin(T * etoile.vitesse + etoile.phase);
        const alpha = etoile.a * scintillement;
        const rayon = etoile.relie ? etoile.taille : etoile.taille * 0.6;

        if (etoile.brillante) {
          // un halo, et une petite croix de lumière
          ctx.fillStyle = "rgba(255, 230, 240, " + (alpha * 0.16).toFixed(3) + ")";
          ctx.beginPath();
          ctx.arc(etoile.x, etoile.y, rayon * 4, 0, 6.2832);
          ctx.fill();

          ctx.strokeStyle = "rgba(255, 240, 245, " + (alpha * 0.7).toFixed(3) + ")";
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(etoile.x - rayon * 3.2, etoile.y);
          ctx.lineTo(etoile.x + rayon * 3.2, etoile.y);
          ctx.moveTo(etoile.x, etoile.y - rayon * 3.2);
          ctx.lineTo(etoile.x, etoile.y + rayon * 3.2);
          ctx.stroke();
          ctx.lineWidth = 0.9;
        }

        ctx.fillStyle = "rgba(255, 248, 240, " + alpha.toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(etoile.x, etoile.y, rayon, 0, 6.2832);
        ctx.fill();
      });
    }

    function image(maintenant) {
      if (!visible) {
        enCours = false;
        return;
      }
      if (debutRevelation === null) debutRevelation = maintenant;

      rendre((maintenant - debutRevelation) / 1000);
      requestAnimationFrame(image);
    }

    chargerPolices().then(() => {
      construire();

      if (reduireMouvement) {
        rendre(0);
      } else {
        // L'animation ne tourne que quand la signature est à l'écran
        new IntersectionObserver(
          (entrees) => {
            visible = entrees[0].isIntersecting;
            if (visible && !enCours) {
              enCours = true;
              requestAnimationFrame(image);
            }
          },
          { threshold: 0.35 }
        ).observe(bloc);
      }

      window.addEventListener(
        "resize",
        antiRebond(() => {
          construire();
          if (debutRevelation !== null) debutRevelation = performance.now() - 5000; // déjà apparue : on la montre complète
          if (reduireMouvement) rendre(0);
        }, 300)
      );
    });
  }
  // =====================================================
  //  LE CIEL DE JOUR : nuages violets et lueur orangée, avant le coucher du soleil
  // =====================================================
  function cielNuageux() {
    const ciel = document.getElementById("ciel");
    if (!ciel) return;

    const COUVERTURE = 0.38; // plus petit = plus de nuages (essaie 0.3), plus grand = moins (0.45)

    // Une lueur chaude près de l'horizon
    const lueur = document.createElement("div");
    lueur.className = "ciel-lueur";
    ciel.insertBefore(lueur, ciel.firstChild);

    const canevas = document.createElement("canvas");
    canevas.className = "ciel-nuages";
    canevas.setAttribute("aria-hidden", "true");
    ciel.insertBefore(canevas, lueur.nextSibling);
    const ctx = canevas.getContext("2d");

    let derniereLargeur = 0;

    function dessiner() {
      const largeur = window.innerWidth;
      const hauteur = window.innerHeight;
      derniereLargeur = largeur;

      // On dessine en petit (3 fois moins de pixels) : l'agrandissement rend les nuages doux
      const w = Math.ceil(largeur / 3);
      const h = Math.ceil(hauteur / 3);
      const aspect = largeur / hauteur;
      canevas.width = w;
      canevas.height = h;

      // 1. Où sont les nuages : des bandes étirées dans la largeur, absentes près de l'horizon
      const densite = new Float32Array(w * h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = (x / w) * aspect;
          const ny = y / h;
          const forme = fbm(nx * 2.2 + 3, ny * 7.5 + 1);
          const detail = fbm(nx * 7 + 9, ny * 20 + 4);
          const brut = forme * 0.7 + detail * 0.4 - 0.2;
          const masque = lisser(0.92, 0.6, ny) * lisser(0, 0.08, ny);
          densite[y * w + x] = lisser(COUVERTURE, COUVERTURE + 0.34, brut) * masque;
        }
      }

      // 2. La couleur : violet, dessous éclairé en rose-orangé, dessus plus froid
      const image = ctx.createImageData(w, h);
      const pixels = image.data;

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          const d = densite[i];
          if (d < 0.01) continue;

          const dessous = densite[Math.min(h - 1, y + 2) * w + x];
          const dessus = densite[Math.max(0, y - 2) * w + x];
          const bordBas = limiter((d - dessous) * 3.5); // le dessous du nuage, éclairé par l'horizon
          const bordHaut = limiter((d - dessus) * 2.5); // le dessus, éclairé par le ciel

          let rouge = 138 - 40 * d;
          let vert = 105 - 30 * d;
          let bleu = 178 - 25 * d;

          rouge += (195 - rouge) * bordHaut;
          vert += (172 - vert) * bordHaut;
          bleu += (238 - bleu) * bordHaut;

          rouge += (255 - rouge) * bordBas;
          vert += (165 - vert) * bordBas;
          bleu += (138 - bleu) * bordBas;

          const p = i * 4;
          pixels[p] = rouge;
          pixels[p + 1] = vert;
          pixels[p + 2] = bleu;
          pixels[p + 3] = d * 215;
        }
      }

      ctx.putImageData(image, 0, 0);
    }

    dessiner();

    window.addEventListener(
      "resize",
      antiRebond(() => {
        if (Math.abs(window.innerWidth - derniereLargeur) >= 2) dessiner();
      }, 300)
    );
  }
  // =====================================================
  //  7. ON LANCE TOUT (si une partie a un souci, les autres continuent)
  // =====================================================
    [cielNuageux, cielEtoile, etoilesFilantes, nomEnPetales, signatureConstellation].forEach((fonction) => {
    try {
      fonction();
    } catch (erreur) {
      console.error("Un effet n'a pas pu démarrer :", erreur);
    }
  });
})();