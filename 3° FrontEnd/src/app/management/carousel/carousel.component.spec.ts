import { DragDropModule } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of } from 'rxjs';

import { CarouselComponent } from './carousel.component';
import { TaskProjectComponent } from '../task-project/task-project.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { CasualService } from '../../shared/service/casual.service';
import { ClasseService } from '../../shared/service/classe.service';
import { DataService } from '../../shared/service/data.service';
import { ProjetoService } from '../../shared/service/projeto.service';
import { TemplateService } from '../../shared/service/template.service';

const project = (idtask: number) => ({ idtask, nome: `P${idtask}`, ordem: idtask, etiqueta: 'undone', dificuldade: 'extreme',
  tempo: '12:00:00', data: null, objectType: 'Task', planning: 'a\nb' });

describe('CarouselComponent with projects', () => {
  let component: CarouselComponent;
  let fixture: ComponentFixture<CarouselComponent>;
  let dialog: { open: jasmine.Spy };
  let atualizar: jasmine.Spy;
  let remover: jasmine.Spy;

  beforeEach(async () => {
    dialog = { open: jasmine.createSpy() };
    atualizar = jasmine.createSpy().and.callFake((task: any) => of({ ...task, classe: undefined }));
    remover = jasmine.createSpy().and.returnValue(of(null));
    const classe = { idclasse: 4, objectType: 'Classe', ordem: 0, projeto: Object.freeze([project(1), project(2)]), casual: [] };
    await TestBed.configureTestingModule({
      imports: [FormsModule, DragDropModule],
      declarations: [CarouselComponent, TaskProjectComponent],
      providers: [
        { provide: MatDialog, useValue: dialog },
        { provide: ClasseService, useValue: { pesquisarPorId: () => of(classe) } },
        { provide: ProjetoService, useValue: {
          pesquisarPorId: (id: number) => of(project(id)),
          pesquisarClassePorIdTask: () => of({ idclasse: 4 }),
          atualizar, remover,
          inserir: (task: any) => of({ ...project(3), nome: task.nome })
        } },
        ...[RegistryStore, DataService, TemplateService, CasualService].map(provide => ({ provide, useValue: {} }))
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(CarouselComponent);
    component = fixture.componentInstance;
    Object.assign(component, { objeto: Object.freeze(classe), subareaTipo: 'projeto', dificuldade: 'extreme' });
    component.ngOnChanges();
    fixture.detectChanges();
  });

  const rows = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll('.project-row'));
  const toggle = (i: number) => {
    rows()[i].querySelector<HTMLButtonElement>('.project-row__toggle')!.click();
    fixture.detectChanges();
  };
  const boards = () => rows().map(row => {
    const board = row.querySelector<HTMLElement>('app-task-project');
    return board != null && !board.hidden;
  });
  const board = () => fixture.debugElement.query(d => d.name == 'app-task-project').componentInstance as TaskProjectComponent;

  it('opens one board at a time in the page, without a dialog', () => {
    expect(boards()).toEqual([false, false]);
    toggle(0);
    expect(boards()).toEqual([true, false]);
    toggle(1);
    expect(boards()).toEqual([false, true]);
    expect(dialog.open).not.toHaveBeenCalled();
  });

  it('keeps unsaved changes while the project is collapsed', () => {
    toggle(0);
    board().columns[0].items.push({ text: 'c' });
    fixture.detectChanges();
    toggle(0);
    expect(rows()[0].textContent).toContain('Não salvo');
    toggle(0);
    expect(board().columns[0].items.length).toBe(3);
  });

  it('updates the row after saving and hides a finished project', () => {
    toggle(0);
    board().task.nome = 'Novo';
    board().updateTask();
    expect(component.lista.map(t => t.nome)).toEqual(['Novo', 'P2']);
    board().task.etiqueta = 'success';
    board().updateTask();
    fixture.detectChanges();
    expect(rows().length).toBe(1);
  });

  it('removes a collapsed project from its row, without saving its pending changes', () => {
    const deleteClick = new Subject<void>();
    const close = jasmine.createSpy();
    dialog.open.and.returnValue({ componentInstance: { deleteClick }, close });
    toggle(0);
    expect(rows()[0].querySelector('.project-row__remove')).toBeNull();
    expect(rows()[0].querySelector('[aria-label="Remover projeto"]')).toBeNull();
    board().columns[0].items.push({ text: 'c' });
    toggle(0);
    rows()[0].querySelector<HTMLButtonElement>('.project-row__remove')!.click();
    expect(remover).not.toHaveBeenCalled();
    deleteClick.next();
    fixture.detectChanges();
    expect(remover).toHaveBeenCalledOnceWith('1');
    expect(close).toHaveBeenCalled();
    expect(component.lista.map(t => t.nome)).toEqual(['P2']);
    expect(atualizar).not.toHaveBeenCalled();
  });

  it('opens a new project right away', () => {
    component.add();
    fixture.detectChanges();
    expect(boards()).toEqual([false, false, true]);
  });
});
