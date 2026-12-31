import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';

import { EditDialogComponent } from './edit-dialog.component';
import { AtividadeService } from '../../shared/service/atividade.service';
import { JanelaService } from '../../shared/service/janela.service';
import { SubareaService } from '../../shared/service/subarea.service';

describe('EditDialogComponent', () => {
  let fixture: ComponentFixture<EditDialogComponent>;
  let atualizar: jasmine.Spy;
  let close: jasmine.Spy;

  beforeEach(async () => {
    atualizar = jasmine.createSpy().and.callFake((it: any) => of(it));
    close = jasmine.createSpy();
    await TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [EditDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { type: 'subarea', datakey: '5', key: { idjanela: 1 } } },
        { provide: MatDialogRef, useValue: { close } },
        { provide: SubareaService, useValue: { pesquisarPorId: () => of({ idsubarea: 5, nome: '. . .' }), atualizar } },
        { provide: JanelaService, useValue: {} },
        { provide: AtividadeService, useValue: {} }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(EditDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  const type = (value: string) => {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
  };

  it('saves the trimmed name and closes', () => {
    type('  Estudos ');
    expect(atualizar.calls.mostRecent().args[0].nome).toBe('Estudos');
    expect(close).toHaveBeenCalled();
  });

  it('does not accept an empty name', () => {
    type('   ');
    expect(atualizar).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[type=submit]').disabled).toBeTrue();
  });
});
