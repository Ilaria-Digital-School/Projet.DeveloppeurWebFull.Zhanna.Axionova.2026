// Tests d'intégration : inscription, connexion, jeton JWT, routes protégées, programmes.
// Comme pour le contact, on démarre le vrai serveur sur un port libre avec une base temporaire.
// Lancer : npm test

const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'power-auth-'));
process.env.DB_FILE = path.join(dossier, 'test.db');
process.env.LOG_REQUESTS = 'false';
process.env.BCRYPT_ROUNDS = '4';      // hachage rapide : seulement pour les tests
process.env.AUTH_RATE_MAX = '1000';   // pour que la limite anti-robots ne gêne pas les autres tests
process.env.JWT_SECRET = 'cle-de-test-cle-de-test-cle-de-test-123456';

const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { createServer } = require('../src/app');
const { fermer, getDb } = require('../src/db/database');
const UserModel = require('../src/models/user.model');
const { hacher } = require('../src/utils/password');
const ContactModel = require('../src/models/contact.model');

let serveur;
let base;

test.before(async () => {
    serveur = createServer();
    await new Promise((resolve) => serveur.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${serveur.address().port}`;
});

test.after(async () => {
    await new Promise((resolve) => serveur.close(resolve));
    fermer();
    fs.rmSync(dossier, { recursive: true, force: true });
});

function appeler(methode, chemin, { corps, token, entetes } = {}) {
    const h = { ...entetes };
    if (corps !== undefined && !h['Content-Type']) h['Content-Type'] = 'application/json';
    if (token) h.Authorization = `Bearer ${token}`;
    return fetch(`${base}${chemin}`, {
        method: methode,
        headers: h,
        body: corps === undefined ? undefined : (typeof corps === 'string' ? corps : JSON.stringify(corps)),
    });
}

const client = { prenom: 'Camille', email: 'camille@exemple.com', motdepasse: 'motdepasse1' };

async function inscrire(donnees = client) {
    const r = await appeler('POST', '/api/auth/register', { corps: donnees });
    return { r, corps: await r.json() };
}

async function creerAdmin(email = 'admin@exemple.com', mdp = 'adminpass1') {
    UserModel.create({ prenom: 'Admin', email, motDePasseHash: await hacher(mdp), role: 'admin' });
    const r = await appeler('POST', '/api/auth/login', { corps: { email, motdepasse: mdp } });
    return (await r.json()).data.token;
}

const programmeValide = {
    titre: 'Yoga & Souplesse',
    description: 'Un programme doux pour gagner en souplesse.',
    contenu: 'Trois séances de yoga par semaine pour gagner en mobilité et en calme.',
    image: 'cardio.jpg',
    duree_semaines: 6,
    niveau: 'debutant',
    objectif: 'perte_de_poids',
};

// ---------------------------------------------------------------- inscription

test('inscription valide : 201, jeton, utilisateur sans mot de passe, rôle client', async () => {
    const { r, corps } = await inscrire();
    assert.equal(r.status, 201);
    assert.equal(corps.success, true);
    assert.equal(typeof corps.data.token, 'string');
    assert.equal(corps.data.user.email, 'camille@exemple.com');
    assert.equal(corps.data.user.role, 'client');
    assert.equal(JSON.stringify(corps).includes('mot_de_passe'), false);
    assert.equal(JSON.stringify(corps).includes('motdepasse1'), false);
});

test('le mot de passe est stocké haché avec bcrypt, jamais en clair', () => {
    const u = UserModel.findByEmail('camille@exemple.com');
    assert.match(u.mot_de_passe_hash, /^\$2[aby]\$\d{2}\$/);
    assert.notEqual(u.mot_de_passe_hash, 'motdepasse1');
});

test('même email deux fois (même avec des majuscules) : 409', async () => {
    const { r } = await inscrire({ ...client, email: 'CAMILLE@exemple.com' });
    assert.equal(r.status, 409);
});

test('inscription : champs invalides -> 400 avec une erreur par champ', async () => {
    const { r, corps } = await inscrire({ prenom: '1', email: 'nope', motdepasse: 'court' });
    assert.equal(r.status, 400);
    assert.deepEqual(Object.keys(corps.errors).sort(), ['email', 'motdepasse', 'prenom']);
});

test('mot de passe : sans chiffre, trop long ou trop lourd pour bcrypt -> 400', async () => {
    for (const motdepasse of ['uniquementdeslettres', 'a1'.repeat(40), 'é1'.repeat(33)]) {
        const { r } = await inscrire({ ...client, email: 'x@exemple.com', motdepasse });
        assert.equal(r.status, 400, motdepasse.slice(0, 10));
    }
});

test('on ne peut pas se déclarer administrateur à l\'inscription', async () => {
    const { r, corps } = await inscrire({ prenom: 'Pirate', email: 'pirate@exemple.com', motdepasse: 'motdepasse1', role: 'admin' });
    assert.equal(r.status, 201);
    assert.equal(corps.data.user.role, 'client');
    assert.equal(UserModel.findByEmail('pirate@exemple.com').role, 'client');
});

test('inscription avec un objectif du quiz : enregistré ; objectif inconnu : 400', async () => {
    const ok = await inscrire({ prenom: 'Léa', email: 'lea@exemple.com', motdepasse: 'motdepasse1', objectif: 'nutrition' });
    assert.equal(ok.r.status, 201);
    assert.equal(ok.corps.data.user.objectif.code, 'nutrition');
    const ko = await inscrire({ prenom: 'Léa', email: 'lea2@exemple.com', motdepasse: 'motdepasse1', objectif: 'inconnu' });
    assert.equal(ko.r.status, 400);
});

test('inscription : mauvais Content-Type 415, JSON cassé 400', async () => {
    const r1 = await appeler('POST', '/api/auth/register', { corps: 'a=b', entetes: { 'Content-Type': 'text/plain' } });
    assert.equal(r1.status, 415);
    const r2 = await appeler('POST', '/api/auth/register', { corps: '{"prenom":' });
    assert.equal(r2.status, 400);
});

// ---------------------------------------------------------------- connexion

test('connexion valide : 200 et jeton JWT bien formé (id + expiration)', async () => {
    const r = await appeler('POST', '/api/auth/login', { corps: { email: 'Camille@Exemple.com', motdepasse: 'motdepasse1' } });
    assert.equal(r.status, 200);
    const { data } = await r.json();
    const contenu = jwt.verify(data.token, process.env.JWT_SECRET);
    assert.equal(contenu.sub, String(data.user.id));
    assert.ok(contenu.exp > contenu.iat);
    assert.equal(contenu.role, undefined, 'le rôle ne doit pas être écrit dans le jeton');
});

test('mauvais mot de passe et email inconnu : même 401, même message', async () => {
    const a = await appeler('POST', '/api/auth/login', { corps: { email: 'camille@exemple.com', motdepasse: 'mauvais-mdp1' } });
    const b = await appeler('POST', '/api/auth/login', { corps: { email: 'personne@exemple.com', motdepasse: 'motdepasse1' } });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.deepEqual(await a.json(), await b.json());
});

test('connexion : champs manquants -> 400 ; mot de passe démesuré -> 401', async () => {
    const r1 = await appeler('POST', '/api/auth/login', { corps: {} });
    assert.equal(r1.status, 400);
    const r2 = await appeler('POST', '/api/auth/login', { corps: { email: 'camille@exemple.com', motdepasse: 'a'.repeat(500) } });
    assert.equal(r2.status, 401);
});

// ---------------------------------------------------------------- routes protégées

test('GET /api/auth/me sans jeton : 401', async () => {
    const r = await appeler('GET', '/api/auth/me');
    assert.equal(r.status, 401);
});

test('GET /api/auth/me avec un bon jeton : 200 et le profil', async () => {
    const { corps } = await inscrire({ prenom: 'Noé', email: 'noe@exemple.com', motdepasse: 'motdepasse1' });
    const r = await appeler('GET', '/api/auth/me', { token: corps.data.token });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).data.user.email, 'noe@exemple.com');
});

test('jeton falsifié, mauvaise clé, expiré, « alg none » : tous refusés en 401', async () => {
    const { corps } = await inscrire({ prenom: 'Zoé', email: 'zoe@exemple.com', motdepasse: 'motdepasse1' });
    const id = corps.data.user.id;
    const tokens = {
        'mauvaise clé': jwt.sign({ sub: String(id) }, 'autre-cle-secrete-autre-cle-secrete-12'),
        'expiré': jwt.sign({ sub: String(id) }, process.env.JWT_SECRET, { expiresIn: -10 }),
        'alg none': `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: String(id) })).toString('base64url')}.`,
        'texte au hasard': 'abc.def.ghi',
        'contenu modifié': corps.data.token.split('.').map((m, i) => (i === 1 ? Buffer.from(JSON.stringify({ sub: '1' })).toString('base64url') : m)).join('.'),
    };
    for (const [nom, token] of Object.entries(tokens)) {
        const r = await appeler('GET', '/api/auth/me', { token });
        assert.equal(r.status, 401, nom);
    }
});

test('jeton expiré : message qui invite à se reconnecter', async () => {
    const { corps } = await inscrire({ prenom: 'Eli', email: 'eli@exemple.com', motdepasse: 'motdepasse1' });
    const token = jwt.sign({ sub: String(corps.data.user.id) }, process.env.JWT_SECRET, { expiresIn: -10 });
    const r = await appeler('GET', '/api/auth/me', { token });
    assert.match((await r.json()).message, /expiré/);
});

test('en-tête Authorization mal formé : 401', async () => {
    const r = await appeler('GET', '/api/auth/me', { entetes: { Authorization: 'Token abc' } });
    assert.equal(r.status, 401);
});

test('compte supprimé : son ancien jeton ne marche plus', async () => {
    const { corps } = await inscrire({ prenom: 'Tom', email: 'tom@exemple.com', motdepasse: 'motdepasse1' });
    getDb().prepare('DELETE FROM utilisateurs WHERE id = ?').run(corps.data.user.id);
    const r = await appeler('GET', '/api/auth/me', { token: corps.data.token });
    assert.equal(r.status, 401);
});

// ---------------------------------------------------------------- programmes : lecture

test('GET /api/programmes : liste publique des 3 programmes de départ, sans le texte détaillé', async () => {
    const r = await appeler('GET', '/api/programmes');
    assert.equal(r.status, 200);
    const { programmes } = (await r.json()).data;
    assert.ok(programmes.length >= 3);
    const masse = programmes.find((p) => p.slug === 'prise-de-masse');
    assert.equal(masse.objectif.code, 'renforcement_musculaire');
    assert.equal(masse.contenu, undefined);
});

test('GET /api/programmes?objectif=nutrition filtre ; valeur bizarre -> 400', async () => {
    const r = await appeler('GET', '/api/programmes?objectif=nutrition');
    const { programmes } = (await r.json()).data;
    assert.ok(programmes.length >= 1);
    assert.ok(programmes.every((p) => p.objectif.code === 'nutrition'));
    const r2 = await appeler('GET', '/api/programmes?objectif=' + encodeURIComponent("x' OR 1=1 --"));
    assert.equal(r2.status, 400);
});

test('détail par numéro et par slug : même programme, avec le contenu', async () => {
    const parSlug = await (await appeler('GET', '/api/programmes/nutrition-pro')).json();
    const id = parSlug.data.programme.id;
    const parId = await (await appeler('GET', `/api/programmes/${id}`)).json();
    assert.deepEqual(parId.data.programme, parSlug.data.programme);
    assert.ok(parSlug.data.programme.contenu.length > 20);
});

test('détail d\'un programme inexistant ou d\'une référence absurde : 404', async () => {
    for (const ref of ['99999', 'nimporte-quoi', '..%2F..%2Fetc', "x'%20OR%201=1"]) {
        const r = await appeler('GET', `/api/programmes/${ref}`);
        assert.equal(r.status, 404, ref);
    }
});

test('GET /api/objectifs : liste publique', async () => {
    const { data } = await (await appeler('GET', '/api/objectifs')).json();
    assert.deepEqual(data.objectifs.map((o) => o.code).sort(), ['nutrition', 'perte_de_poids', 'renforcement_musculaire']);
});

// ---------------------------------------------------------------- programmes : ajout (admin)

test('POST /api/programmes sans connexion : 401', async () => {
    const r = await appeler('POST', '/api/programmes', { corps: programmeValide });
    assert.equal(r.status, 401);
});

test('POST /api/programmes avec un compte client : 403, et rien n\'est ajouté', async () => {
    const { corps } = await inscrire({ prenom: 'Max', email: 'max@exemple.com', motdepasse: 'motdepasse1' });
    const avant = (await (await appeler('GET', '/api/programmes')).json()).data.programmes.length;
    const r = await appeler('POST', '/api/programmes', { corps: programmeValide, token: corps.data.token });
    assert.equal(r.status, 403);
    const apres = (await (await appeler('GET', '/api/programmes')).json()).data.programmes.length;
    assert.equal(apres, avant);
});

test('un client ne peut pas devenir admin en modifiant son jeton', async () => {
    const { corps } = await inscrire({ prenom: 'Ben', email: 'ben@exemple.com', motdepasse: 'motdepasse1' });
    const faux = jwt.sign({ sub: String(corps.data.user.id), role: 'admin' }, 'cle-devinee-cle-devinee-cle-devinee-1');
    const r = await appeler('POST', '/api/programmes', { corps: programmeValide, token: faux });
    assert.equal(r.status, 401);
    // et avec la vraie clé, le rôle écrit dans le jeton est de toute façon ignoré : la base fait foi
    const vraiMaisRoleAdmin = jwt.sign({ sub: String(corps.data.user.id), role: 'admin' }, process.env.JWT_SECRET);
    const r2 = await appeler('POST', '/api/programmes', { corps: programmeValide, token: vraiMaisRoleAdmin });
    assert.equal(r2.status, 403);
});

test('POST /api/programmes par un admin : 201, slug créé, visible dans la liste et le détail', async () => {
    const token = await creerAdmin();
    const r = await appeler('POST', '/api/programmes', { corps: programmeValide, token });
    assert.equal(r.status, 201);
    const { programme } = (await r.json()).data;
    assert.equal(programme.slug, 'yoga-souplesse');
    assert.equal(programme.niveau, 'debutant');
    assert.equal(programme.duree_semaines, 6);

    const liste = (await (await appeler('GET', '/api/programmes')).json()).data.programmes;
    assert.ok(liste.some((p) => p.slug === 'yoga-souplesse'));
    const detail = await appeler('GET', '/api/programmes/yoga-souplesse');
    assert.equal(detail.status, 200);
});

test('ajout : titre déjà pris -> 409 ; champs invalides -> 400 avec détail', async () => {
    const token = (await (await appeler('POST', '/api/auth/login', { corps: { email: 'admin@exemple.com', motdepasse: 'adminpass1' } })).json()).data.token;
    const doublon = await appeler('POST', '/api/programmes', { corps: { ...programmeValide, titre: 'yoga souplesse' }, token });
    assert.equal(doublon.status, 409);

    const r = await appeler('POST', '/api/programmes', {
        token,
        corps: { titre: '', description: 'court', contenu: '', image: '../../etc/passwd', duree_semaines: 99, niveau: 'dieu', objectif: 'rien' },
    });
    assert.equal(r.status, 400);
    const { errors } = await r.json();
    assert.deepEqual(Object.keys(errors).sort(), ['contenu', 'description', 'duree_semaines', 'image', 'niveau', 'titre']);
});

test('ajout : durée en texte acceptée ; objectif inconnu mais bien formé -> 400', async () => {
    const token = (await (await appeler('POST', '/api/auth/login', { corps: { email: 'admin@exemple.com', motdepasse: 'adminpass1' } })).json()).data.token;
    const ok = await appeler('POST', '/api/programmes', { corps: { ...programmeValide, titre: 'Pilates doux', duree_semaines: '8' }, token });
    assert.equal(ok.status, 201);
    const ko = await appeler('POST', '/api/programmes', { corps: { ...programmeValide, titre: 'Autre titre', objectif: 'inexistant' }, token });
    assert.equal(ko.status, 400);
});

test('le programme garde la trace de l\'admin qui l\'a ajouté', () => {
    const ligne = getDb().prepare("SELECT created_by FROM programmes WHERE slug = 'yoga-souplesse'").get();
    const admin = UserModel.findByEmail('admin@exemple.com');
    assert.equal(ligne.created_by, admin.id);
});

test('texte avec du HTML : stocké tel quel (l\'affichage le neutralise avec textContent)', async () => {
    const token = (await (await appeler('POST', '/api/auth/login', { corps: { email: 'admin@exemple.com', motdepasse: 'adminpass1' } })).json()).data.token;
    const r = await appeler('POST', '/api/programmes', { corps: { ...programmeValide, titre: 'Test HTML', contenu: '<script>alert(1)</script> contenu assez long' }, token });
    assert.equal(r.status, 201);
    assert.match((await r.json()).data.programme.contenu, /<script>/);
});

test('méthodes non prévues : 405 avec Allow', async () => {
    const r = await appeler('PATCH', '/api/programmes/1', { corps: {} });
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('allow'), 'GET, PUT, DELETE');
    const r2 = await appeler('GET', '/api/auth/login');
    assert.equal(r2.status, 405);
    assert.equal(r2.headers.get('allow'), 'POST');
});

test('CORS : l\'en-tête Authorization est autorisé pour le site', async () => {
    const r = await fetch(`${base}/api/programmes`, {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5500', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
    });
    assert.equal(r.status, 204);
    assert.match(r.headers.get('access-control-allow-headers'), /Authorization/i);
});

// ---------------------------------------------------------------- contact rattaché au compte

test('contact : si la personne est connectée, le message est rattaché à son compte', async () => {
    const { corps } = await inscrire({ prenom: 'Ida', email: 'ida@exemple.com', motdepasse: 'motdepasse1' });
    const r = await appeler('POST', '/api/contact', {
        token: corps.data.token,
        corps: { nom: 'Ida Martin', email: 'ida@exemple.com', sujet: 'tarif', message: 'Bonjour, quels sont les tarifs ?' },
    });
    assert.equal(r.status, 201);
    const id = (await r.json()).data.id;
    assert.equal(ContactModel.findById(id).utilisateur_id, corps.data.user.id);
});

test('contact : un jeton invalide est refusé (401), un visiteur sans jeton passe', async () => {
    const msg = { nom: 'Ida Martin', email: 'ida@exemple.com', message: 'Bonjour, quels sont les tarifs ?' };
    const r = await appeler('POST', '/api/contact', { corps: msg, token: 'faux.jeton.ici' });
    assert.equal(r.status, 401);
    const r2 = await appeler('POST', '/api/contact', { corps: msg });
    assert.equal(r2.status, 201);
});

// ---------------------------------------------------------------- limite anti-robots

test('trop d\'échecs de connexion : 429 (limite configurable)', async () => {
    const { createApp } = require('../src/app');
    const http = require('node:http');
    const petit = http.createServer(createApp({ authRateMax: 3 }));
    await new Promise((resolve) => petit.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${petit.address().port}/api/auth/login`;
    const essai = () => fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'camille@exemple.com', motdepasse: 'mauvais-mdp1' }),
    });
    const statuts = [];
    for (let i = 0; i < 5; i++) statuts.push((await essai()).status);
    await new Promise((resolve) => petit.close(resolve));
    assert.deepEqual(statuts, [401, 401, 401, 429, 429]);
});

