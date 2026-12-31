import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { SubareaTemplateComponent } from './subarea-template.component';
import { JanelaService } from '../../shared/service/janela.service';
import { MensagemService } from '../../shared/service/mensagem.service';
import { SubareaService } from '../../shared/service/subarea.service';

const task = (dificuldade: string, etiqueta = 'undone') => ({ dificuldade, etiqueta });

describe('SubareaTemplateComponent', () => {
  let component: SubareaTemplateComponent;
  let fixture: ComponentFixture<SubareaTemplateComponent>;
  let atualizarEstilo: jasmine.Spy;
  let changed: jasmine.Spy;
  const options = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll('.option'));
  const note = () => fixture.nativeElement.querySelector('.note')?.textContent ?? '';

  beforeEach(async () => {
    atualizarEstilo = jasmine.createSpy().and.returnValue(of(null));
    const classes = [
      { ordem: 1, casual: [task('easy')], projeto: [] },
      { ordem: 0, casual: [task('easy'), task('hard'), task('medium', 'success')], projeto: [task('extreme')] }
    ];
    await TestBed.configureTestingModule({
      declarations: [SubareaTemplateComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { idjanela: 1 } },
        { provide: JanelaService, useValue: { pesquisarPorId: () => of({ subareas: [
          { idsubarea: 9, nome: 'Result', ordem: 1, estilo: 3, tipo: 'show', ocupacoes: [] },
          { idsubarea: 5, nome: 'Main', ordem: 0, estilo: 1, tipo: 'casual', ocupacoes: [{ classes }] }
        ] }) } },
        { provide: SubareaService, useValue: { atualizarEstilo } },
        { provide: MensagemService, useValue: { error: () => {} } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(SubareaTemplateComponent);
    component = fixture.componentInstance;
    changed = spyOn(component.changed, 'emit');
    fixture.detectChanges();
  });

  it('changes the style, leaving Do List out', () => {
    expect(options().map(it => it.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    options()[1].click();
    fixture.detectChanges();
    expect(atualizarEstilo).toHaveBeenCalledOnceWith(5, 2, 'casual');
    expect(options().map(it => it.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
    expect(changed.calls.mostRecent().args[0].estilo).toBe(2);
    options()[1].click();
    expect(atualizarEstilo).toHaveBeenCalledTimes(1);
  });

  it('tells how many open tasks do not appear', () => {
    expect(note()).toContain('1 tarefa não aparece');
    options()[1].click();
    fixture.detectChanges();
    // The project, the hard one and the one of the second class.
    expect(note()).toContain('3 tarefas não aparecem');
  });

  it('does not allow projects with classes', () => {
    const projeto: HTMLButtonElement = fixture.nativeElement.querySelectorAll('.types button')[1];
    projeto.click();
    fixture.detectChanges();
    expect(atualizarEstilo).toHaveBeenCalledOnceWith(5, 2, 'projeto');
    expect(options().map(it => it.disabled)).toEqual([true, false]);
  });

  it('shows the subareas in pages', () => {
    const names = () => Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('h3')).map(it => it.textContent);
    const pages = () => fixture.nativeElement.querySelector('.pages');
    expect(pages()).toBeNull();
    component.subareas = Array.from({ length: 8 }, (_, i) => ({ ...component.subareas![0], idsubarea: i, nome: 'S' + i }));
    component.resize(3);
    fixture.detectChanges();
    expect(names()).toEqual(['S0', 'S1', 'S2']);
    pages().querySelector('[aria-label="Página 3"]').click();
    fixture.detectChanges();
    expect(names()).toEqual(['S6', 'S7']);
    expect(pages().textContent).toContain('7-8 de 8');
    expect(pages().querySelector('[aria-label="Próxima página"]').disabled).toBeTrue();
    component.resize(5);
    fixture.detectChanges();
    expect(names()).toEqual(['S5', 'S6', 'S7']);
  });

  it('starts with as many as fit in the dialog', () => {
    expect(SubareaTemplateComponent.fitting(1280, 900)).toBe(3);
    expect(SubareaTemplateComponent.fitting(375, 667)).toBe(2);
    expect(SubareaTemplateComponent.fitting(800, 360)).toBe(1);
  });

  it('keeps the style when saving fails', () => {
    atualizarEstilo.and.returnValue(throwError(() => new Error('offline')));
    options()[1].click();
    fixture.detectChanges();
    expect(component.subareas![0].estilo).toBe(1);
    expect(changed).not.toHaveBeenCalled();
    expect(options()[1].disabled).toBeFalse();
  });
});
