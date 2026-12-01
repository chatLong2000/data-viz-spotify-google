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

## À faire

1. Pipeline : export et audit de confidentialité
2. App : socle et décodage
3. App : en-tête
4. App : carte
5. App : horloge, petits multiples, artistes
6. App : frise, replay, voyages
7. Documentation
8. Tests de bout en bout

## Règles

- Les exports bruts restent dans `data/`, hors du dépôt.
- Chaque module arrive avec ses tests, sur des données synthétiques.
- Pas de vue codée sans maquette.
