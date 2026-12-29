// app.js - assemble l'application Express.
// Chemin d'une requête :
//   cors -> (limite anti-robots) -> lecture du JSON -> route -> [vigiles : authentifier, exigerAdmin]
//   -> contrôleur (validation + model + réponse)  ;  en cas d'erreur -> gestionErreurs.

const path = require('node:path');
const express = require('express');
const cors = require('cors');
const config = require('./config');
const { creerRoutes } = require('./routes');
const { creerLimiteur } = require('./middlewares/limites.middleware');
const jsonMiddlewares = require('./middlewares/json.middleware');
const { routeIntrouvable, gestionErreurs } = require('./middlewares/erreurs.middleware');

/**
 * Crée l'application (sans la démarrer : pratique pour les tests).
 * @param {{authRateMax?: number}} [options]
 */
function createApp(options = {}) {
    const app = express();
    app.disable('x-powered-by'); // ne pas annoncer « Express » à tout le monde

    if (config.logRequests) {
        app.use((req, res, next) => {
            const debut = Date.now();
            res.on('finish', () => {
                console.log(`${req.method} ${req.originalUrl.split('?')[0]} -> ${res.statusCode} (${Date.now() - debut} ms)`);
            });
            next();
        });
    }

    // ---------- API ----------
    const api = express.Router();

    // CORS : autorise le navigateur à laisser le site appeler l'API depuis une autre adresse
    // (ex. site sur le port 5500, API sur le port 3000). Le jeton passe dans l'en-tête Authorization.
    api.use(cors({
        origin: config.corsOrigin === '*' ? '*' : config.corsOrigin.split(','),
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        maxAge: 600,
    }));
    api.use((req, res, next) => {
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Cache-Control', 'no-store'); // les réponses de l'API ne doivent jamais être gardées en cache
        next();
    });
    api.use(jsonMiddlewares);

    const max = options.authRateMax || config.authRateMax;
    const limiteurs = {
        inscription: creerLimiteur({ max, fenetreMs: config.authRateWindowMs }),
        connexion: creerLimiteur({ max, fenetreMs: config.authRateWindowMs, seulementEchecs: true }),
    };
    api.use(creerRoutes(limiteurs));
    app.use('/api', api);

    // ---------- Site (HTML/CSS/JS) ----------
    // Pratique : « npm start » puis http://localhost:3000 affiche le site.
    // On expose UNIQUEMENT index.html, pages/ et assets/ (jamais data/, src/, docs/...).
    if (config.serveFrontend) {
        const racine = config.frontendDir;
        app.use('/assets', express.static(path.join(racine, 'assets')));
        app.use('/pages', express.static(path.join(racine, 'pages')));
        app.get('/', (req, res) => res.sendFile(path.join(racine, 'index.html')));
    }

    app.use(routeIntrouvable);
    app.use(gestionErreurs);
    return app;
}

/** Crée le serveur HTTP (sans le démarrer). */
function createServer(options) {
    const serveur = require('node:http').createServer(createApp(options));
    serveur.requestTimeout = 10000; // une requête qui traîne plus de 10 s est coupée
    return serveur;
}

module.exports = { createApp, createServer };
