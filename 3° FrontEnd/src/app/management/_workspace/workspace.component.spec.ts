import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatDialog } from '@angular/material/dialog';
import { NgbDropdownModule } from '@ng-bootstrap/ng-bootstrap';
import { Store } from '@ngrx/store';
import { of, throwError } from 'rxjs';

import { WorkspaceComponent, countVisibleTabs } from './workspace.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { AtividadeService } from '../../shared/service/atividade.service';
import { DataService } from '../../shared/service/data.service';
import { JanelaService } from '../../shared/service/janela.service';
import { MensagemService } from '../../shared/service/mensagem.service';
import { TemplateService } from '../../shared/service/template.service';

describe('countVisibleTabs', () => {
  it('shows every tab when they fit exactly', () => {
    expect(countVisibleTabs([100, 100], 260)).toBe(2);
    expect(countVisibleTabs([100, 100], 259)).toBe(0);
  });

  it('leaves room for the select', () => {
    expect(countVisibleTabs([100, 100, 100, 100], 396)).toBe(2);
    expect(countVisibleTabs([100, 100, 100, 100], 395)).toBe(1);
  });
});

describe('WorkspaceComponent tabs', () => {
  let component: WorkspaceComponent;
  let fixture: ComponentFixture<WorkspaceComponent>;
  let reordenar: jasmine.Spy;
  let dispatcher: jasmine.Spy;
  let error: jasmine.Spy;
  let remover: jasmine.Spy;
  const janelas = Array.from({ length: 8 }, (_, i) => ({ idjanela: i + 1, objectType: 'Janela', nome: `Janela ${i + 1}`, ordem: i, subareas: [] }));

  const resize = async (width: number) => {
    fixture.nativeElement.style.width = `${width}px`;
    await new Promise(resolve => setTimeout(resolve, 100));
    fixture.detectChanges();
  };
  const tabs = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll('.tab:not(.tab--more)'));
  const more = (): HTMLElement | null => fixture.nativeElement.querySelector('.tab--more');
  const options = (): HTMLElement[] => Array.from(document.querySelectorAll('.more-menu [ngbDropdownItem]'));

  beforeEach(async () => {
    reordenar = jasmine.createSpy().and.returnValue(of(null));
    dispatcher = jasmine.createSpy();
    remover = jasmine.createSpy().and.returnValue(of(null));
    error = jasmine.createSpy();
    await TestBed.configureTestingModule({
      imports: [NgbDropdownModule, DragDropModule],
      declarations: [WorkspaceComponent],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: Store, useValue: { select: () => of({ list: janelas, position: 0, parent: { idatividade: 1 } }), dispatch: () => {} } },
        { provide: AtividadeService, useValue: { pesquisarPorId: () => of({ janelas }) } },
        { provide: JanelaService, useValue: { reordenar, remover } },
        { provide: RegistryStore, useValue: { dispatcher } },
        { provide: MensagemService, useValue: { error } },
        { provide: MatDialog, useValue: { open: () => ({ componentInstance: { deleteClick: of(undefined) } }) } },
        ...[DataService, TemplateService].map(provide => ({ provide, useValue: {} }))
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(WorkspaceComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('keeps the same window open when one before it is removed', () => {
    component.index = 3;
    component.removerJanela(1);
    expect(component.windows[component.index].nome).toBe('Janela 4');
    expect(dispatcher.calls.mostRecent().args[2]).toBe(2);
  });

  it('keeps the window when the server does not remove it', () => {
    remover.and.returnValue(throwError(() => new Error('offline')));
    component.removerJanela(1);
    expect(component.windows.length).toBe(8);
    expect(error).toHaveBeenCalled();
  });

  it('shows every window when there is room', async () => {
    await resize(1600);
    expect(tabs().length).toBe(8);
    expect(more()).toBeNull();
  });

  for (const width of [900, 600, 340]) {
    it(`keeps the tabs in one line at ${width}px`, async () => {
      await resize(width);
      const bar: HTMLElement = fixture.nativeElement.querySelector('.tabs');
      expect(more()).not.toBeNull();
      expect(bar.offsetHeight).toBeLessThan(60);
      expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
      expect(tabs().length).toBe(component.visibleTabs);
    });
  }

  it('moves a window, keeping the selected one', () => {
    component.moverJanela(2, 0);
    expect(reordenar).toHaveBeenCalledOnceWith([3, 1, 2, 4, 5, 6, 7, 8]);
    expect(component.index).toBe(1);
    const [type, list, index] = dispatcher.calls.mostRecent().args;
    expect([type, index]).toEqual(['window', 1]);
    expect(list.map((it: any) => it.ordem)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('restores the order when saving fails', () => {
    reordenar.and.returnValue(throwError(() => new Error('offline')));
    component.moverJanela(0, 3);
    expect(component.windows.map(it => it.idjanela)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(component.index).toBe(0);
    expect(error).toHaveBeenCalled();
    expect(dispatcher).not.toHaveBeenCalled();
  });

  it('opens a hidden window from the select', async () => {
    await resize(600);
    const hidden = 8 - tabs().length;
    expect(more()!.querySelector('.tab__name')!.textContent).toBe(`Mais ${hidden}`);
    more()!.querySelector('button')!.click();
    fixture.detectChanges();
    expect(options().length).toBe(hidden);
    options()[hidden - 1].click();
    fixture.detectChanges();
    expect(component.index).toBe(7);
    expect(more()!.classList).toContain('is-active');
    expect(more()!.querySelector('.tab__name')!.textContent).toBe('Janela 8');
    expect(options().map(it => it.textContent)).toContain('Editar nome');
  });
});
