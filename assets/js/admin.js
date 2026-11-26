// admin.js - page réservée à l'administrateur : ajout d'un programme.
//
// Deux protections :
//   1) ICI (confort) : si tu n'es pas connecté ou pas admin, on ne montre pas le formulaire.
//   2) DANS LE SERVEUR (la vraie sécurité) : POST /api/programmes refuse (401 / 403) tout ce qui
//      n'est pas un administrateur, même si quelqu'un contourne cette page.

document.addEventListener('DOMContentLoaded', function () {
    var chargement = document.getElementById('admin-chargement');
    var refus = document.getElementById('admin-refus');
    var contenu = document.getElementById('admin-contenu');
    var formulaire = document.getElementById('formulaire-programme');
    var liste = document.getElementById('liste-admin');

    function montrerRefus() {
        chargement.hidden = true;
        refus.hidden = false;
    }

    function chargerObjectifs() {
        var select = document.getElementById('champ-objectif');
        PW_AUTH.appeler('/api/objectifs').then(function (r) {
            if (!r.ok || !r.corps) { return; } // sinon : on garde les choix écrits dans le HTML
            var courant = select.value;
            select.textContent = '';
            select.appendChild(new Option('Choisir un objectif', ''));
            r.corps.data.objectifs.forEach(function (o) {
                select.appendChild(new Option(o.libelle, o.code));
            });
            select.value = courant;
        }).catch(function () { /* serveur injoignable : choix du HTML conservés */ });
    }

    function chargerListe() {
        PW_AUTH.appeler('/api/programmes').then(function (r) {
            if (!r.ok || !r.corps) { throw new Error('reponse'); }
            liste.textContent = '';
            r.corps.data.programmes.forEach(function (p) {
                var li = document.createElement('li');
                var lien = document.createElement('a');
                lien.href = 'programme.html?slug=' + encodeURIComponent(p.slug);
                lien.textContent = p.titre;
                li.appendChild(lien);
                li.appendChild(document.createTextNode(' — ' + PW_PROGRAMMES.resume(p)));
                liste.appendChild(li);
            });
        }).catch(function () {
            liste.textContent = 'Liste indisponible pour le moment.';
        });
    }

    function initialiser() {
        chargerObjectifs();
        chargerListe();

        PW.initFormulaire(formulaire, {
            url: PW_AUTH.urlApi('/api/programmes'),
            jeton: 'obligatoire',
            succes: 'Programme ajouté.',
            // Le serveur attend un nombre pour la durée ; un champ de formulaire donne du texte.
            transformer: function (donnees) {
                if (/^\d{1,2}$/.test(donnees.duree_semaines)) {
                    donnees.duree_semaines = Number(donnees.duree_semaines);
                }
                return donnees;
            },
            apres: chargerListe,
            surEchec: function (resultat) {
                // Session expirée ou plus administrateur : on repart de zéro.
                if (resultat.status === 401) {
                    PW_AUTH.deconnecter();
                    window.setTimeout(function () { window.location.href = 'connexion.html?redirect=admin.html'; }, 1500);
                }
            }
        });
    }

    PW_AUTH.verifierSession().then(function (utilisateur) {
        if (!utilisateur) {
            window.location.href = 'connexion.html?redirect=admin.html';
            return;
        }
        if (utilisateur.role !== 'admin') {
            montrerRefus();
            return;
        }
        chargement.hidden = true;
        contenu.hidden = false;
        initialiser();
    });
});
