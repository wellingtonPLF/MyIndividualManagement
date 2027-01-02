import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { BehaviorSubject, EMPTY, of } from 'rxjs';

import { CarouselComponent } from '../carousel/carousel.component';
import { OcupacaoGeralComponent } from './ocupacao-geral.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { CasualService } from '../../shared/service/casual.service';
import { ClasseService } from '../../shared/service/classe.service';
import { DataService } from '../../shared/service/data.service';
import { OcupacaoService } from '../../shared/service/ocupacao.service';
import { ProjetoService } from '../../shared/service/projeto.service';
import { SubareaService } from '../../shared/service/subarea.service';
import { TemplateService } from '../../shared/service/template.service';
import { FuncShareService } from '../../shared/utils/func-share.service';

const deepFreeze = (value: any): any => {
  Object.values(value).forEach(item => item && typeof item == 'object' && deepFreeze(item));
  return Object.freeze(value);
};
const task = (idtask: number, dificuldade: string) =>
  ({ idtask, dificuldade, nome: `T${idtask}`, ordem: idtask, etiqueta: 'undone', objectType: 'Casual' });
const classe = (idclasse: number, casual: any[]) =>
  ({ idclasse, nome: `C${idclasse}`, ordem: idclasse, objectType: 'Classe', casual, projeto: [] });
const ocupacao = (idocupacao: number, classes: any[]) =>
  ({ idocupacao, nome: `O${idocupacao}`, ordem: idocupacao, objectType: 'Ocupacao', classes });

describe('OcupacaoGeralComponent', () => {
  let component: OcupacaoGeralComponent;
  let fixture: ComponentFixture<OcupacaoGeralComponent>;
  let store: { select: any, dispatch: jasmine.Spy };
  let atualizar: jasmine.Spy;
  let registry: { dispatcher: jasmine.Spy };

  beforeEach(async () => {
    // Frozen, like everything NgRx hands out in development mode.
    const state = deepFreeze({
      fresh: true, local: false, position: 0,
      parent: { idsubarea: 1, ordem: 0, tipo: 'casual', estilo: 1 },
      list: [ocupacao(1, [classe(1, [task(1, 'easy')]), classe(2, [task(2, 'hard')])]), ocupacao(2, [classe(3, [])])]
    });
    const ocupation$ = new BehaviorSubject(state);
    store = { select: (name: string) => name == 'ocupationReducer' ? ocupation$ : of(false), dispatch: jasmine.createSpy() };
    atualizar = jasmine.createSpy().and.returnValue(of(null));
    registry = { dispatcher: jasmine.createSpy().and.resolveTo() };

    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [OcupacaoGeralComponent, CarouselComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        { provide: Store, useValue: store },
        { provide: RegistryStore, useValue: registry },
        { provide: FuncShareService, useValue: { getClickEvent: () => EMPTY } },
        { provide: ClasseService, useValue: {
          pesquisarPorId: (id: number) => of(classe(id, [])),
          inserir: () => of(classe(9, []))
        } },
        { provide: CasualService, useValue: { inserir: (item: any) => of({ ...item, idtask: 50, ordem: 50 }) } },
        { provide: TemplateService, useValue: {
          pesquisarPorId: () => of({ janela_c: { subareas: [{ ocupacoes: [ocupacao(1, [classe(1, [])])] }] } })
        } },
        { provide: OcupacaoService, useValue: { atualizar, inserir: (item: any) => of({ ...item, idocupacao: 9 }) } },
        ...[MatDialog, SubareaService, DataService, ProjetoService].map(provide => ({ provide, useValue: {} }))
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(OcupacaoGeralComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('saves the name on Enter or when leaving the field, and only when it changed', () => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.occ__name');
    input.value = 'Novo';
    input.dispatchEvent(new Event('change'));
    expect(atualizar.calls.mostRecent().args[0].nome).toBe('Novo');
    expect(component.ocupacoes[0].nome).toBe('Novo');
    input.dispatchEvent(new Event('change'));
    expect(atualizar).toHaveBeenCalledTimes(1);
  });

  it('puts a new occupation in the store too', () => {
    component.addOcupacao();
    expect(registry.dispatcher.calls.mostRecent().args[0]).toBe('ocupation');
    expect(registry.dispatcher.calls.mostRecent().args[1].length).toBe(3);
  });

  const sections = (): HTMLElement[] =>
    Array.from(fixture.nativeElement.querySelector('.occ').querySelectorAll('.classe'));

  it('shows the easy, medium and hard lanes of every class', () => {
    expect(sections().length).toBe(2);
    sections().forEach(section =>
      expect(Array.from(section.querySelectorAll('h3')).map(h => h.textContent)).toEqual(['easy', 'medium', 'hard']));
  });

  it('adds a task to a frozen class and keeps the other class when saving', async () => {
    const add = sections()[0].querySelectorAll<HTMLButtonElement>('.card--add')[1];
    add.click();
    fixture.detectChanges();
    expect(component.ocupacoes[0].classes[0].casual.map(t => t.idtask)).toEqual([1, 50]);
    expect(sections()[0].querySelectorAll('.card:not(.card--add)').length).toBe(2);

    // Save from another lane of the same class: it must know the task that was just added.
    const easy = fixture.debugElement.queryAll(d => d.componentInstance instanceof CarouselComponent && d.name == 'app-carousel')[0].componentInstance;
    await easy.saveCasual(easy.syncCasual(easy.lista[0], { ...easy.lista[0], nome: 'edited' }));
    const [type, classes] = registry.dispatcher.calls.mostRecent().args;
    expect(type).toBe('class');
    expect(classes.map((c: any) => c.idclasse)).toEqual([1, 2]);
    expect(classes[0].casual.map((t: any) => t.nome)[0]).toBe('edited');
    expect(classes[0].casual.length).toBe(2);
  });

  it('points the store to the occupation that was opened', () => {
    component.showClasse(1);
    expect(store.dispatch).toHaveBeenCalledWith(jasmine.objectContaining({
      type: 'ocupation', payload: jasmine.objectContaining({ position: 1, local: true })
    }));
  });

  it('opens one class at a time, starting with the first', () => {
    const visible = () => sections().map(s => getComputedStyle(s.querySelector('.classe__body')!).display != 'none');
    const toggle = (i: number) => {
      sections()[i].querySelector<HTMLButtonElement>('.classe__toggle')!.click();
      fixture.detectChanges();
    };
    expect(visible()).toEqual([true, false]);
    toggle(1);
    expect(visible()).toEqual([false, true]);
    toggle(1);
    expect(visible()).toEqual([false, false]);
  });

  it('adds a class to the occupation', () => {
    component.addClasse(0);
    expect(component.ocupacoes[0].classes.map(c => c.idclasse)).toEqual([1, 2, 9]);
    expect(component.isClasseOpen(component.ocupacoes[0], component.ocupacoes[0].classes[2])).toBeTrue();
  });
});
