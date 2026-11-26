// connexion.js - formulaire de connexion : POST /api/auth/login
// Si les identifiants sont bons, le serveur répond avec un jeton (JWT) que l'on garde (auth.js),
// puis on emmène la personne là où elle voulait aller.

document.addEventListener('DOMContentLoaded', function () {
    // « ?redirect=admin.html » : page à ouvrir après la connexion.
    // On n'accepte qu'un simple nom de page du site (sinon, un lien piégé pourrait nous envoyer ailleurs).
    var demande = new URLSearchParams(window.location.search).get('redirect');
    var destination = /^[a-z-]+\.html$/.test(demande || '') ? demande : 'programmes.html';

    PW.initFormulaire(document.getElementById('formulaire-connexion'), {
        url: PW_AUTH.urlApi('/api/auth/login'),
        inclureMotDePasse: true,
        succes: 'Connexion réussie.',
        apres: function (corps) {
            PW_AUTH.ouvrirSession(corps.data);
            window.setTimeout(function () { window.location.href = destination; }, 800);
        }
    });
});
