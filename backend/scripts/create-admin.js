// create-admin.js - crée un compte administrateur (ou promeut un compte existant).
//
// Pourquoi un script et pas une page d'inscription ? Parce que si n'importe qui pouvait
// se déclarer administrateur depuis le site, la protection ne servirait à rien.
//
// Utilisation :   npm run create-admin -- toi@exemple.com Prénom
// Le mot de passe est demandé dans le terminal (il ne s'affiche pas quand tu tapes).
// Pour un usage automatique : ADMIN_PASSWORD="..." npm run create-admin -- email prénom

const readline = require('node:readline');
const { validerInscription } = require('../src/utils/validators');
const { hacher } = require('../src/utils/password');
const UserModel = require('../src/models/user.model');
const { getDb, fermer } = require('../src/db/database');

function demanderMotDePasse() {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        // On masque ce que la personne tape.
        rl._writeToOutput = (texte) => {
            if (texte.includes('Mot de passe')) process.stdout.write(texte);
        };
        rl.question('Mot de passe (8 caractères minimum, avec une lettre et un chiffre) : ', (reponse) => {
            rl.close();
            process.stdout.write('\n');
            resolve(reponse);
        });
    });
}

async function main() {
    const [email, prenom] = process.argv.slice(2);
    if (!email || !prenom) {
        console.error('Utilisation : npm run create-admin -- email prénom');
        process.exitCode = 1;
        return;
    }
    getDb();

    const existant = UserModel.findByEmail(email.trim().toLowerCase());
    if (existant) {
        UserModel.definirRole(existant.id, 'admin');
        console.log(`Le compte ${existant.email} existe déjà : il est maintenant administrateur.`);
        return;
    }

    const motdepasse = process.env.ADMIN_PASSWORD || await demanderMotDePasse();
    const { valide, erreurs, valeurs } = validerInscription({ prenom, email, motdepasse });
    if (!valide) {
        console.error('Données invalides :', Object.values(erreurs).join(' '));
        process.exitCode = 1;
        return;
    }

    UserModel.create({
        prenom: valeurs.prenom,
        email: valeurs.email,
        motDePasseHash: await hacher(valeurs.motdepasse),
        role: 'admin',
    });
    console.log(`Administrateur créé : ${valeurs.email}`);
}

main().catch((erreur) => {
    console.error('Erreur :', erreur.message);
    process.exitCode = 1;
}).finally(fermer);
