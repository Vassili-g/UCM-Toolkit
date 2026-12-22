/** Le domaine Configuration sans Worker : le sandbox calcule la page Library lui-même, comme son repli. */
import { creerControlesDistants } from '../../src/nomenclature/controlesDistants';
import { traiterAvec } from '../../src/sandbox/configuration';

export const traiter = traiterAvec(() => creerControlesDistants({ port: null, noter: () => {} }));
