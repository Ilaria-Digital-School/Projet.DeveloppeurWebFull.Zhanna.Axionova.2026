// Tests d'intégration du tableau de bord admin : utilisateurs (consulter, ajouter, modifier, supprimer),
// programmes (modifier, supprimer) et vidéos YouTube. On vérifie surtout les DROITS (401 / 403)
// et les règles de prudence (ne pas se supprimer soi-même...).

const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'power-admin-'));
process.env.DB_FILE = path.join(dossier, 'test.db');
process.env.LOG_REQUESTS = 'false';
process.env.BCRYPT_ROUNDS = '4';
process.env.AUTH_RATE_MAX = '1000';
process.env.JWT_SECRET = 'cle-de-test-cle-de-test-cle-de-test-123456';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../src/app');
const { fermer } = require('../src/db/database');
const UserModel = require('../src/models/user.model');
const { hacher } = require('../src/utils/password');
const { extraireYoutubeId } = require('../src/utils/validators');

let serveur;
let base;
let tokenAdmin;
let tokenClient;
let admin;
let client;

function appeler(methode, chemin, { corps, token } = {}) {
    const h = {};
    if (corps !== undefined) h['Content-Type'] = 'application/json';
    if (token) h.Authorization = `Bearer ${token}`;
    return fetch(`${base}${chemin}`, { method: methode, headers: h, body: corps === undefined ? undefined : JSON.stringify(corps) });
}

async function seConnecter(email, motdepasse) {
    const r = await appeler('POST', '/api/auth/login', { corps: { email, motdepasse } });
    return (await r.json()).data.token;
}