test('une connexion réussie ne compte pas dans la limite', async () => {
    const { createApp } = require('../src/app');
    const http = require('node:http');
    const petit = http.createServer(createApp({ authRateMax: 2 }));
    await new Promise((resolve) => petit.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${petit.address().port}/api/auth/login`;
    const statuts = [];
    for (let i = 0; i < 5; i++) {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'camille@exemple.com', motdepasse: 'motdepasse1' }),
        });
        statuts.push(r.status);
    }
    await new Promise((resolve) => petit.close(resolve));
    assert.deepEqual(statuts, [200, 200, 200, 200, 200]);
});

// ---------------------------------------------------------------- site servi + sécurité des fichiers

test('le site est servi (index.html, pages, assets) mais pas la base ni le code', async () => {
    assert.equal((await fetch(`${base}/`)).status, 200);
    assert.equal((await fetch(`${base}/pages/programmes.html`)).status, 200);
    assert.equal((await fetch(`${base}/assets/css/common.css`)).status, 200);
    for (const chemin of ['/backend/data/power.db', '/backend/src/config.js', '/docs/01-analyse-fonctionnalites-et-donnees.md', '/assets/../backend/package.json', '/assets/%2e%2e/backend/package.json']) {
        const r = await fetch(`${base}${chemin}`);
        assert.equal(r.status, 404, chemin);
    }
});

test('les données de l\'API sont sans cache et sans « x-powered-by »', async () => {
    const r = await appeler('GET', '/api/programmes');
    assert.equal(r.headers.get('cache-control'), 'no-store');
    assert.equal(r.headers.get('x-powered-by'), null);
});
