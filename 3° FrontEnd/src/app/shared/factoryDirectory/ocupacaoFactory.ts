import {Ocupacao} from "../model/ocupacao";
import {ClasseFactory} from "./classeFactory";
import {Subarea} from "../model/subarea";

export class OcupacaoFactory{
  /**
   * @param subarea template subarea to copy from
   * @param ordem   position of the new occupation
   * @param index   which occupation of the template to copy (defaults to the first one)
   */
  public static criarOcupacao(subarea: Subarea, ordem: number, index: number = 0): Ocupacao{
    const ocupacao = new Ocupacao();
    ocupacao.ordem = ordem;

    const ocupacoes = subarea?.ocupacoes ?? [];
    const source = ocupacoes[index] ?? ocupacoes[0];
    ocupacao.nome = source?.nome ?? 'New';
    ocupacao.objectType = 'Ocupacao';

    // Copy every class of the template occupation (only the first one was copied before).
    const classes = source?.classes ?? [];
    if (classes.length == 0) {
      ocupacao.classes.push(ClasseFactory.criarClasse(source, 0, subarea?.tipo));
    }
    for (let i = 0; i < classes.length; i++){
      ocupacao.classes.push(ClasseFactory.criarClasse(source, i, subarea?.tipo, i));
    }
    return {...ocupacao};
  }
}
