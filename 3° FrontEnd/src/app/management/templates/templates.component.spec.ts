import { DragDropModule } from '@angular/cdk/drag-drop';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Subject, of, throwError } from 'rxjs';

import { TemplatesComponent } from './templates.component';
import { AtividadeService } from '../../shared/service/atividade.service';
import { JanelaService } from '../../shared/service/janela.service';
import { TemplateService } from '../../shared/service/template.service';

const janela = (idjanela: number, estilo: number): any => ({ idjanela, nome: `J${idjanela}`, ordem: idjanela, subareas: [{ estilo, ocupacoes: [] }] });
const templates: any[] = [
  { idtemplate: 1, nome: 'Default', janela_c: janela(91, 1) },
  { idtemplate: 3, nome: 'Do List', janela_c: janela(93, 3) }
];

describe('TemplatesComponent', () => {
  let component: TemplatesComponent;
  let fixture: ComponentFixture<TemplatesComponent>;
  let atualizar: jasmine.Spy;
  let deleteClick: Subject<any>;
  let closed: Subject<any>;

  // `other`: a window of another activity of the same user.
  const open = async (current: any[], other: any[] = []) => {
    atualizar = jasmine.createSpy().and.callFake((it: any) => of(it));
    await TestBed.configureTestingModule({
      imports: [DragDropModule],
      declarations: [TemplatesComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { idatividade: 1, janelas: current } },
        { provide: MatDialog, useValue: { open: () => {
          deleteClick = new Subject();
          closed = new Subject();
          return { componentInstance: { deleteClick }, afterClosed: () => closed };
        } } },
        { provide: AtividadeService, useValue: {
          pesquisarPorId: () => of({ janelas: current }),
          pesquisarUsuarioPorIdAtividade: () => of({ atividades: [{ janelas: current }, { janelas: other }] })
        } },
        { provide: TemplateService, useValue: { listar: () => of(templates), pesquisarPorId: (id: number) => of(templates.find(it => it.idtemplate == id)) } },
        { provide: JanelaService, useValue: { atualizar } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(TemplatesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };
  const [normal, doList] = templates;
  const apply = (template: any, slot: number, confirm = true) => {
    component.drop({ previousContainer: { data: templates }, previousIndex: templates.indexOf(template),
      container: { data: component.janelas_templates[slot] }, currentIndex: 0 } as any, slot);
    if (confirm) {
      deleteClick.next(undefined);
    }
    closed.next(undefined);
    fixture.detectChanges();
  };

  it('blocks Do List after it is applied, and only it', async () => {
    await open([janela(1, 1), janela(2, 1)]);
    expect(component.isBlocked(doList)).toBeFalse();
    apply(doList, 0);
    expect(component.isBlocked(doList)).toBeTrue();
    expect(component.isBlocked(normal)).toBeFalse();
    expect(fixture.nativeElement.querySelector('.is-blocked').textContent).toContain('Em uso: J1');
    component.drop({ previousContainer: { data: templates }, previousIndex: 1 } as any, 1);
    expect(component.janelas_templates[1]).toEqual([]);
    expect(atualizar).toHaveBeenCalledTimes(1);
  });

  it('is blocked by a window of another activity', async () => {
    await open([janela(1, 1)], [janela(7, 3)]);
    expect(component.isBlocked(doList)).toBeTrue();
    expect(fixture.nativeElement.querySelector('.is-blocked').textContent).toContain('J7');
  });

  it('needs another window', async () => {
    await open([janela(1, 1)]);
    expect(component.isBlocked(doList)).toBeTrue();
    expect(component.isBlocked(normal)).toBeFalse();
    expect(fixture.nativeElement.querySelector('.is-blocked').textContent).toContain('Precisa de outra janela');
  });

  it('accepts a window of another activity as the other one', async () => {
    await open([janela(1, 1)], [janela(7, 1)]);
    expect(component.isBlocked(doList)).toBeFalse();
  });

  it('stays blocked while any window still has it', async () => {
    await open([janela(1, 3), janela(2, 3)]);
    expect(component.doListNames).toBe('J1, J2');
    apply(normal, 0);
    expect(component.isBlocked(doList)).toBeTrue();
    expect(component.doListNames).toBe('J2');
  });

  it('is released when its window gets another template', async () => {
    await open([janela(1, 3), janela(2, 1)]);
    apply(normal, 0);
    expect(component.isBlocked(doList)).toBeFalse();
    expect(fixture.nativeElement.querySelector('.is-blocked')).toBeNull();
  });

  it('is not blocked when cancelled or when saving fails', async () => {
    await open([janela(1, 1), janela(2, 1)]);
    apply(doList, 0, false);
    expect(component.isBlocked(doList)).toBeFalse();
    expect(component.janelas_templates[0]).toEqual([]);
    atualizar.and.returnValue(throwError(() => new Error('offline')));
    apply(doList, 0);
    expect(component.isBlocked(doList)).toBeFalse();
    expect(component.janelas_templates[0]).toEqual([]);
  });
});
