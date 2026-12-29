// validators.js - règles de validation des données reçues.
//
// IMPORTANT : le navigateur valide déjà le formulaire (assets/js/validation.js),
// mais le serveur ne doit JAMAIS faire confiance au navigateur : n'importe qui peut
// envoyer une requête sans passer par le formulaire. On revérifie donc tout ici,
// avec les mêmes expressions régulières que côté frontend.

const REGEX_NOM = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]{1,49}$/;
const REGEX_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const EMAIL_MAX = 254;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1000;
const SUJETS = ['programme', 'tarif', 'autre'];

/** Retire les caractères de contrôle invisibles (sauf retour à la ligne et tabulation). */
function nettoyer(texte) {
    return texte
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .trim();
}

/**
 * Valide les données du formulaire de contact.
 * @param {object} donnees  corps de la requête (déjà transformé en objet)
 * @returns {{ valide: boolean, erreurs: object, valeurs: object }}
 *   erreurs : un message par champ invalide ; valeurs : données nettoyées, prêtes à être stockées
 */
function validerContact(donnees) {
    const erreurs = {};
    const valeurs = {};

    // --- nom ---
    if (typeof donnees.nom !== 'string' || nettoyer(donnees.nom) === '') {
        erreurs.nom = 'Le nom est obligatoire.';
    } else {
        valeurs.nom = nettoyer(donnees.nom);
        if (!REGEX_NOM.test(valeurs.nom)) {
            erreurs.nom = 'Entre 2 et 50 lettres (espaces, apostrophes et tirets autorisés).';
        }
    }

    // --- email ---
    if (typeof donnees.email !== 'string' || nettoyer(donnees.email) === '') {
        erreurs.email = "L'adresse email est obligatoire.";
    } else {
        valeurs.email = nettoyer(donnees.email).toLowerCase();
        if (valeurs.email.length > EMAIL_MAX || !REGEX_EMAIL.test(valeurs.email)) {
            erreurs.email = 'Adresse email invalide (exemple : nom@exemple.com).';
        }
    }

    // --- message ---
    if (typeof donnees.message !== 'string' || nettoyer(donnees.message) === '') {
        erreurs.message = 'Le message est obligatoire.';
    } else {
        valeurs.message = nettoyer(donnees.message);
        if (valeurs.message.length < MESSAGE_MIN || valeurs.message.length > MESSAGE_MAX) {
            erreurs.message = `Le message doit contenir entre ${MESSAGE_MIN} et ${MESSAGE_MAX} caractères.`;
        }
    }

    // --- sujet (facultatif : "autre" par défaut) ---
    if (donnees.sujet === undefined || donnees.sujet === null || donnees.sujet === '') {
        valeurs.sujet = 'autre';
    } else if (typeof donnees.sujet !== 'string' || !SUJETS.includes(donnees.sujet)) {
        erreurs.sujet = `Sujet invalide (valeurs acceptées : ${SUJETS.join(', ')}).`;
    } else {
        valeurs.sujet = donnees.sujet;
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}



// ------------------------------------------------------------------
// Authentification
// ------------------------------------------------------------------

// Au moins 8 caractères, avec au moins une lettre et un chiffre.
const REGEX_MOTDEPASSE = /^(?=.*[A-Za-zÀ-ÖØ-öø-ÿ])(?=.*\d).{8,64}$/;
const MOTDEPASSE_OCTETS_MAX = 72; // bcrypt ne lit que les 72 premiers octets d'un mot de passe
const REGEX_CODE = /^[a-z_]{1,50}$/;

function validerEmail(brut, erreurs, valeurs) {
    if (typeof brut !== 'string' || nettoyer(brut) === '') {
        erreurs.email = "L'adresse email est obligatoire.";
        return;
    }
    valeurs.email = nettoyer(brut).toLowerCase();
    if (valeurs.email.length > EMAIL_MAX || !REGEX_EMAIL.test(valeurs.email)) {
        erreurs.email = 'Adresse email invalide (exemple : nom@exemple.com).';
    }
}

/**
 * Valide une inscription. Seuls prenom, email, motdepasse et objectif sont lus :
 * tout le reste (ex. un faux champ « role: admin ») est ignoré.
 */
function validerInscription(donnees) {
    const erreurs = {};
    const valeurs = {};

    if (typeof donnees.prenom !== 'string' || nettoyer(donnees.prenom) === '') {
        erreurs.prenom = 'Le prénom est obligatoire.';
    } else {
        valeurs.prenom = nettoyer(donnees.prenom);
        if (!REGEX_NOM.test(valeurs.prenom)) {
            erreurs.prenom = 'Entre 2 et 50 lettres (espaces, apostrophes et tirets autorisés).';
        }
    }

    validerEmail(donnees.email, erreurs, valeurs);

    // Le mot de passe n'est PAS nettoyé ni coupé : un espace peut en faire partie.
    if (typeof donnees.motdepasse !== 'string' || donnees.motdepasse === '') {
        erreurs.motdepasse = 'Le mot de passe est obligatoire.';
    } else if (!REGEX_MOTDEPASSE.test(donnees.motdepasse)) {
        erreurs.motdepasse = 'Entre 8 et 64 caractères, avec au moins une lettre et un chiffre.';
    } else if (Buffer.byteLength(donnees.motdepasse, 'utf8') > MOTDEPASSE_OCTETS_MAX) {
        erreurs.motdepasse = 'Mot de passe trop long (évite les caractères spéciaux en grand nombre).';
    } else {
        valeurs.motdepasse = donnees.motdepasse;
    }

    // Objectif facultatif (code du quiz, ex. "perte_de_poids"). Son existence est vérifiée dans la base.
    if (donnees.objectif !== undefined && donnees.objectif !== null && donnees.objectif !== '') {
        if (typeof donnees.objectif !== 'string' || !REGEX_CODE.test(donnees.objectif)) {
            erreurs.objectif = 'Objectif invalide.';
        } else {
            valeurs.objectif = donnees.objectif;
        }
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

/** Valide une connexion : on vérifie seulement la forme, pas les règles de création du mot de passe. */
function validerConnexion(donnees) {
    const erreurs = {};
    const valeurs = {};

    validerEmail(donnees.email, erreurs, valeurs);

    if (typeof donnees.motdepasse !== 'string' || donnees.motdepasse === '') {
        erreurs.motdepasse = 'Le mot de passe est obligatoire.';
    } else {
        valeurs.motdepasse = donnees.motdepasse;
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// ------------------------------------------------------------------
// Programmes
// ------------------------------------------------------------------

const NIVEAUX = ['debutant', 'intermediaire', 'avance'];
const REGEX_TITRE = /^[\p{L}\p{N}][\p{L}\p{N} '’&\/,.:()+-]{2,99}$/u;
// Nom de fichier simple (pas de dossier, pas de « .. ») : l'image doit déjà être dans assets/images/.
const REGEX_IMAGE = /^[A-Za-z0-9_-]{1,60}\.(jpg|jpeg|png|webp)$/;
const DESCRIPTION_MIN = 10, DESCRIPTION_MAX = 300;
const CONTENU_MIN = 20, CONTENU_MAX = 3000;

/** Transforme un titre en adresse lisible : « Prise de masse » -> « prise-de-masse ». */
function creerSlug(titre) {
    return titre
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // retire les accents
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)
        .replace(/-+$/g, '');
}

function validerTexte(donnees, champ, libelle, min, max, erreurs, valeurs) {
    if (typeof donnees[champ] !== 'string' || nettoyer(donnees[champ]) === '') {
        erreurs[champ] = `${libelle} est obligatoire.`;
        return;
    }
    valeurs[champ] = nettoyer(donnees[champ]);
    if (valeurs[champ].length < min || valeurs[champ].length > max) {
        erreurs[champ] = `${libelle} doit contenir entre ${min} et ${max} caractères.`;
    }
}

/** Valide l'ajout d'un programme par l'administrateur. */
function validerProgramme(donnees) {
    const erreurs = {};
    const valeurs = {};

    if (typeof donnees.titre !== 'string' || nettoyer(donnees.titre) === '') {
        erreurs.titre = 'Le titre est obligatoire.';
    } else {
        valeurs.titre = nettoyer(donnees.titre);
        if (!REGEX_TITRE.test(valeurs.titre) || creerSlug(valeurs.titre) === '') {
            erreurs.titre = 'Entre 3 et 100 caractères (lettres, chiffres, espaces et ponctuation simple).';
        }
    }

    validerTexte(donnees, 'description', 'La description', DESCRIPTION_MIN, DESCRIPTION_MAX, erreurs, valeurs);
    validerTexte(donnees, 'contenu', 'Le contenu détaillé', CONTENU_MIN, CONTENU_MAX, erreurs, valeurs);

    if (typeof donnees.image !== 'string' || !REGEX_IMAGE.test(donnees.image)) {
        erreurs.image = 'Nom de fichier image invalide (exemple : volume.jpg).';
    } else {
        valeurs.image = donnees.image;
    }

    // La durée peut arriver en nombre (12) ou en texte ("12") : on accepte les deux.
    const duree = typeof donnees.duree_semaines === 'string' && /^\d{1,2}$/.test(donnees.duree_semaines)
        ? Number(donnees.duree_semaines)
        : donnees.duree_semaines;
    if (!Number.isInteger(duree) || duree < 1 || duree > 52) {
        erreurs.duree_semaines = 'La durée doit être un nombre entier de semaines entre 1 et 52.';
    } else {
        valeurs.duree_semaines = duree;
    }

    if (!NIVEAUX.includes(donnees.niveau)) {
        erreurs.niveau = `Niveau invalide (valeurs acceptées : ${NIVEAUX.join(', ')}).`;
    } else {
        valeurs.niveau = donnees.niveau;
    }

    if (typeof donnees.objectif !== 'string' || !REGEX_CODE.test(donnees.objectif)) {
        erreurs.objectif = "L'objectif est obligatoire.";
    } else {
        valeurs.objectif = donnees.objectif;
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// ------------------------------------------------------------------
// Gestion des utilisateurs par l'administrateur
// ------------------------------------------------------------------

const ROLES = ['client', 'admin'];

/**
 * Valide la création ou la modification d'un compte par un administrateur.
 * @param {object} donnees
 * @param {{creation: boolean}} options  à la création le mot de passe est obligatoire ;
 *   à la modification il est facultatif (vide = on garde l'ancien).
 */
function validerUtilisateurAdmin(donnees, { creation }) {
    const erreurs = {};
    const valeurs = {};

    if (typeof donnees.prenom !== 'string' || nettoyer(donnees.prenom) === '') {
        erreurs.prenom = 'Le prénom est obligatoire.';
    } else {
        valeurs.prenom = nettoyer(donnees.prenom);
        if (!REGEX_NOM.test(valeurs.prenom)) {
            erreurs.prenom = 'Entre 2 et 50 lettres (espaces, apostrophes et tirets autorisés).';
        }
    }

    validerEmail(donnees.email, erreurs, valeurs);

    if (!ROLES.includes(donnees.role)) {
        erreurs.role = `Rôle invalide (valeurs acceptées : ${ROLES.join(', ')}).`;
    } else {
        valeurs.role = donnees.role;
    }

    const mdp = donnees.motdepasse;
    if (mdp === undefined || mdp === null || mdp === '') {
        if (creation) erreurs.motdepasse = 'Le mot de passe est obligatoire.';
    } else if (typeof mdp !== 'string' || !REGEX_MOTDEPASSE.test(mdp)) {
        erreurs.motdepasse = 'Entre 8 et 64 caractères, avec au moins une lettre et un chiffre.';
    } else if (Buffer.byteLength(mdp, 'utf8') > MOTDEPASSE_OCTETS_MAX) {
        erreurs.motdepasse = 'Mot de passe trop long (évite les caractères spéciaux en grand nombre).';
    } else {
        valeurs.motdepasse = mdp;
    }

    if (donnees.objectif !== undefined && donnees.objectif !== null && donnees.objectif !== '') {
        if (typeof donnees.objectif !== 'string' || !REGEX_CODE.test(donnees.objectif)) {
            erreurs.objectif = 'Objectif invalide.';
        } else {
            valeurs.objectif = donnees.objectif;
        }
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

// ------------------------------------------------------------------
// Vidéos YouTube
// ------------------------------------------------------------------

const REGEX_YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const HOTES_YOUTUBE = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'];
const VIDEO_TITRE_MIN = 3, VIDEO_TITRE_MAX = 100, VIDEO_DESCRIPTION_MAX = 300;

/**
 * Trouve l'identifiant d'une vidéo YouTube à partir de ce que la personne a collé :
 * soit l'identifiant seul (11 caractères), soit une adresse YouTube
 * (watch?v=..., youtu.be/..., /embed/..., /shorts/...).
 * Retourne l'identifiant, ou null si ce n'est pas une vidéo YouTube reconnue.
 */
function extraireYoutubeId(entree) {
    if (typeof entree !== 'string') return null;
    const texte = nettoyer(entree);
    if (REGEX_YOUTUBE_ID.test(texte)) return texte;

    let adresse;
    try {
        adresse = new URL(texte);
    } catch {
        return null;
    }
    if (adresse.protocol !== 'https:' && adresse.protocol !== 'http:') return null;
    const hote = adresse.hostname.toLowerCase();

    let candidat = null;
    if (hote === 'youtu.be' || hote === 'www.youtu.be') {
        candidat = adresse.pathname.split('/')[1];
    } else if (HOTES_YOUTUBE.includes(hote)) {
        const morceaux = adresse.pathname.split('/').filter(Boolean);
        if (morceaux[0] === 'watch') candidat = adresse.searchParams.get('v');
        else if (['embed', 'shorts', 'live', 'v'].includes(morceaux[0])) candidat = morceaux[1];
    }
    return candidat && REGEX_YOUTUBE_ID.test(candidat) ? candidat : null;
}

/** Valide l'ajout ou la modification d'une vidéo (champs : titre, description, url). */
function validerVideo(donnees) {
    const erreurs = {};
    const valeurs = {};

    if (typeof donnees.titre !== 'string' || nettoyer(donnees.titre) === '') {
        erreurs.titre = 'Le titre est obligatoire.';
    } else {
        valeurs.titre = nettoyer(donnees.titre);
        if (valeurs.titre.length < VIDEO_TITRE_MIN || valeurs.titre.length > VIDEO_TITRE_MAX) {
            erreurs.titre = `Le titre doit contenir entre ${VIDEO_TITRE_MIN} et ${VIDEO_TITRE_MAX} caractères.`;
        }
    }

    if (donnees.description === undefined || donnees.description === null) {
        valeurs.description = '';
    } else if (typeof donnees.description !== 'string') {
        erreurs.description = 'La description doit être un texte.';
    } else {
        valeurs.description = nettoyer(donnees.description);
        if (valeurs.description.length > VIDEO_DESCRIPTION_MAX) {
            erreurs.description = `La description ne doit pas dépasser ${VIDEO_DESCRIPTION_MAX} caractères.`;
        }
    }

    if (typeof donnees.url !== 'string' || nettoyer(donnees.url) === '') {
        erreurs.url = "L'adresse de la vidéo YouTube est obligatoire.";
    } else {
        const id = extraireYoutubeId(donnees.url);
        if (!id) erreurs.url = 'Adresse YouTube non reconnue (exemple : https://www.youtube.com/watch?v=aqz-KE-bpKQ).';
        else valeurs.youtube_id = id;
    }

    return { valide: Object.keys(erreurs).length === 0, erreurs, valeurs };
}

module.exports = {
    validerContact, validerInscription, validerConnexion, validerProgramme, creerSlug,
    validerUtilisateurAdmin, validerVideo, extraireYoutubeId, ROLES,
    SUJETS, NIVEAUX, MESSAGE_MIN, MESSAGE_MAX,
};
