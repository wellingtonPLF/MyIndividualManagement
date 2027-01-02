import { Component, OnDestroy, OnInit } from '@angular/core';
import { Store } from '@ngrx/store';
import { EMPTY, Subject, Subscription, catchError, combineLatest, debounceTime, distinctUntilChanged, filter, forkJoin, map, merge, startWith, switchMap, timer } from 'rxjs';
import { CasualService } from 'src/app/shared/service/casual.service';
import { DataChangesService } from 'src/app/shared/service/data-changes.service';
import { ProjetoService } from 'src/app/shared/service/projeto.service';

interface SummaryItem { nome: string; data?: string; }

/**
 * Side panel of the main screen: tasks that are late ("Pendentes") and tasks without a date
 * ("Indefinidos"), for the logged user. It reloads (debounced) whenever the activity tree in the
 * store changes or something is saved on the server, and with the button of the panels.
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
  loading = false;
  error = false;
  private refresh$ = new Subject<void>();
  private subscription?: Subscription;

  constructor(private store: Store<any>, private casualService: CasualService, private projetoService: ProjetoService,
              private dataChanges: DataChangesService) {}

  ngOnInit(): void {
    const usuarioID$ = this.store.select('userReducer').pipe(
      map((user: any) => user?.idusuario),
      filter(id => !!id),
      distinctUntilChanged()
    );
    const changes$ = merge(this.store.select('activityReducer'), this.dataChanges.saved$).pipe(debounceTime(500));

    this.subscription = combineLatest([usuarioID$, merge(changes$, this.refresh$).pipe(startWith(undefined))]).pipe(
      switchMap(([usuarioID]) => forkJoin([
        this.casualService.getRequestLate(usuarioID),
        this.projetoService.getRequestLate(usuarioID),
        this.casualService.getRequestUndefined(usuarioID),
        this.projetoService.getRequestUndefined(usuarioID),
        // Long enough to see that the button did something.
        timer(this.loading ? 400 : 0)
      ]).pipe(catchError(() => {
        this.loading = false;
        this.error = true;
        return EMPTY;
      })))
    ).subscribe(([casualLate, projetoLate, casualUndefined, projetoUndefined]) => {
      this.late = [...casualLate, ...projetoLate].map(t => ({ nome: t.nome, data: this.formatDate(t.data) }));
      this.undated = [...casualUndefined, ...projetoUndefined].map(t => ({ nome: t.nome }));
      this.loaded = true;
      this.loading = false;
      this.error = false;
    });
  }

  /** Both lists: a task can go from one to the other. */
  refresh(): void {
    this.loading = true;
    this.refresh$.next();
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