test.before(async () => {
    serveur = createServer();
    await new Promise((resolve) => serveur.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${serveur.address().port}`;
    admin = UserModel.create({ prenom: 'Admin', email: 'admin@exemple.com', motDePasseHash: await hacher('adminpass1'), role: 'admin' });
    client = UserModel.create({ prenom: 'Camille', email: 'camille@exemple.com', motDePasseHash: await hacher('clientpass1') });
    tokenAdmin = await seConnecter('admin@exemple.com', 'adminpass1');
    tokenClient = await seConnecter('camille@exemple.com', 'clientpass1');
});

test.after(async () => {
    await new Promise((resolve) => serveur.close(resolve));
    fermer();
    fs.rmSync(dossier, { recursive: true, force: true });
});

// ---------------------------------------------------------------- droits

test('toutes les routes admin : 401 sans jeton, 403 pour un client', async () => {
    const routes = [
        ['GET', '/api/admin/utilisateurs'],
        ['GET', `/api/admin/utilisateurs/${client.id}`],
        ['POST', '/api/admin/utilisateurs', {}],
        ['PUT', `/api/admin/utilisateurs/${client.id}`, {}],
        ['DELETE', `/api/admin/utilisateurs/${client.id}`],
        ['PUT', '/api/programmes/1', {}],
        ['DELETE', '/api/programmes/1'],
        ['POST', '/api/videos', {}],
        ['PUT', '/api/videos/1', {}],
        ['DELETE', '/api/videos/1'],
    ];
    for (const [methode, chemin, corps] of routes) {
        const sans = await appeler(methode, chemin, { corps });
        assert.equal(sans.status, 401, `${methode} ${chemin} sans jeton`);
        const pasAdmin = await appeler(methode, chemin, { corps, token: tokenClient });
        assert.equal(pasAdmin.status, 403, `${methode} ${chemin} client`);
    }
    // Rien n'a été supprimé par ces tentatives.
    assert.ok(UserModel.findById(client.id));
    const liste = await (await appeler('GET', '/api/programmes')).json();
    assert.equal(liste.data.programmes.length, 3);
});

// ---------------------------------------------------------------- utilisateurs

test('liste des utilisateurs : sans empreinte de mot de passe', async () => {
    const r = await appeler('GET', '/api/admin/utilisateurs', { token: tokenAdmin });
    assert.equal(r.status, 200);
    const { utilisateurs } = (await r.json()).data;
    assert.equal(utilisateurs.length, 2);
    assert.ok(!JSON.stringify(utilisateurs).includes('mot_de_passe'));
    assert.ok(!JSON.stringify(utilisateurs).includes('$2'));
    const d = await appeler('GET', `/api/admin/utilisateurs/${client.id}`, { token: tokenAdmin });
    assert.equal((await d.json()).data.utilisateur.email, 'camille@exemple.com');
});

test('consulter un utilisateur inexistant ou une référence absurde : 404', async () => {
    assert.equal((await appeler('GET', '/api/admin/utilisateurs/99999', { token: tokenAdmin })).status, 404);
    assert.equal((await appeler('GET', '/api/admin/utilisateurs/abc', { token: tokenAdmin })).status, 404);
    assert.equal((await appeler('GET', '/api/admin/utilisateurs/1%20OR%201=1', { token: tokenAdmin })).status, 404);
});

test('ajouter un utilisateur (client ou admin) : 201, mot de passe haché, connexion possible', async () => {
    const r = await appeler('POST', '/api/admin/utilisateurs', {
        token: tokenAdmin,
        corps: { prenom: 'Léa', email: 'LEA@exemple.com', motdepasse: 'leapass123', role: 'client', objectif: 'nutrition' },
    });
    assert.equal(r.status, 201);
    const u = (await r.json()).data.utilisateur;
    assert.equal(u.email, 'lea@exemple.com');
    assert.equal(u.role, 'client');
    assert.equal(u.objectif.code, 'nutrition');
    assert.match(UserModel.findById(u.id).mot_de_passe_hash, /^\$2[aby]\$/);
    assert.ok(await seConnecter('lea@exemple.com', 'leapass123'));
});

test('ajouter : champs invalides -> 400, rôle inconnu -> 400, email déjà pris -> 409', async () => {
    const mauvais = await appeler('POST', '/api/admin/utilisateurs', { token: tokenAdmin, corps: { prenom: '', email: 'x', motdepasse: 'a', role: 'roi' } });
    assert.equal(mauvais.status, 400);
    const e = (await mauvais.json()).errors;
    assert.ok(e.prenom && e.email && e.motdepasse && e.role);

    const sansMdp = await appeler('POST', '/api/admin/utilisateurs', { token: tokenAdmin, corps: { prenom: 'Zoé', email: 'zoe@exemple.com', role: 'client' } });
    assert.equal(sansMdp.status, 400);

    const doublon = await appeler('POST', '/api/admin/utilisateurs', {
        token: tokenAdmin, corps: { prenom: 'Bis', email: 'Camille@Exemple.com', motdepasse: 'motdepasse1', role: 'client' },
    });
    assert.equal(doublon.status, 409);
});

test('modifier un utilisateur : prénom, email, rôle ; mot de passe inchangé si vide', async () => {
    const r = await appeler('PUT', `/api/admin/utilisateurs/${client.id}`, {
        token: tokenAdmin, corps: { prenom: 'Camille-Rose', email: 'camille@exemple.com', role: 'client', motdepasse: '' },
    });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).data.utilisateur.prenom, 'Camille-Rose');
    assert.ok(await seConnecter('camille@exemple.com', 'clientpass1'), 'ancien mot de passe toujours valable');
});

test('modifier : nouveau mot de passe pris en compte, email déjà pris -> 409, inconnu -> 404', async () => {
    const r = await appeler('PUT', `/api/admin/utilisateurs/${client.id}`, {
        token: tokenAdmin, corps: { prenom: 'Camille', email: 'camille@exemple.com', role: 'client', motdepasse: 'nouveaumdp9' },
    });
    assert.equal(r.status, 200);
    assert.ok(await seConnecter('camille@exemple.com', 'nouveaumdp9'));
    tokenClient = await seConnecter('camille@exemple.com', 'nouveaumdp9');

    const pris = await appeler('PUT', `/api/admin/utilisateurs/${client.id}`, {
        token: tokenAdmin, corps: { prenom: 'Camille', email: 'admin@exemple.com', role: 'client' },
    });
    assert.equal(pris.status, 409);

    const inconnu = await appeler('PUT', '/api/admin/utilisateurs/99999', {
        token: tokenAdmin, corps: { prenom: 'Camille', email: 'c@exemple.com', role: 'client' },
    });
    assert.equal(inconnu.status, 404);
});

test('promouvoir un client en admin : il accède ensuite aux routes admin (le rôle est relu dans la base)', async () => {
    assert.equal((await appeler('GET', '/api/admin/utilisateurs', { token: tokenClient })).status, 403);
    await appeler('PUT', `/api/admin/utilisateurs/${client.id}`, {
        token: tokenAdmin, corps: { prenom: 'Camille', email: 'camille@exemple.com', role: 'admin' },
    });
    assert.equal((await appeler('GET', '/api/admin/utilisateurs', { token: tokenClient })).status, 200, 'même jeton, nouveau rôle');
    // et on la remet cliente
    await appeler('PUT', `/api/admin/utilisateurs/${client.id}`, {
        token: tokenAdmin, corps: { prenom: 'Camille', email: 'camille@exemple.com', role: 'client' },
    });
    assert.equal((await appeler('GET', '/api/admin/utilisateurs', { token: tokenClient })).status, 403);
});

test('un admin ne peut ni se supprimer ni se retirer son rôle : 409', async () => {
    const suppr = await appeler('DELETE', `/api/admin/utilisateurs/${admin.id}`, { token: tokenAdmin });
    assert.equal(suppr.status, 409);
    const retro = await appeler('PUT', `/api/admin/utilisateurs/${admin.id}`, {
        token: tokenAdmin, corps: { prenom: 'Admin', email: 'admin@exemple.com', role: 'client' },
    });
    assert.equal(retro.status, 409);
    assert.equal(UserModel.findById(admin.id).role, 'admin');
    // modifier son propre prénom reste possible
    const ok = await appeler('PUT', `/api/admin/utilisateurs/${admin.id}`, {
        token: tokenAdmin, corps: { prenom: 'Chef', email: 'admin@exemple.com', role: 'admin' },
    });
    assert.equal(ok.status, 200);
});

test('supprimer un utilisateur : 200, il disparaît et son ancien jeton ne marche plus ; ses messages restent', async () => {
    const ContactModel = require('../src/models/contact.model');
    ContactModel.create({ nom: 'Camille', email: 'camille@exemple.com', sujet: 'autre', message: 'Un message de test.', utilisateurId: client.id });
    const r = await appeler('DELETE', `/api/admin/utilisateurs/${client.id}`, { token: tokenAdmin });
    assert.equal(r.status, 200);
    assert.equal(UserModel.findById(client.id), null);
    assert.equal((await appeler('GET', '/api/auth/me', { token: tokenClient })).status, 401);
    assert.equal((await appeler('DELETE', `/api/admin/utilisateurs/${client.id}`, { token: tokenAdmin })).status, 404);
});

// ---------------------------------------------------------------- programmes

const programmeValide = {
    titre: 'Yoga & Souplesse',
    description: 'Un programme doux pour gagner en souplesse.',
    contenu: 'Trois séances de yoga par semaine pour gagner en mobilité et en calme.',
    image: 'cardio.jpg',
    duree_semaines: 6,
    niveau: 'debutant',
    objectif: 'perte_de_poids',
};

test('modifier un programme : champs changés, adresse (slug) conservée', async () => {
    const cree = await (await appeler('POST', '/api/programmes', { token: tokenAdmin, corps: programmeValide })).json();
    const p = cree.data.programme;
    const r = await appeler('PUT', `/api/programmes/${p.id}`, {
        token: tokenAdmin, corps: { ...programmeValide, titre: 'Yoga doux', duree_semaines: '10', niveau: 'avance', objectif: 'nutrition' },
    });
    assert.equal(r.status, 200);
    const apres = (await r.json()).data.programme;
    assert.equal(apres.titre, 'Yoga doux');
    assert.equal(apres.slug, p.slug, 'le lien ne change pas');
    assert.equal(apres.duree_semaines, 10);
    assert.equal(apres.objectif.code, 'nutrition');
    const detail = await (await appeler('GET', `/api/programmes/${p.slug}`)).json();
    assert.equal(detail.data.programme.titre, 'Yoga doux');
});

test('modifier un programme : invalide 400, titre d\'un autre programme 409, inconnu / slug au lieu du numéro 404', async () => {
    assert.equal((await appeler('PUT', '/api/programmes/1', { token: tokenAdmin, corps: { ...programmeValide, niveau: 'dieu' } })).status, 400);
    assert.equal((await appeler('PUT', '/api/programmes/1', { token: tokenAdmin, corps: { ...programmeValide, titre: 'Nutrition Pro' } })).status, 409);
    assert.equal((await appeler('PUT', '/api/programmes/99999', { token: tokenAdmin, corps: programmeValide })).status, 404);
    assert.equal((await appeler('PUT', '/api/programmes/prise-de-masse', { token: tokenAdmin, corps: programmeValide })).status, 404);
    // un programme peut garder son propre titre
    const mien = await appeler('PUT', '/api/programmes/1', { token: tokenAdmin, corps: { ...programmeValide, titre: 'Prise de masse' } });
    assert.equal(mien.status, 200);
});

test('supprimer un programme : 200 puis 404', async () => {
    const liste = await (await appeler('GET', '/api/programmes')).json();
    const dernier = liste.data.programmes.at(-1);
    const r = await appeler('DELETE', `/api/programmes/${dernier.id}`, { token: tokenAdmin });
    assert.equal(r.status, 200);
    assert.equal((await appeler('GET', `/api/programmes/${dernier.id}`)).status, 404);
    assert.equal((await appeler('DELETE', `/api/programmes/${dernier.id}`, { token: tokenAdmin })).status, 404);
});

// ---------------------------------------------------------------- vidéos

test('extraireYoutubeId : adresses reconnues et refusées', () => {
    const id = 'aqz-KE-bpKQ';
    assert.equal(extraireYoutubeId(id), id);
    assert.equal(extraireYoutubeId(`https://www.youtube.com/watch?v=${id}&t=10s`), id);
    assert.equal(extraireYoutubeId(`https://youtu.be/${id}?si=abc`), id);
    assert.equal(extraireYoutubeId(`https://www.youtube.com/embed/${id}`), id);
    assert.equal(extraireYoutubeId(`https://www.youtube.com/shorts/${id}`), id);
    assert.equal(extraireYoutubeId(`https://m.youtube.com/watch?v=${id}`), id);
    for (const mauvais of [
        `https://evil.com/watch?v=${id}`,
        `https://www.youtube.com.evil.com/watch?v=${id}`,
        `javascript:alert(1)//${id}`,
        'https://www.youtube.com/watch?v=trop-court',
        'https://www.youtube.com/watch?v=<script>alert(1)',
        'pas une adresse', '', 42, null,
    ]) {
        assert.equal(extraireYoutubeId(mauvais), null, String(mauvais));
    }
});

test('vidéos : liste publique vide au départ', async () => {
    const r = await appeler('GET', '/api/videos');
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).data.videos, []);
});

