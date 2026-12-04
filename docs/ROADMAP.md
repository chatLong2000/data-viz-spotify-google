# Feuille de route

Nous avançons par étapes : comprendre les données, dessiner les vues, puis coder.
Chaque étape donne un commit.

## Fait

- Principes : grille pour juger les maquettes (`notebooks/00-principes.py`)
- Exploration Spotify (`notebooks/01-spotify.py`)
- Exploration Timeline (`notebooks/02-timeline.py`)
- Cadrage : question, tâches, données ([CADRAGE.md](CADRAGE.md))
- Maquettes : variantes comparées pour chaque vue ([maquettes/index.html](maquettes/index.html))
- Pipeline : lecture des exports Spotify et Timeline (`scripts/nocturne_data/`)
- Pipeline : jointure des écoutes avec les segments Timeline et heure locale (`join.py`)
- Pipeline : lieux sur une grille, domicile et travail floutés (`privacy.py`, `places.py`)
- Pipeline : trajets colorés par artiste et voyages loin du domicile (`trips.py`, `travel.py`)
- Pipeline : export compact et audit de confidentialité (`build_data.py`, `audit_privacy.py`)
- App : socle Vite, Svelte et TypeScript, décodage et agrégats (`app/src/lib/data/`)
- App : en-tête avec indicateurs, lentille de couleur, légende et puces de filtre (`Header.svelte`)
- App : carte, lieux en halos et trajets en comètes sur une journée type (`MapView.svelte`, `viz/`)

## À faire

1. App : horloge, petits multiples, artistes
2. App : frise, replay, voyages
3. Documentation et panneau Méthode
4. Tests de bout en bout

## Règles

- Les exports bruts restent dans `data/`, hors du dépôt.
- Chaque module arrive avec ses tests, sur des données synthétiques.
- Les coordonnées des tests sont inventées. Un test le vérifie quand `data/` est présent.
- Pas de vue codée sans maquette.
