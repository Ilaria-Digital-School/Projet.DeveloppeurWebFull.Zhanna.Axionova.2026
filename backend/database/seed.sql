-- Données initiales : ce qui était écrit « en dur » dans le HTML du site.
-- Relu à chaque démarrage : "INSERT OR IGNORE" saute les lignes qui existent déjà
-- (code, nom ou slug identiques), donc rien n'est jamais dupliqué.
-- Aucun compte n'est créé ici : l'administrateur se crée avec « npm run create-admin ».

INSERT OR IGNORE INTO objectifs (code, libelle) VALUES
    ('perte_de_poids',          'Perte de poids'),
    ('renforcement_musculaire', 'Musculation'),
    ('nutrition',               'Nutrition & Santé');

INSERT OR IGNORE INTO formules (nom, prix_mensuel, description, est_populaire) VALUES
    ('Découverte', 0.00,  'Bilan personnalisé et accès au quiz santé', 0),
    ('Basic',      9.90,  'Accès illimité aux vidéos, suivi de progression, 1 ebook offert', 1),
    ('Premium',    19.90, 'Tout le contenu Basic, coaching nutritionnel, support 24h/7j', 0);

INSERT OR IGNORE INTO programmes (slug, titre, description, contenu, image, duree_semaines, niveau, objectif_id) VALUES
    ('prise-de-masse', 'Prise de masse',
     'Un programme intensif de 12 semaines pour maximiser votre volume musculaire.',
     'Quatre séances de musculation par semaine, organisées par groupes musculaires (haut du corps, jambes, poussée, tirage). La charge augmente progressivement toutes les deux semaines. Un plan alimentaire riche en protéines et un suivi de la récupération (sommeil, étirements) sont inclus pour t''aider à prendre du muscle sans te blesser.',
     'volume.jpg', 12, 'intermediaire',
     (SELECT id FROM objectifs WHERE code = 'renforcement_musculaire')),
    ('nutrition-pro', 'Nutrition Pro',
     'Plans alimentaires personnalisés pour accompagner vos efforts physiques.',
     'Un accompagnement alimentaire pas à pas : calcul de tes besoins, menus de la semaine, liste de courses et recettes simples. Chaque semaine, tu ajustes ton plan avec ton coach selon tes résultats et ton énergie. Aucun aliment n''est interdit : on cherche un équilibre que tu peux tenir dans la durée.',
     'nutrition.jpg', 8, 'debutant',
     (SELECT id FROM objectifs WHERE code = 'nutrition')),
    ('seche-cardio', 'Sèche / Cardio',
     'Brûlez les graisses tout en conservant votre énergie et votre muscle.',
     'Un mélange de cardio (marche rapide, vélo, course à intervalles) et de renforcement musculaire pour perdre du gras en gardant ton muscle. Trois à cinq séances par semaine, avec des durées et des intensités qui montent doucement. Les conseils nutrition t''aident à manger assez pour rester en forme pendant la sèche.',
     'cardio.jpg', 10, 'intermediaire',
     (SELECT id FROM objectifs WHERE code = 'perte_de_poids'));
