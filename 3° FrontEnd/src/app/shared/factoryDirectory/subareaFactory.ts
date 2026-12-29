import {Subarea} from "../model/subarea";
import {Template} from "../model/template";
import {OcupacaoFactory} from "./ocupacaoFactory";

export class SubareaFactory{
  /**
   * @param template template to copy from
   * @param ordem    position of the new subarea
   * @param index    which subarea of the template to copy (defaults to the first one).
   *                 Before, `ordem` was also used as this index: adding the 2nd subarea from a
   *                 template with several subareas copied "Diarias", the 3rd "Lengthy" (projeto)...
   */
  public static criarSubarea(template: Template, ordem: number, index: number = 0): Subarea{
    const subarea = new Subarea();
    subarea.ordem = ordem;

    const subareas = template?.janela_c?.subareas ?? [];
    const subareaTemplate = subareas[index] ?? subareas[0];
    subarea.objectType = 'Subarea';
    if (subareaTemplate == undefined) {
      return {...subarea};
    }
    subarea.nome = subareaTemplate.nome;
    subarea.tipo = subareaTemplate.tipo;
    subarea.estilo = subareaTemplate.estilo;

    const ocupacoes = subareaTemplate.ocupacoes ?? [];
    for (let i = 0; i < ocupacoes.length; i++){
      subarea.ocupacoes.push(OcupacaoFactory.criarOcupacao(subareaTemplate, i, i));
    }
    return {...subarea};
  }
}
