// server.js - point d'entrée : démarre le serveur.
//   npm start      (ou)      node src/server.js

const config = require('./config');
const { createServer } = require('./app');
const { getDb, fermer } = require('./db/database');

getDb(); // ouvre la base (et crée les tables) dès le démarrage : si ça échoue, on le voit tout de suite

const serveur = createServer();

serveur.listen(config.port, () => {
    console.log(`Serveur démarré sur http://localhost:${config.port}`);
    if (config.serveFrontend) console.log('  Le site est disponible à cette adresse.');
    console.log('  POST /api/auth/register   créer un compte');
    console.log('  POST /api/auth/login      se connecter');
    console.log('  GET  /api/auth/me         voir son profil (connexion requise)');
    console.log('  GET  /api/programmes      liste des programmes');
    console.log('  GET  /api/programmes/:id  détail d\'un programme');
    console.log('  POST /api/programmes      ajouter un programme (administrateur)');
    console.log('  POST /api/contact         envoyer un message de contact');
    if (config.jwtSecretTemporaire) {
        console.log('  ⚠ JWT_SECRET non défini : clé temporaire utilisée, les connexions seront perdues au redémarrage.');
    }
});

// Arrêt propre avec Ctrl+C
process.on('SIGINT', () => {
    serveur.close(() => {
        fermer();
        process.exit(0);
    });
});
