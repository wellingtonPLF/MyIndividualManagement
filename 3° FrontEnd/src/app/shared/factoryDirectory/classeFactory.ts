import {Classe} from "../model/classe";
import {Ocupacao} from "../model/ocupacao";

export class ClasseFactory{
  /**
   * @param ocupacao template occupation to copy from
   * @param ordem    position of the new class
   * @param tipo     subarea type ('casual' | 'projeto' | other)
   * @param index    which class of the template to copy (defaults to the first one).
   *                 It used to be the same value as `ordem`, so adding the class number N copied
   *                 the N-th template class whenever the template happened to have one.
   */
  public static criarClasse(ocupacao: Ocupacao, ordem: number, tipo: string, index: number = 0): Classe{
    const classe = new Classe();
    classe.ordem = ordem;

    if (tipo == 'casual'){
      classe.padrao = 'easy'
    }
    else if(tipo == 'projeto'){
      classe.padrao = 'extreme'
    }
    else{
      classe.padrao = 'any'
    }

    const classes = ocupacao?.classes ?? [];
    const source = classes[index] ?? classes[0];
    // An occupation without classes in the template used to crash here (reading 'nome' of undefined).
    classe.nome = source?.nome ?? 'New';
    classe.objectType = 'Classe';
    return {...classe};
  }
}
