// admin.js - tableau de bord administrateur : 3 onglets (Programmes, Utilisateurs, Vidéos).
// Chaque onglet a le même fonctionnement :
//   - un tableau (CONSULTER) avec, sur chaque ligne, un bouton « Modifier » et un bouton « Supprimer » ;
//   - un formulaire sous le tableau : sert à AJOUTER, ou à MODIFIER après un clic sur « Modifier ».
//
// Pour ne pas écrire trois fois la même chose, la fonction creerGestion() construit un onglet complet
// à partir d'une « fiche de réglages » (adresse de l'API, colonnes du tableau, champs du formulaire...).
//
// Deux protections :
//   1) ICI (confort) : si tu n'es pas connecté ou pas admin, on ne montre pas le tableau de bord.
//   2) DANS LE SERVEUR (la vraie sécurité) : toutes les routes d'écriture refusent (401 / 403)
//      tout ce qui n'est pas un administrateur, même si quelqu'un contourne cette page.

document.addEventListener('DOMContentLoaded', function () {
    'use strict';

    var message = document.getElementById('admin-message');
    var utilisateurConnecte = null;

    // ------------------------------------------------------------------
    // Petits outils
    // ------------------------------------------------------------------

    /** Affiche un message en haut du tableau de bord (lu à voix haute par les lecteurs d'écran). */
    function annoncer(texte, estErreur) {
        message.textContent = texte;
        message.className = 'message-admin' + (texte ? (estErreur ? ' erreur' : ' succes') : '');
    }

    function formaterDate(iso) {
        var date = new Date(iso);
        return isNaN(date) ? '' : date.toLocaleDateString('fr-FR');
    }

    function cellule(contenu) {
        var td = document.createElement('td');
        if (contenu instanceof Node) { td.appendChild(contenu); } else { td.textContent = contenu; }
        return td;
    }

    function bouton(texte, libelleAccessible, classe, action) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-sm ' + classe;
        b.textContent = texte;
        b.setAttribute('aria-label', libelleAccessible);
        b.addEventListener('click', action);
        return b;
    }

    /** Remplit les champs d'un formulaire : valeurs = { nomDuChamp: valeur }. */
    function remplir(form, valeurs) {
        Object.keys(valeurs).forEach(function (nom) {
            if (form.elements[nom]) { form.elements[nom].value = valeurs[nom]; }
        });
    }

    /** Efface les messages d'erreur d'un formulaire. */
    function effacerErreurs(form) {
        Array.prototype.forEach.call(form.querySelectorAll('.champ-erreur'), function (z) { z.textContent = ''; });
        Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (c) { c.removeAttribute('aria-invalid'); });
        var statut = form.querySelector('.statut-formulaire');
        if (statut) { statut.textContent = ''; statut.className = 'statut-formulaire'; }
    }

    /** Réponse 401 : la session est terminée, on repart sur la page de connexion. */
    function sessionTerminee() {
        PW_AUTH.deconnecter();
        annoncer('Ta session a expiré. Reconnexion…', true);
        window.setTimeout(function () { window.location.href = 'connexion.html?redirect=admin.html'; }, 1500);
    }

    // ------------------------------------------------------------------
    // Un onglet complet : tableau + formulaire ajouter / modifier + suppression
    // ------------------------------------------------------------------

    /**
     * @param {object} r  réglages de l'onglet :
     *   collection    adresse de l'API (ex. '/api/programmes')
     *   corps         <tbody> du tableau            formulaire   <form> de l'onglet
     *   titreForm     élément qui affiche « Ajouter… » / « Modifier… »
     *   libelles      { ajouter, modifier, bouton, boutonModifier, supprime, vide } (textes)
     *   extraireListe(donnees) -> tableau d'éléments reçus de l'API
     *   nom(element)  texte qui désigne l'élément (pour les messages et la confirmation)
     *   cellules(element) -> tableau de cellules (texte ou nœud) ; les boutons sont ajoutés à la fin
     *   charger(element) -> promesse des valeurs à mettre dans le formulaire (modification)
     *   transformer(donnees) facultatif : ajuste les données avant l'envoi
     *   surMode(enModification) facultatif : adapte le formulaire (ex. mot de passe facultatif)
     *   peutSupprimer(element) facultatif : false => bouton désactivé
     */
    function creerGestion(r) {
        var idEnModification = null;
        var boutonValider = r.formulaire.querySelector('.bouton-valider');
        var boutonAnnuler = r.formulaire.querySelector('.bouton-annuler');

        function passerEnModeAjout() {
            idEnModification = null;
            r.titreForm.textContent = r.libelles.ajouter;
            boutonValider.textContent = r.libelles.bouton;
            boutonAnnuler.hidden = true;
            if (r.surMode) { r.surMode(false); }
        }

        function passerEnModeModification(element, valeurs) {
            idEnModification = element.id;
            effacerErreurs(r.formulaire);
            remplir(r.formulaire, valeurs);
            r.titreForm.textContent = r.libelles.modifier + ' : ' + r.nom(element);
            boutonValider.textContent = r.libelles.boutonModifier;
            boutonAnnuler.hidden = false;
            if (r.surMode) { r.surMode(true); }
            r.formulaire.scrollIntoView({ block: 'center' });
            r.formulaire.querySelector('input, textarea, select').focus();
        }

        function charger() {
            return PW_AUTH.appeler(r.collection, { jeton: true }).then(function (reponse) {
                if (reponse.status === 401) { sessionTerminee(); return; }
                if (!reponse.ok || !reponse.corps) { throw new Error('reponse'); }
                var elements = r.extraireListe(reponse.corps.data);
                r.corps.textContent = '';
                if (elements.length === 0) {
                    var tr = document.createElement('tr');
                    var td = cellule(r.libelles.vide);
                    td.colSpan = 10;
                    tr.appendChild(td);
                    r.corps.appendChild(tr);
                    return;
                }
                elements.forEach(function (element) { r.corps.appendChild(creerLigne(element)); });
            }).catch(function () {
                r.corps.textContent = '';
                var tr = document.createElement('tr');
                var td = cellule('Liste indisponible pour le moment (le serveur ne répond pas).');
                td.colSpan = 10;
                tr.appendChild(td);
                r.corps.appendChild(tr);
            });
        }

        function creerLigne(element) {
            var tr = document.createElement('tr');
            r.cellules(element).forEach(function (contenu) { tr.appendChild(cellule(contenu)); });

            var actions = document.createElement('div');
            actions.className = 'actions-ligne';
            var nom = r.nom(element);
            actions.appendChild(bouton('Modifier', 'Modifier ' + nom, 'btn-outline-light', function () { modifier(element); }));
            var supprimerBtn = bouton('Supprimer', 'Supprimer ' + nom, 'btn-outline-danger', function () { supprimer(element); });
            if (r.peutSupprimer && !r.peutSupprimer(element)) {
                supprimerBtn.disabled = true;
                supprimerBtn.title = 'Tu ne peux pas supprimer ton propre compte.';
            }
            actions.appendChild(supprimerBtn);
            tr.appendChild(cellule(actions));
            return tr;
        }

        function modifier(element) {
            annoncer('', false);
            r.charger(element).then(function (valeurs) {
                passerEnModeModification(element, valeurs);
            }).catch(function () {
                annoncer('Impossible de charger « ' + r.nom(element) + ' » pour le moment.', true);
            });
        }

        function supprimer(element) {
            var nom = r.nom(element);
            if (!window.confirm('Supprimer « ' + nom + ' » ? Cette action est définitive.')) { return; }
            PW_AUTH.appeler(r.collection + '/' + element.id, { methode: 'DELETE', jeton: true }).then(function (reponse) {
                if (reponse.status === 401) { sessionTerminee(); return; }
                if (!reponse.ok) {
                    annoncer((reponse.corps && reponse.corps.message) || 'Suppression impossible.', true);
                    return;
                }
                annoncer('« ' + nom + ' » ' + r.libelles.supprime, false);
                if (idEnModification === element.id) { r.formulaire.reset(); effacerErreurs(r.formulaire); passerEnModeAjout(); }
                return charger();
            }).catch(function () {
                annoncer('Impossible de joindre le serveur. Réessaie dans un instant.', true);
            });
        }

        // Formulaire : même validation + même envoi que partout (validation.js), avec la bonne adresse et la bonne méthode.
        PW.initFormulaire(r.formulaire, {
            url: function () { return PW_AUTH.urlApi(r.collection + (idEnModification ? '/' + idEnModification : '')); },
            methode: function () { return idEnModification ? 'PUT' : 'POST'; },
            inclureMotDePasse: Boolean(r.motDePasse),
            jeton: 'obligatoire',
            succes: 'Enregistré.',
            transformer: r.transformer,
            apres: function () {
                passerEnModeAjout();
                charger();
            },
            surEchec: function (resultat) { if (resultat.status === 401) { sessionTerminee(); } }
        });

        boutonAnnuler.addEventListener('click', function () {
            r.formulaire.reset();
            effacerErreurs(r.formulaire);
            passerEnModeAjout();
        });

        passerEnModeAjout();
        return { charger: charger };
    }

    // ------------------------------------------------------------------
    // Onglet « Programmes »
    // ------------------------------------------------------------------
    function niveauEnTexte(code) { return PW_PROGRAMMES.libelleNiveau(code); }

    function gestionProgrammes() {
        return creerGestion({
            collection: '/api/programmes',
            corps: document.getElementById('tableau-programmes'),
            formulaire: document.getElementById('formulaire-programme'),
            titreForm: document.getElementById('titre-formulaire-programme'),
            libelles: {
                ajouter: 'Ajouter un programme', modifier: 'Modifier le programme',
                bouton: 'Ajouter le programme', boutonModifier: 'Enregistrer les modifications',
                supprime: 'a été supprimé.', vide: 'Aucun programme pour le moment.'
            },
            extraireListe: function (donnees) { return donnees.programmes; },
            nom: function (p) { return p.titre; },
            cellules: function (p) {
                var lien = document.createElement('a');
                lien.href = 'programme.html?slug=' + encodeURIComponent(p.slug);
                lien.textContent = p.titre;
                return [lien, p.objectif.libelle, niveauEnTexte(p.niveau), p.duree_semaines + ' sem.'];
            },
            // La liste ne contient pas le texte détaillé : on va le chercher pour pré-remplir le formulaire.
            charger: function (p) {
                return PW_AUTH.appeler('/api/programmes/' + p.id).then(function (reponse) {
                    if (!reponse.ok || !reponse.corps) { throw new Error('reponse'); }
                    var d = reponse.corps.data.programme;
                    return {
                        titre: d.titre, description: d.description, contenu: d.contenu, image: d.image,
                        duree_semaines: d.duree_semaines, niveau: d.niveau, objectif: d.objectif.code
                    };
                });
            },
            // Le serveur attend un nombre pour la durée ; un champ de formulaire donne du texte.
            transformer: function (donnees) {
                if (/^\d{1,2}$/.test(donnees.duree_semaines)) { donnees.duree_semaines = Number(donnees.duree_semaines); }
                return donnees;
            }
        });
    }

    // ------------------------------------------------------------------
    // Onglet « Utilisateurs »
    // ------------------------------------------------------------------
    function gestionUtilisateurs() {
        var champMotDePasse = document.getElementById('champ-utilisateur-motdepasse');
        var aide = document.getElementById('aide-motdepasse');
        return creerGestion({
            collection: '/api/admin/utilisateurs',
            corps: document.getElementById('tableau-utilisateurs'),
            formulaire: document.getElementById('formulaire-utilisateur'),
            titreForm: document.getElementById('titre-formulaire-utilisateur'),
            motDePasse: true,
            libelles: {
                ajouter: 'Ajouter un utilisateur', modifier: "Modifier l'utilisateur",
                bouton: "Ajouter l'utilisateur", boutonModifier: 'Enregistrer les modifications',
                supprime: 'a été supprimé.', vide: 'Aucun utilisateur.'
            },
            extraireListe: function (donnees) { return donnees.utilisateurs; },
            nom: function (u) { return u.prenom + ' (' + u.email + ')'; },
            cellules: function (u) {
                return [u.prenom, u.email, u.role === 'admin' ? 'Administrateur' : 'Client',
                        u.objectif ? u.objectif.libelle : '—', formaterDate(u.created_at)];
            },
            peutSupprimer: function (u) { return !utilisateurConnecte || u.id !== utilisateurConnecte.id; },
            // Pas besoin d'un 2e appel : la liste contient déjà tout ce que le formulaire demande.
            charger: function (u) {
                return Promise.resolve({
                    prenom: u.prenom, email: u.email, role: u.role,
                    objectif: u.objectif ? u.objectif.code : '', motdepasse: ''
                });
            },
            // À la modification, le mot de passe devient facultatif : vide = on garde l'ancien.
            surMode: function (enModification) {
                champMotDePasse.required = !enModification;
                aide.textContent = enModification
                    ? '(laisser vide pour ne pas le changer)'
                    : '(8 caractères minimum, avec une lettre et un chiffre)';
            }
        });
    }

    // ------------------------------------------------------------------
    // Onglet « Vidéos »
    // ------------------------------------------------------------------
    function gestionVideos() {
        return creerGestion({
            collection: '/api/videos',
            corps: document.getElementById('tableau-videos'),
            formulaire: document.getElementById('formulaire-video'),
            titreForm: document.getElementById('titre-formulaire-video'),
            libelles: {
                ajouter: 'Ajouter une vidéo', modifier: 'Modifier la vidéo',
                bouton: 'Ajouter la vidéo', boutonModifier: 'Enregistrer les modifications',
                supprime: 'a été supprimée.', vide: 'Aucune vidéo pour le moment.'
            },
            extraireListe: function (donnees) { return donnees.videos; },
            nom: function (v) { return v.titre; },
            cellules: function (v) {
                var adresse = PW_VIDEOS.adresseYoutube(v.youtube_id);
                var lien = document.createElement('a');
                lien.textContent = v.youtube_id;
                if (adresse) { lien.href = adresse; lien.target = '_blank'; lien.rel = 'noopener noreferrer'; }
                return [v.titre, lien, v.description || '—'];
            },
            charger: function (v) {
                return Promise.resolve({
                    titre: v.titre, description: v.description,
                    url: PW_VIDEOS.adresseYoutube(v.youtube_id) || v.youtube_id
                });
            }
        });
    }

    // ------------------------------------------------------------------
    // Démarrage : on vérifie la session, puis on affiche le tableau de bord
    // ------------------------------------------------------------------
    // Les objectifs du menu déroulant viennent de la base (si l'API ne répond pas, on garde ceux du HTML).
    function chargerObjectifs() {
        PW_AUTH.appeler('/api/objectifs').then(function (r) {
            if (!r.ok || !r.corps) { return; }
            Array.prototype.forEach.call(document.querySelectorAll('.selecteur-objectifs'), function (select) {
                var vide = select.options[0];
                select.textContent = '';
                select.appendChild(vide);
                r.corps.data.objectifs.forEach(function (o) { select.appendChild(new Option(o.libelle, o.code)); });
            });
        }).catch(function () { /* serveur injoignable : choix du HTML conservés */ });
    }

    var chargement = document.getElementById('admin-chargement');
    PW_AUTH.verifierSession().then(function (utilisateur) {
        if (!utilisateur) {
            window.location.href = 'connexion.html?redirect=admin.html';
            return;
        }
        if (utilisateur.role !== 'admin') {
            chargement.hidden = true;
            document.getElementById('admin-refus').hidden = false;
            return;
        }
        utilisateurConnecte = utilisateur;
        chargement.hidden = true;
        document.getElementById('admin-contenu').hidden = false;

        chargerObjectifs();
        gestionProgrammes().charger();
        gestionUtilisateurs().charger();
        gestionVideos().charger();
    });
});
