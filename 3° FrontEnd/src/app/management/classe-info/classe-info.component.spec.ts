import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { ClasseInfoComponent } from './classe-info.component';
import { ClasseService } from '../../shared/service/classe.service';

describe('ClasseInfoComponent', () => {
  let fixture: ComponentFixture<ClasseInfoComponent>;
  let atualizar: jasmine.Spy;

  beforeEach(async () => {
    atualizar = jasmine.createSpy().and.callFake((it: any) => of(it));
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [ClasseInfoComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { datakey: 4 } },
        { provide: ClasseService, useValue: {
          pesquisarPorId: () => of({ idclasse: 4, nome: 'New', info: null, como: 'a' }),
          pesquisarOcupacaoPorIdClasse: () => of({ idocupacao: 2 }),
          atualizar
        } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(ClasseInfoComponent);
    fixture.detectChanges();
  });

  const type = (value: string) => {
    const field: HTMLTextAreaElement = fixture.nativeElement.querySelector('#classe-info');
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const state = () => fixture.nativeElement.querySelector('.mym-save-state').textContent;

  it('saves a little after typing, with every field', fakeAsync(() => {
    type('x');
    expect(state()).toContain('Salvando');
    type('xy');
    fixture.destroy();
    tick(500);
    expect(atualizar).toHaveBeenCalledTimes(1);
    expect(atualizar.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ info: 'xy', como: 'a', ocupacao: { idocupacao: 2 } }));
  }));

  it('tells when it could not save', fakeAsync(() => {
    atualizar.and.returnValue(throwError(() => new Error('offline')));
    type('x');
    tick(500);
    fixture.detectChanges();
    expect(state()).toContain('Não foi possível salvar');
  }));
});
