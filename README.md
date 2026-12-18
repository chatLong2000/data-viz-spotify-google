# Bande-son

Bande-son croise un historique d'écoute Spotify et un historique de positions Google Maps Timeline.
L'application montre où, quand, et en mouvement ou à l'arrêt, la musique a été écoutée.

Elle réunit quatre vues liées :

- une carte des lieux et des trajets ;
- une horloge d'écoute par heure et jour de la semaine ;
- une comparaison des contextes, à l'arrêt ou selon le moyen de transport ;
- une frise de la période, avec le replay d'un jour et les voyages.

## Démarrage

Il faut uv et Node 20.19 ou plus récent.

Les exports bruts vont dans `data/` à la racine, qui reste hors du dépôt :

```
data/google/Timeline.json
data/Spotify Extended Streaming History/Streaming_History_Audio_*.json
```

Ensuite :

```bash
uv sync                # environnement Python
cd app
npm install
npm run data           # pipeline : data/ vers app/public/data/
npm run dev            # http://localhost:5173
npm run build          # site statique dans app/dist
```

## Tests

| Commande | Rôle |
|---|---|
| `cd scripts && ../.venv/bin/pytest --cov=bande_son_data` | tests du pipeline |
| `cd app && npm test` | tests de l'app |
| `cd app && npx playwright install chromium && npm run e2e` | tests de bout en bout |
| `cd app && npm run check` | vérification des types |
| `cd app && npm run audit` | audit de confidentialité des fichiers générés |

Les tests utilisent des données synthétiques aux coordonnées inventées.
Les tests de bout en bout servent à l'app un jeu inventé (`app/e2e/dataset.ts`) à la place de `data/`.
Quand `data/` est présent, `scripts/tests/test_no_real_coordinates.py` vérifie qu'aucune vraie coordonnée de lieu sensible n'apparaît dans le code.

## Structure

```
notebooks/      exploration des données (marimo)
scripts/        pipeline : lecture, jointure, lieux, trajets, export, audit
app/            application Svelte, TypeScript, MapLibre, deck.gl et D3
docs/           cadrage, maquettes et feuille de route
```

## Vie privée

`data/` n'est jamais versionné.
Le pipeline retire les adresses IP et les identifiants.
Il place le domicile et le lieu de travail sur une grille d'environ 1 km et retire tout point situé dans les cellules voisines.
Les fichiers générés dans `app/public/data/` restent aussi hors du dépôt.
Avant toute publication, `npm run audit` doit passer sans erreur.
