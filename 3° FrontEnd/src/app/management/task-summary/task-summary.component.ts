import { Component, OnDestroy, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { EMPTY, Subscription, catchError, combineLatest, debounceTime, distinctUntilChanged, filter, forkJoin, map, startWith, switchMap } from 'rxjs';
import { CasualService } from 'src/app/shared/service/casual.service';
import { ProjetoService } from 'src/app/shared/service/projeto.service';

interface SummaryItem { nome: string; data?: string; }

/**
 * Side panel of the main screen: tasks that are late ("Pendentes") and tasks without a date
 * ("Indefinidos"), for the logged user. It reloads (debounced) whenever the activity tree in the
 * store changes, which happens after every edit.
 */
@Component({
  selector: 'app-task-summary',
  templateUrl: './task-summary.component.html',
  styleUrls: ['./task-summary.component.scss']
})
export class TaskSummaryComponent implements OnInit, OnDestroy {
  late: Array<SummaryItem> = [];
  undated: Array<SummaryItem> = [];
  loaded = false;
  private subscription?: Subscription;

  constructor(private store: Store<any>, private casualService: CasualService, private projetoService: ProjetoService) {}

  ngOnInit(): void {
    const usuarioID$ = this.store.select('userReducer').pipe(
      map((user: any) => user?.idusuario),
      filter(id => !!id),
      distinctUntilChanged()
    );
    const changes$ = this.store.select('activityReducer').pipe(debounceTime(500), startWith(undefined));

    this.subscription = combineLatest([usuarioID$, changes$]).pipe(
      switchMap(([usuarioID]) => forkJoin([
        this.casualService.getRequestLate(usuarioID),
        this.projetoService.getRequestLate(usuarioID),
        this.casualService.getRequestUndefined(usuarioID),
        this.projetoService.getRequestUndefined(usuarioID)
      ]).pipe(catchError(() => EMPTY)))
    ).subscribe(([casualLate, projetoLate, casualUndefined, projetoUndefined]) => {
      this.late = [...casualLate, ...projetoLate].map(t => ({ nome: t.nome, data: this.formatDate(t.data) }));
      this.undated = [...casualUndefined, ...projetoUndefined].map(t => ({ nome: t.nome }));
      this.loaded = true;
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  private formatDate(data: any): string {
    const match = typeof data == 'string' ? data.match(/^(\d{4})-(\d{2})-(\d{2})/) : null;
    const date = match ? new Date(+match[1], +match[2] - 1, +match[3]) : new Date(data);
    return isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
  }
}
