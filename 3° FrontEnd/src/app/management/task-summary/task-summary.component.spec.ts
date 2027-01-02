import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Store } from '@ngrx/store';
import { of, throwError } from 'rxjs';

import { TaskSummaryComponent } from './task-summary.component';
import { CasualService } from '../../shared/service/casual.service';
import { DataChangesService } from '../../shared/service/data-changes.service';
import { ProjetoService } from '../../shared/service/projeto.service';

describe('TaskSummaryComponent', () => {
  let fixture: ComponentFixture<TaskSummaryComponent>;
  let undated: jasmine.Spy;
  const names = () => Array.from(fixture.nativeElement.querySelectorAll('.name')).map((it: any) => it.textContent);
  const buttons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.refresh'));

  beforeEach(() => {
    undated = jasmine.createSpy().and.returnValue(of([{ nome: 'A' }]));
    TestBed.configureTestingModule({
      declarations: [TaskSummaryComponent],
      providers: [
        { provide: Store, useValue: { select: (key: string) => of(key == 'userReducer' ? { idusuario: 7 } : {}) } },
        { provide: CasualService, useValue: { getRequestLate: () => of([]), getRequestUndefined: undated } },
        { provide: ProjetoService, useValue: { getRequestLate: () => of([]), getRequestUndefined: () => of([]) } }
      ]
    });
  });

  const start = () => {
    fixture = TestBed.createComponent(TaskSummaryComponent);
    fixture.detectChanges();
    tick(1000);
    fixture.detectChanges();
  };

  it('reloads with the button of each panel', fakeAsync(() => {
    start();
    expect(names()).toEqual(['A']);
    expect(buttons().length).toBe(2);
    for (const [index, nome] of ['B', 'C'].entries()) {
      undated.and.returnValue(of([{ nome }]));
      buttons()[index].click();
      fixture.detectChanges();
      expect(buttons()[index].classList).toContain('is-loading');
      tick(1000);
      fixture.detectChanges();
      expect(names()).toEqual([nome]);
      expect(buttons()[index].classList).not.toContain('is-loading');
    }
    fixture.destroy();
  }));

  it('reloads by itself after something is saved', fakeAsync(() => {
    start();
    undated.and.returnValue(of([{ nome: 'B' }]));
    TestBed.inject(DataChangesService).saved$.next();
    tick(1000);
    fixture.detectChanges();
    expect(names()).toEqual(['B']);
    fixture.destroy();
  }));

  it('keeps the list and tells when it cannot reload, and can try again', fakeAsync(() => {
    start();
    undated.and.returnValue(throwError(() => new Error('offline')));
    buttons()[0].click();
    tick(1000);
    fixture.detectChanges();
    expect(names()).toEqual(['A']);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    undated.and.returnValue(of([]));
    buttons()[0].click();
    tick(1000);
    fixture.detectChanges();
    expect(names()).toEqual([]);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy();
  }));
});
