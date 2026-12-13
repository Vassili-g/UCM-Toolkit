/**
 * Les messages de l'interface ([VER-09], [VER-14]) : chaque constat est la carte commune du socle (`creerCarteDeConstat`), avec sa tête,
 * sa ligne Où en objets, son encart (mesure, calques ou détail technique) et les réglages qu'il nomme en actions ; et la liste des
 * messages d'une palette, groupés par sévérité sous un titre qui les compte.
 *
 * Les phrases viennent de `src/i18n/`. La carte est dessinée dans la langue d'à présent et redessinée à chaque changement de langue :
 * le socle écrit ses textes sans les lier, donc l'hôte de la carte porte la liaison.
 */
import type { ActionDeCarte, CarteDeConstat, EncartDeCarte, Mention, Morceau, TypeDAlerte } from '@ucm-kit/core/referentiel';
import type { Severite } from 'ucm-couleur';
import { creerCarteDeConstat, type GestesDeCarte, type TextesDeCarte } from 'ucm-plugin-socle/src/ui/CarteDeConstat';

import type { ConstatIllustre as ConstatEcrit } from '../i18n/fr';
import type { CibleDAction } from '../presentation';
import { lireTexte, memoriserVues, resoudre, type Localisation, type Texte } from './localisation';
import { colorierLaCarte, type RampeDePalette } from './couleursDesConstats';
import { mentionDeCalque } from './mentionsDesCalques';
import { type ConstatIllustre } from './textes';

/** Ce qu'un bloc peut offrir en plus de ses parties. */
export interface OptionsDuBloc {
  /** Les réglages que le message nomme ; chacun devient une action de la carte, la première en bouton bordé. */
  readonly cibles?: readonly CibleDAction[];
  readonly ouvrir?: (cible: CibleDAction) => void;
}

/** Un message prêt à s'afficher : son texte, sa sévérité, ses cibles, et le nombre de contrôles qu'il compte. */
export interface Message {
  readonly severite: Severite;
  readonly constat: ConstatIllustre;
  readonly cibles: readonly CibleDAction[];
  /** Le poids du message dans le compte de son groupe : deux profils manqués comptent deux promesses. */
  readonly compte: number;
}

/** La gravité de la tête que chaque sévérité prend : un blocage bloque, une promesse manquée et une alerte demandent une correction. */
const GRAVITE_DE_LA_SEVERITE: Readonly<Record<Severite, TypeDAlerte>> = {
  bloquant: 'bloquant',
  promesse: 'corriger',
  alerte: 'corriger',
  notice: 'info',
};

export interface OptionsDeCarte {
  readonly id?: string;
  readonly actions?: readonly ActionDeCarte[];
  /** Le titre de l'encart qui porte le détail technique. */
  readonly titreDuDetail?: string;
}

function encartDe(constat: ConstatEcrit, titreDuDetail: string | undefined): EncartDeCarte | undefined {
  if (constat.mesure !== undefined) return constat.mesure;
  if (constat.calques && constat.calques.length > 0) {
    return { forme: 'liste', lignes: constat.calques.map((cite, rang) => [{ mention: mentionDeCalque(cite, rang) }]) };
  }
  if (constat.detail !== undefined) {
    return { forme: 'liste', ...(titreDuDetail === undefined ? {} : { titre: titreDuDetail }), lignes: [[{ texte: constat.detail }]] };
  }
  return undefined;
}

/**
 * La carte d'un constat écrit : la tête par sa sévérité, la ligne Où par ses objets, le titre en gras devant la phrase. Un constat sans
 * objet garde `ou` comme titre et n'a pas de ligne Où.
 */
export function carteDeConstat(constat: ConstatEcrit, severite: Severite, options: OptionsDeCarte = {}): CarteDeConstat {
  const objets: readonly Mention[] = constat.objets ?? [];
  const titre = constat.titre ?? (objets.length === 0 ? constat.ou : undefined);
  const quoi: Morceau[] = [...(titre === undefined ? [] : [{ emphase: titre }, { texte: '. ' }]), ...(constat.quoiMorceaux ?? [{ texte: constat.quoi }])];
  const encart = encartDe(constat, options.titreDuDetail);
  const actions = options.actions ?? [];
  return {
    id: options.id ?? 'constat',
    tete: { gravite: GRAVITE_DE_LA_SEVERITE[severite] },
    ou: objets,
    quoi,
    ...(encart === undefined ? {} : { encart }),
    geste: [...(constat.gesteMorceaux ?? [{ texte: constat.geste }])],
    ...(actions.length === 0 ? {} : { actions }),
  };
}

