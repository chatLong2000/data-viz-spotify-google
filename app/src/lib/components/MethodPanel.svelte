<script lang="ts">
  import { percent } from '../labels'

  interface Props {
    open: boolean
    matchRate: number
    onClose: () => void
  }

  let { open, matchRate, onClose }: Props = $props()
  let dialog: HTMLDialogElement

  $effect(() => {
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  })
</script>

<dialog bind:this={dialog} onclose={onClose} aria-labelledby="method-title">
  <header>
    <h2 id="method-title">Méthode</h2>
    <button class="close" onclick={onClose} aria-label="Fermer">×</button>
  </header>
  <div class="body">
    <section>
      <h3>Les données</h3>
      <p>
        Nocturne croise l'historique d'écoute Spotify et l'historique de positions Google Maps Timeline. Chaque écoute
        est rattachée à la visite ou au déplacement qui contient son milieu. {percent(matchRate)} des écoutes trouvent ainsi
        un lieu ou un trajet.
      </p>
    </section>
    <section>
      <h3>Lire la carte</h3>
      <ul>
        <li>Chaque halo est un lieu. Son aire suit le temps d'écoute passé à cet endroit.</li>
        <li>
          La couleur dépend de la lentille : l'artiste le plus écouté parmi les trois suivis, en gris pour les autres, ou
          l'heure moyenne d'écoute, du bleu de la nuit à l'ambre de midi.
        </li>
        <li>Les comètes rejouent les trajets sur une journée type. Leur traîne prend la couleur du morceau qui jouait.</li>
        <li>Un clic sur un lieu ou un contexte filtre toutes les vues. Sur la frise, un glissé choisit une période.</li>
      </ul>
    </section>
    <section>
      <h3>Limites</h3>
      <ul>
        <li>
          Il manque les positions de 2024 : l'historique Timeline a été perdu au passage au stockage sur le téléphone. La
          frise hachure cette période.
        </li>
        <li>
          Les visites viennent des estimations de Google et peuvent être fausses. Un morceau « passé » reprend l'indicateur
          de Spotify. L'heure locale est déduite du trajet ou, à défaut, du pays de l'écoute.
        </li>
        <li>
          Le domicile et le lieu de travail sont placés sur une grille d'environ 1 km, et les trajets sont coupés autour
          d'eux. Aucune adresse IP ni aucun identifiant n'est exporté.
        </li>
      </ul>
    </section>
  </div>
</dialog>

<style>
  dialog {
    width: min(640px, calc(100vw - 32px));
    max-height: calc(100vh - 64px);
    padding: 0;
    border: 1px solid var(--hairline-strong);
    border-radius: var(--radius-lg);
    background: var(--surface-raised);
    color: var(--ink);
    box-shadow: 0 40px 120px -30px rgba(0, 0, 0, 0.9);
  }

  dialog::backdrop {
    background: rgba(4, 5, 10, 0.6);
    backdrop-filter: blur(4px);
  }

  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 18px 22px 8px;
  }

  h2 {
    margin: 0;
    font-family: var(--font-display);
    font-weight: 400;
    font-size: var(--text-xl);
    color: var(--moon);
  }

  h3 {
    margin: 0 0 6px;
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .body {
    display: grid;
    gap: 16px;
    padding: 8px 22px 22px;
    overflow: auto;
    font-size: var(--text-sm);
    color: var(--ink-2);
  }

  ul {
    display: grid;
    gap: 4px;
    margin: 0;
    padding-left: 18px;
  }

  p {
    margin: 0;
  }

  .close {
    width: 32px;
    height: 32px;
    border: 1px solid var(--hairline);
    border-radius: 50%;
    background: transparent;
    color: var(--ink-2);
    font-size: 18px;
    cursor: pointer;
  }

  .close:hover {
    color: var(--ink);
  }
</style>