test('vidéos : ajouter avec une adresse YouTube, seul l\'identifiant est gardé', async () => {
    const r = await appeler('POST', '/api/videos', {
        token: tokenAdmin,
        corps: { titre: 'Échauffement complet', description: 'Dix minutes pour bien démarrer.', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ&list=xyz' },
    });
    assert.equal(r.status, 201);
    const v = (await r.json()).data.video;
    assert.equal(v.youtube_id, 'aqz-KE-bpKQ');
    assert.ok(!('url' in v));
    const liste = await (await appeler('GET', '/api/videos')).json();
    assert.equal(liste.data.videos.length, 1);
});

test('vidéos : adresse non YouTube 400, vidéo en double 409, titre manquant 400', async () => {
    const faux = await appeler('POST', '/api/videos', { token: tokenAdmin, corps: { titre: 'Piège', url: 'https://evil.com/watch?v=aqz-KE-bpKQ' } });
    assert.equal(faux.status, 400);
    assert.ok((await faux.json()).errors.url);
    const double = await appeler('POST', '/api/videos', { token: tokenAdmin, corps: { titre: 'Encore', url: 'aqz-KE-bpKQ' } });
    assert.equal(double.status, 409);
    const sansTitre = await appeler('POST', '/api/videos', { token: tokenAdmin, corps: { url: 'dQw4w9WgXcQ' } });
    assert.equal(sansTitre.status, 400);
});

test('vidéos : modifier, supprimer, puis 404', async () => {
    const liste = await (await appeler('GET', '/api/videos')).json();
    const v = liste.data.videos[0];
    const m = await appeler('PUT', `/api/videos/${v.id}`, { token: tokenAdmin, corps: { titre: 'Échauffement 2', description: '', url: 'https://youtu.be/dQw4w9WgXcQ' } });
    assert.equal(m.status, 200);
    const apres = (await m.json()).data.video;
    assert.equal(apres.titre, 'Échauffement 2');
    assert.equal(apres.youtube_id, 'dQw4w9WgXcQ');
    assert.equal((await appeler('PUT', '/api/videos/99999', { token: tokenAdmin, corps: { titre: 'abc', url: 'dQw4w9WgXcQ' } })).status, 404);
    assert.equal((await appeler('DELETE', `/api/videos/${v.id}`, { token: tokenAdmin })).status, 200);
    assert.equal((await appeler('DELETE', `/api/videos/${v.id}`, { token: tokenAdmin })).status, 404);
    assert.deepEqual((await (await appeler('GET', '/api/videos')).json()).data.videos, []);
});

test('CORS : PUT et DELETE sont autorisés pour le site', async () => {
    const r = await fetch(`${base}/api/videos/1`, {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5500', 'Access-Control-Request-Method': 'DELETE', 'Access-Control-Request-Headers': 'authorization' },
    });
    assert.equal(r.status, 204);
    assert.match(r.headers.get('access-control-allow-methods'), /DELETE/);
    assert.match(r.headers.get('access-control-allow-methods'), /PUT/);
});
