import { DragDropModule } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';

import { TaskProjectComponent } from './task-project.component';
import { ProjetoService } from '../../shared/service/projeto.service';

describe('TaskProjectComponent', () => {
  let component: TaskProjectComponent;
  let fixture: ComponentFixture<TaskProjectComponent>;
  let service: any;
  let dialogRef: any;
  let keys: Subject<KeyboardEvent>;
  const NAMES: any = { planning: 'Planejamento', fazer: 'A Fazer', pendencia: 'Pendências', bugs: 'Bugs', feito: 'Feito' };
  const column = (key: string) => component.columns.find(it => it.nome == (NAMES[key] ?? key))!;
  const sentColumns = () => service.atualizar.calls.mostRecent().args[0].colunas;
  const keyOf = (nome: string) => Object.keys(NAMES).find(key => NAMES[key] == nome) ?? nome;
  const button = (text: string): HTMLButtonElement => Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'))
    .find(it => (it.textContent + ' ' + it.getAttribute('aria-label')).includes(text))!;
  const sent = () => sentColumns().reduce((all: any[], it: any) =>
    [...all, ...it.itens.map((item: any) => [keyOf(it.nome), item.iditem, item.texto])], []);
  const texts = (key: string) => column(key).items.map(it => it.text);

  beforeEach(async () => {
    keys = new Subject();
    dialogRef = { close: jasmine.createSpy(), keydownEvents: () => keys };
    service = {
      pesquisarPorId: () => of({ idtask: 1, nome: 'MeuPort', etiqueta: 'undone', dificuldade: 'extreme', tempo: '12:00:00',
        data: null, information: 'Portfolio', colunas: Object.values<string>(NAMES).map((nome, index) => ({
          idcoluna: index + 1, nome, cor: '#0067B8', itens: index > 0 ? [] :
            [{ iditem: 11, texto: 'Criar pastas' }, { iditem: 12, texto: 'Prototipagem' }] })) }),
      pesquisarClassePorIdTask: () => of({ idclasse: 4 }),
      atualizar: jasmine.createSpy().and.callFake((task: any) =>
        of({ ...task, colunas: task.colunas.map((it: any, index: number) => ({ ...it, idcoluna: it.idcoluna ?? 50 + index,
          itens: it.itens.map((item: any, position: number) => ({ ...item, iditem: item.iditem ?? 100 + position })) })) }))
    };
    await TestBed.configureTestingModule({
      imports: [FormsModule, DragDropModule],
      declarations: [TaskProjectComponent],
      providers: [
        { provide: ProjetoService, useValue: service },
        { provide: MatDialog, useValue: {} },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { datakey: 1 } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(TaskProjectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('puts each item in its column', () => {
    expect(fixture.nativeElement.querySelectorAll('.column').length).toBe(6);
    expect(texts('planning')).toEqual(['Criar pastas', 'Prototipagem']);
    expect(texts('fazer')).toEqual([]);
  });

  it('saves moved, added and still typed items', () => {
    component.moveItem(column('planning'), column('planning').items[0], column('fazer'));
    column('bugs').draft = 'Um\nDois';
    component.tempo = '2027-01-15';
    component.updateTask();
    const saved = service.atualizar.calls.mostRecent().args[0];
    expect(sent()).toEqual([['planning', 12, 'Prototipagem'], ['fazer', 11, 'Criar pastas'],
      ['bugs', undefined, 'Um'], ['bugs', undefined, 'Dois']]);
    expect(saved.information).toBe('Portfolio');
    expect(saved.classe).toEqual({ idclasse: 4 });
    expect(saved.data.getDate()).toBe(15);
    expect(dialogRef.close).toHaveBeenCalled();
  });

  it('filters the board by column and counts the items', () => {
    const chips = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.filter'));
    const titles = () => Array.from(fixture.nativeElement.querySelectorAll('.column h2')).map((it: any) => it.textContent);
    column('bugs').items.push({ text: 'x' });
    fixture.detectChanges();
    expect(chips().map(it => it.textContent!.trim())).toEqual(['Todos 3', 'Planejamento 2', 'A Fazer 0', 'Pendências 0', 'Bugs 1', 'Feito 0']);
    chips()[4].click();
    fixture.detectChanges();
    expect(titles()).toEqual(['Bugs']);
    component.updateTask();
    expect(sent().length).toBe(3);
    chips()[0].click();
    fixture.detectChanges();
    expect(titles().length).toBe(6);
  });

  it('does not show an empty board when the server does not send the items', () => {
    service.pesquisarPorId = () => of({ idtask: 1, nome: 'MeuPort', planning: 'Criar pastas' });
    fixture = TestBed.createComponent(TaskProjectComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.load-error')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.board')).toBeNull();
  });

  it('edits an item on click and saves it when the focus leaves', fakeAsync(() => {
    document.body.appendChild(fixture.nativeElement);
    fixture.nativeElement.querySelector('.item__text').click();
    fixture.detectChanges();
    tick();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.item__input');
    expect(document.activeElement).toBe(input);
    input.value = 'Editado';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    tick(200);
    fixture.detectChanges();
    expect(texts('planning')).toEqual(['Editado', 'Prototipagem']);
    expect(fixture.nativeElement.querySelector('.item__input')).toBeNull();
    tick(500);
  }));

  it('creates a column with the typed name and keeps its id', () => {
    button('+ Nova coluna').click();
    fixture.detectChanges();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.column__name');
    input.value = ' Testes ';
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.column__edit')).toBeNull();
    // A color that no other column uses.
    expect(column('Testes').cor).toBe('#7A3EB8');
    component.moveItem(column('planning'), column('planning').items[0], column('Testes'));
    component.updateTask();
    expect(sentColumns()[5]).toEqual({ idcoluna: undefined, nome: 'Testes', cor: '#7A3EB8', itens: [{ iditem: 11, texto: 'Criar pastas' }] });
    component.updateTask();
    expect(sentColumns()[5].idcoluna).toBe(55);
  });

  it('gives up a new column without a name, and keeps the old name of the others', () => {
    component.addColumn();
    component.closeColumn();
    expect(component.columns.length).toBe(5);
    const bugs = column('bugs');
    component.editColumn(bugs);
    bugs.nome = ' ';
    component.closeColumn();
    expect(bugs.nome).toBe('Bugs');
    component.editColumn(bugs);
    bugs.nome = 'Erros';
    bugs.cor = '#475569';
    component.cancelColumn(new Event('keydown'));
    expect([bugs.nome, bugs.cor]).toEqual(['Bugs', '#0067B8']);
    expect(component.dirty).toBeFalse();
  });

  it('moves and removes columns, asking when there are items', () => {
    const confirm = spyOn(window, 'confirm').and.returnValue(false);
    component.shiftColumn(column('fazer'), -1);
    component.removeColumn(column('planning'));
    component.removeColumn(column('bugs'));
    expect(confirm).toHaveBeenCalledTimes(1);
    component.updateTask();
    expect(sentColumns().map((it: any) => it.nome)).toEqual(['A Fazer', 'Planejamento', 'Pendências', 'Feito']);
  });

  it('stays open when saving fails', () => {
    service.atualizar.and.returnValue(throwError(() => new Error('offline')));
    component.updateTask();
    fixture.detectChanges();
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.error')).not.toBeNull();
  });

  describe('inside the occupation', () => {
    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [FormsModule, DragDropModule], declarations: [TaskProjectComponent],
        providers: [{ provide: ProjetoService, useValue: service }, { provide: MatDialog, useValue: {} }]
      });
      fixture = TestBed.createComponent(TaskProjectComponent);
      component = fixture.componentInstance;
      component.taskId = 1;
      fixture.detectChanges();
    });

    it('stays open and clean after saving', () => {
      column('bugs').items.push({ text: 'x' });
      expect(component.dirty).toBeTrue();
      component.updateTask();
      expect(component.dirty).toBeFalse();
      expect(component.saving).toBeFalse();
      fixture.destroy();
      expect(service.atualizar).toHaveBeenCalledTimes(1);
    });

    it('keeps the id of an item created by a previous save', () => {
      column('bugs').items.push({ text: 'x' });
      component.updateTask();
      component.moveItem(column('bugs'), column('bugs').items[0], column('feito'));
      component.updateTask();
      expect(sent()[2]).toEqual(['feito', 100, 'x']);
    });

    it('restores the saved board when the changes are discarded', () => {
      spyOn(window, 'confirm').and.returnValue(true);
      const cancelled = spyOn(component.cancelled, 'emit');
      column('planning').items = [];
      component.cancel();
      expect(texts('planning')).toEqual(['Criar pastas', 'Prototipagem']);
      expect(cancelled).toHaveBeenCalled();
    });

    it('saves pending changes when the occupation is left', () => {
      column('bugs').draft = 'x';
      fixture.destroy();
      expect(sent()[2]).toEqual(['bugs', undefined, 'x']);
    });

    it('does not save when nothing changed', () => {
      fixture.destroy();
      expect(service.atualizar).not.toHaveBeenCalled();
    });
  });

  it('asks before discarding changes', () => {
    const confirm = spyOn(window, 'confirm').and.returnValue(false);
    column('bugs').draft = 'x';
    keys.next(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(confirm).toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
    column('bugs').draft = '';
    component.cancel();
    expect(dialogRef.close).toHaveBeenCalled();
  });
});
