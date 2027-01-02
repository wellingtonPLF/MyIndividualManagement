import { DragDropModule } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';

import { CarouselComponent } from './carousel.component';
import { TaskProjectComponent } from '../task-project/task-project.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { CasualService } from '../../shared/service/casual.service';
import { ClasseService } from '../../shared/service/classe.service';
import { DataService } from '../../shared/service/data.service';
import { ProjetoService } from '../../shared/service/projeto.service';
import { TemplateService } from '../../shared/service/template.service';

const project = (idtask: number) => ({ idtask, nome: `P${idtask}`, ordem: idtask, etiqueta: 'undone', dificuldade: 'extreme',
  tempo: '12:00:00', data: null, objectType: 'Task', colunas: [
    { idcoluna: 1, nome: 'Planejamento', cor: '#0067B8', itens: [{ iditem: 1, texto: 'a' }, { iditem: 2, texto: 'b' }] }] });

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
  const rename = (i: number, nome: string): HTMLInputElement => {
    const input = rows()[i].querySelector<HTMLInputElement>('[aria-label="Nome do projeto"]')!;
    input.value = nome;
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    return input;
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
    board().task.etiqueta = 'problem';
    board().updateTask();
    expect(component.lista.map(t => t.etiqueta)).toEqual(['problem', 'undone']);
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

  it('renames a collapsed project without touching its board', () => {
    toggle(0);
    board().columns[0].items.push({ text: 'c' });
    expect(rows()[0].querySelector('[aria-label="Nome do projeto"]')).toBeNull();
    toggle(0);
    rename(0, ' Novo ');
    const sent = atualizar.calls.mostRecent().args[0];
    expect([sent.nome, 'colunas' in sent, sent.classe.idclasse]).toEqual(['Novo', false, 4]);
    expect(component.lista.map(t => t.nome)).toEqual(['Novo', 'P2']);
    toggle(0);
    expect(rows()[0].querySelector('h2')!.textContent).toBe('Novo');
    board().updateTask();
    expect(atualizar.calls.mostRecent().args[0].nome).toBe('Novo');
    expect(atualizar.calls.mostRecent().args[0].colunas[0].itens.length).toBe(3);
  });

  it('keeps the old name when the new one is empty or cannot be saved', () => {
    expect(rename(0, '  ').value).toBe('P1');
    expect(atualizar).not.toHaveBeenCalled();
    atualizar.and.returnValue(throwError(() => new Error('offline')));
    expect(rename(0, 'Novo').value).toBe('P1');
    expect(rows()[0].querySelector('[role="alert"]')).not.toBeNull();
  });

  it('opens a new project right away', () => {
    component.add();
    fixture.detectChanges();
    expect(boards()).toEqual([false, false, true]);
  });

  describe('in the lists of the "Do List" window', () => {
    const casual = { ...project(5), nome: 'C5', dificuldade: 'easy', colunas: undefined };
    let changed: jasmine.Spy;

    beforeEach(() => {
      fixture = TestBed.createComponent(CarouselComponent);
      component = fixture.componentInstance;
      changed = spyOn(component.changed, 'emit');
      Object.assign(component, { objeto: [project(1), casual, project(2)], dificuldade: 'any' });
      component.ngOnChanges();
      fixture.detectChanges();
    });

    it('opens the projects in the page and the other tasks in the dialog', () => {
      expect(rows().length).toBe(2);
      toggle(1);
      expect(boards()).toEqual([false, true]);
      expect(dialog.open).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector('.project-add')).toBeNull();
      const show = spyOn(component, 'openTaskDialog');
      const cards = fixture.nativeElement.querySelectorAll('.card');
      expect(cards.length).toBe(1);
      cards[0].click();
      expect(show).toHaveBeenCalledOnceWith(1, casual as any);
    });

    it('groups tasks and projects under titles only when there are both', () => {
      const titles = () => Array.from(fixture.nativeElement.querySelectorAll('.lane__label'))
        .map((it: any) => it.textContent.replace(/\s+/g, ' ').trim());
      expect(titles()).toEqual(['Tarefas· 1', 'Projetos· 2']);
      component.objeto = [project(1)];
      component.ngOnChanges();
      fixture.detectChanges();
      expect(titles()).toEqual([]);
    });

    it('updates the row and reloads the lists after saving', () => {
      rename(0, 'Novo');
      expect(component.lista.map(t => t.nome)).toEqual(['Novo', 'C5', 'P2']);
      expect(changed).toHaveBeenCalledTimes(1);
    });

    it('removes a project and reloads the lists', () => {
      const deleteClick = new Subject<void>();
      dialog.open.and.returnValue({ componentInstance: { deleteClick }, close: () => {} });
      rows()[0].querySelector<HTMLButtonElement>('.project-row__remove')!.click();
      deleteClick.next();
      expect(component.lista.map(t => t.nome)).toEqual(['C5', 'P2']);
      expect(changed).toHaveBeenCalledTimes(1);
    });
  });
});
