import { DragDropModule } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { of, throwError } from 'rxjs';

import { ThoseSubareasComponent } from './those-subareas.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { DataService } from '../../shared/service/data.service';
import { JanelaService } from '../../shared/service/janela.service';
import { MensagemService } from '../../shared/service/mensagem.service';
import { SubareaService } from '../../shared/service/subarea.service';
import { TemplateService } from '../../shared/service/template.service';
import { closestGap } from '../../shared/utils/reorder';

describe('closestGap', () => {
  // Two lines: three items, then one.
  const rects = [[0, 0], [100, 0], [200, 0], [0, 50]].map(([x, y]) => new DOMRect(x, y, 90, 40));

  it('finds the gap inside a line', () => {
    expect(closestGap(rects, 10, 20)).toBe(0);
    expect(closestGap(rects, 80, 20)).toBe(1);
    expect(closestGap(rects, 280, 20)).toBe(3);
  });

  it('uses the line under the pointer', () => {
    expect(closestGap(rects, 10, 70)).toBe(3);
    expect(closestGap(rects, 280, 70)).toBe(4);
  });
});

describe('ThoseSubareasComponent order', () => {
  let component: ThoseSubareasComponent;
  let fixture: ComponentFixture<ThoseSubareasComponent>;
  let reordenar: jasmine.Spy;
  let dispatcher: jasmine.Spy;
  const subareas = ['A', 'B', 'C'].map((nome, i) => Object.freeze({ idsubarea: i + 1, objectType: 'Subarea', nome, ordem: i, ocupacoes: [] }));

  beforeEach(async () => {
    reordenar = jasmine.createSpy().and.returnValue(of(null));
    dispatcher = jasmine.createSpy();
    await TestBed.configureTestingModule({
      imports: [FormsModule, DragDropModule],
      declarations: [ThoseSubareasComponent],
      providers: [
        { provide: Store, useValue: { select: () => of({ list: subareas, position: 1, parent: { idjanela: 1 }, fresh: true }), dispatch: () => {} } },
        { provide: JanelaService, useValue: { pesquisarTemplateByIdJanela: () => of({ nome: 'Default' }) } },
        { provide: SubareaService, useValue: { reordenar } },
        { provide: RegistryStore, useValue: { dispatcher } },
        { provide: MensagemService, useValue: { error: () => {} } },
        ...[MatDialog, DataService, TemplateService].map(provide => ({ provide, useValue: {} }))
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ThoseSubareasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('drops a subarea in the chosen gap, keeping the selected one', () => {
    component.dropGap = 3;
    component.dropSubarea({ previousIndex: 0 } as any);
    expect(reordenar).toHaveBeenCalledOnceWith([2, 3, 1]);
    expect(component.selectedSubarea.nome).toBe('B');
    expect(component.index).toBe(0);
    expect(dispatcher.calls.mostRecent().args[2]).toBe(0);
    expect(component.dropGap).toBeUndefined();
  });

  it('does nothing when dropped next to itself', () => {
    component.dropGap = 1;
    component.dropSubarea({ previousIndex: 0 } as any);
    expect(reordenar).not.toHaveBeenCalled();
  });

  it('restores the order when saving fails', () => {
    reordenar.and.returnValue(throwError(() => new Error('offline')));
    component.moverSubarea(1, 0);
    expect(component.subareas.map(it => it.nome)).toEqual(['A', 'B', 'C']);
    expect(component.index).toBe(1);
    expect(dispatcher).not.toHaveBeenCalled();
  });
});
