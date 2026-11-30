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

## À faire

1. Pipeline : jointure écoutes et positions
2. Pipeline : lieux et zones sensibles
3. Pipeline : trajets et voyages
4. Pipeline : export et audit de confidentialité
5. App : socle et décodage
6. App : en-tête
7. App : carte
8. App : horloge, petits multiples, artistes
9. App : frise, replay, voyages
10. Documentation
11. Tests de bout en bout

## Règles

- Les exports bruts restent dans `data/`, hors du dépôt.
- Chaque module arrive avec ses tests, sur des données synthétiques.
- Pas de vue codée sans maquette.
