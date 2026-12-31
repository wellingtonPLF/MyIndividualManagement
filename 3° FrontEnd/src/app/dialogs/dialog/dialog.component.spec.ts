import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { DialogComponent } from './dialog.component';
import { RegistryStore } from '../../shared/ngRx/registryStore';
import { ClasseService } from '../../shared/service/classe.service';
import { JanelaService } from '../../shared/service/janela.service';

describe('DialogComponent', () => {
  let fixture: ComponentFixture<DialogComponent>;
  let atualizar: jasmine.Spy;
  const offline = () => throwError(() => new Error('offline'));

  const open = async (data: any) => {
    atualizar = jasmine.createSpy().and.callFake((it: any) => of(it));
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [DialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: RegistryStore, useValue: {} },
        { provide: ClasseService, useValue: { pesquisarPorId: offline, pesquisarOcupacaoPorIdClasse: offline } },
        { provide: JanelaService, useValue: {
          pesquisarPorId: () => of({ idjanela: 1, info: 'antes' }),
          pesquisarAtividadeByIdJanela: () => of({ idatividade: 3 }),
          pesquisarTemplateByIdJanela: () => of({ idtemplate: 1 }),
          atualizar
        } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(DialogComponent);
    fixture.detectChanges();
  };
  const type = (value: string) => {
    const field: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    field.value = value;
    field.dispatchEvent(new Event('input'));
    tick(500);
    fixture.detectChanges();
  };

  it('saves the window with its activity and template', async () => {
    await open({ objectType: 'Janela', idjanela: 1, nome: 'Casa' });
    fakeAsync(() => type('regra'))();
    expect(atualizar.calls.mostRecent().args[0]).toEqual({ idjanela: 1, info: 'regra', atividade: { idatividade: 3 }, template: { idtemplate: 1 } });
    expect(fixture.nativeElement.querySelector('.mym-save-state').textContent).toContain('Salvo');
  });

  it('gives the class back without an account', async () => {
    await open({ objectType: 'Classe', nome: 'New' });
    const emit = spyOn(fixture.componentInstance.submitClicked, 'emit');
    fakeAsync(() => type('nota'))();
    expect(emit.calls.mostRecent().args[0].info).toBe('nota');
  });
});
