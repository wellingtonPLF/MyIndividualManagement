import {Coluna} from "./coluna";
import {Task} from "./task";

export class Projeto extends Task{
  information!: string;
  // Only in the answers about one project; saving without it keeps the board.
  colunas?: Array<Coluna>;
}
