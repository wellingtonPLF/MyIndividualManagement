import {Item} from "./item";

/** Column of the board of a project. */
export interface Coluna {
  // Empty until the board is saved for the first time.
  idcoluna?: number | null;
  nome: string;
  cor: string;
  ordem?: number;
  itens: Array<Item>;
}
