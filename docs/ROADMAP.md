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

## À faire

1. Pipeline : lieux et zones sensibles
2. Pipeline : trajets et voyages
3. Pipeline : export et audit de confidentialité
4. App : socle et décodage
5. App : en-tête
6. App : carte
7. App : horloge, petits multiples, artistes
8. App : frise, replay, voyages
9. Documentation
10. Tests de bout en bout

## Règles

- Les exports bruts restent dans `data/`, hors du dépôt.
- Chaque module arrive avec ses tests, sur des données synthétiques.
- Pas de vue codée sans maquette.
