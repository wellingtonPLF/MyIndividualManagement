import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { of } from 'rxjs';

import { TaskDialogComponent } from './task-dialog.component';
import { CasualService } from '../../shared/service/casual.service';
import { DataService } from '../../shared/service/data.service';

describe('TaskDialogComponent', () => {
  let fixture: ComponentFixture<TaskDialogComponent>;
  let atualizar: jasmine.Spy;

  const open = async (etiqueta: string) => {
    atualizar = jasmine.createSpy().and.callFake((task: any) => of(task));
    await TestBed.configureTestingModule({
      imports: [FormsModule, MatDialogModule],
      declarations: [TaskDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { datakey: 0, key: { casual: [{ idtask: 1 }] } } },
        { provide: MatDialog, useValue: { openDialogs: [] } },
        { provide: DataService, useValue: {} },
        { provide: CasualService, useValue: {
          pesquisarPorId: () => of({ idtask: 1, nome: 'Task', etiqueta, tempo: '01:00:00', data: '2027-01-15' }),
          pesquisarClassePorIdTask: () => of({ idclasse: 4 }),
          getIfDiarias: () => of([]),
          atualizar
        } }
      ]
    }).compileComponents();
    fixture = TestBed.createComponent(TaskDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  };

  for (const etiqueta of ['undone', 'success', 'problem']) {
    it(`shows the status ${etiqueta}`, async () => {
      expect((await open(etiqueta)).value).toBe(etiqueta);
    });
  }

  it('saves the chosen status', async () => {
    const select = await open('undone');
    select.value = 'problem';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(select.classList).toContain('etiqueta--problem');
    fixture.componentInstance.updateTask();
    expect(atualizar.calls.mostRecent().args[0].etiqueta).toBe('problem');
  });
});
