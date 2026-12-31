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
  const column = (key: string) => component.columns.find(it => it.key == key)!;
  const texts = (key: string) => column(key).items.map(it => it.text);

  beforeEach(async () => {
    keys = new Subject();
    dialogRef = { close: jasmine.createSpy(), keydownEvents: () => keys };
    service = {
      pesquisarPorId: () => of({ idtask: 1, nome: 'MeuPort', etiqueta: 'undone', dificuldade: 'extreme', tempo: '12:00:00',
        data: null, information: 'Portfolio', planning: 'Criar pastas\n\n  Prototipagem', fazer: null }),
      pesquisarClassePorIdTask: () => of({ idclasse: 4 }),
      atualizar: jasmine.createSpy().and.callFake((task: any) => of(task))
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

  it('reads one item per line', () => {
    expect(fixture.nativeElement.querySelectorAll('.column').length).toBe(8);
    expect(texts('planning')).toEqual(['Criar pastas', 'Prototipagem']);
    expect(texts('fazer')).toEqual([]);
  });

  it('saves moved, added and still typed items, keeping untouched fields as they were', () => {
    component.moveItem(column('planning'), column('planning').items[0], 'fazer');
    column('bugs').draft = 'Um\nDois';
    component.tempo = '2027-01-15';
    component.updateTask();
    const saved = service.atualizar.calls.mostRecent().args[0];
    expect(saved.planning).toBe('Prototipagem');
    expect(saved.fazer).toBe('Criar pastas');
    expect(saved.bugs).toBe('Um\nDois');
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
    expect(chips().map(it => it.textContent!.trim())).toEqual(['Todos 3', 'Bugs 1', 'Melhorias 0', 'Pendências 0', 'Impedidos 0']);
    chips()[1].click();
    fixture.detectChanges();
    expect(titles()).toEqual(['Bugs']);
    component.updateTask();
    expect(service.atualizar.calls.mostRecent().args[0].planning).toBe('Criar pastas\n\n  Prototipagem');
    chips()[0].click();
    fixture.detectChanges();
    expect(titles().length).toBe(8);
  });

  it('does not rewrite a column that was not changed', () => {
    component.updateTask();
    const saved = service.atualizar.calls.mostRecent().args[0];
    expect(saved.planning).toBe('Criar pastas\n\n  Prototipagem');
    expect(saved.fazer).toBeNull();
    expect(saved.data).toBeNull();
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
      expect(service.atualizar.calls.mostRecent().args[0].bugs).toBe('x');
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