function construireVues(i18n: Localisation) {
  const { LIBELLES_DES_CIBLES, TEXTES, TEXTES_DE_LA_CARTE, titreDeGroupe } = i18n.messages;

  function paragraphe(texte: Texte): HTMLParagraphElement {
    const element = document.createElement('p');
    i18n.lier(element, 'textContent', texte);
    return element;
  }

  /** Les rampes de la recette que l'interface montre : sans elles, les mentions de palette restent neutres. */
  let rampeDesPalettes: RampeDePalette = () => undefined;

  /** Dessine une carte, ses palettes en couleur. */
  function dessinerLaCarte(carte: CarteDeConstat, gestes: GestesDeCarte = {}): HTMLElement {
    return creerCarteDeConstat(colorierLaCarte(carte, rampeDesPalettes), gestes, textesDeLaCarte());
  }

  /** Les mots de la carte dans la langue d'à présent. */
  const textesDeLaCarte = (): TextesDeCarte => resoudre(TEXTES_DE_LA_CARTE) as TextesDeCarte;

  /**
   * Une carte qui se redessine dans la nouvelle langue : l'hôte lie un attribut dont la lecture dessine la carte, et le changement de
   * langue relit chaque liaison.
   */
  function carteVivante(fabriquer: () => HTMLElement): HTMLDivElement {
    const hote = document.createElement('div');
    hote.className = 'constat-hote';
    i18n.lier(hote, 'data-langue', {
      lire: () => {
        hote.replaceChildren(fabriquer());
        return i18n.langue;
      },
    });
    return hote;
  }

  /**
   * Un message et sa carte. Seul un blocage demande une intervention immédiate : lui seul s'annonce par `role="alert"` ([VER-14]).
   * Les réglages nommés deviennent les actions de la carte, la première en bouton bordé.
   */
  function blocDeConstat(constat: ConstatIllustre, severite: Severite, options: OptionsDuBloc = {}): HTMLDivElement {
    const { cibles, ouvrir } = options;
    return carteVivante(() => {
      const ecrit = resoudre(constat) as ConstatEcrit;
      const actions: ActionDeCarte[] = ouvrir === undefined ? [] : (cibles ?? []).map((cible, rang) => ({
        id: cible,
        libelle: lireTexte(LIBELLES_DES_CIBLES[cible]),
        ...(rang === 0 ? { principale: true } : {}),
      }));
      const carte = dessinerLaCarte(
        carteDeConstat(ecrit, severite, { actions, titreDuDetail: lireTexte(TEXTES.detailTechnique) }),
        { action: (id) => ouvrir?.(id as CibleDAction) },
      );
      if (severite === 'bloquant') carte.setAttribute('role', 'alert');
      return carte;
    });
  }

  const TITRES: Record<Severite, Texte> = {
    bloquant: TEXTES.titrePromesses,
    promesse: TEXTES.titrePromesses,
    alerte: TEXTES.titreAlertes,
    notice: TEXTES.titreNotices,
  };

  /**
   * Les messages d'une palette, groupés par sévérité dans l'ordre reçu, chaque
   * groupe sous son titre et son nombre ([VER-14]).
   */
  function listeDesMessages(messages: readonly Message[], ouvrir: (cible: CibleDAction) => void): HTMLDivElement {
    const liste = document.createElement('div');
    liste.className = 'constats';
    let groupe: Severite | null = null;
    for (const message of messages) {
      if (message.severite !== groupe) {
        groupe = message.severite;
        const severite = message.severite;
        const nombre = messages.filter((autre) => autre.severite === severite).reduce((total, autre) => total + autre.compte, 0);
        const titre = paragraphe(titreDeGroupe(TITRES[severite], nombre));
        titre.className = `constats-titre constats-titre-${severite}`;
        liste.append(titre);
      }
      liste.append(blocDeConstat(message.constat, message.severite, { cibles: message.cibles, ouvrir }));
    }
    return liste;
  }
  return {
    blocDeConstat,
    carteVivante,
    dessinerLaCarte,
    /** L'interface donne les rampes de la recette montrée ; une carte déjà dessinée les prend au prochain dessin. */
    fournirLesRampes: (rampes: RampeDePalette) => { rampeDesPalettes = rampes; },
    listeDesMessages,
    rampeDeLaPalette: (nom: string, intensite?: 'Soft' | 'Vivid') => rampeDesPalettes(nom, intensite),
  };
}

export const creerVuesConstats = memoriserVues(construireVues);
