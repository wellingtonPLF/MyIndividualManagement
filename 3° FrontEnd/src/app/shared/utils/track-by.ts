/**
 * trackBy for *ngFor over domain entities (Atividade, Janela, Subarea, Ocupacao, Classe, Task).
 *
 * The lists are re-fetched / re-created after almost every action, so without a trackBy
 * Angular destroys and recreates every row (and every child component, such as the carousels,
 * losing their internal state) on each refresh.
 */
export function trackByEntity(index: number, item: any): any {
  if (item == null) {
    return index;
  }
  const id = item.idtask ?? item.idclasse ?? item.idocupacao ?? item.idsubarea
    ?? item.idjanela ?? item.idatividade ?? item.idusuario;
  return `${item.objectType ?? ''}:${id ?? ''}:${item.ordem ?? index}`;
}

export function trackByIndex(index: number): number {
  return index;
}
