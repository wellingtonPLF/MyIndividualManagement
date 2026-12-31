import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

import { ConfirmData, RemovalScreenDialogComponent } from './removal-screen-dialog.component';

describe('RemovalScreenDialogComponent', () => {
  const create = (data: ConfirmData | null) => {
    TestBed.configureTestingModule({
      declarations: [RemovalScreenDialogComponent],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: data }]
    });
    const fixture = TestBed.createComponent(RemovalScreenDialogComponent);
    fixture.detectChanges();
    return fixture;
  };

  it('tells what will be removed and only emits on confirm', () => {
    const fixture = create({ title: 'Excluir a tarefa "X"?' });
    const deleted = spyOn(fixture.componentInstance.deleteClick, 'emit');
    const [cancel, confirm]: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    expect(fixture.nativeElement.textContent).toContain('Excluir a tarefa "X"?');
    cancel.click();
    expect(deleted).not.toHaveBeenCalled();
    confirm.click();
    expect(deleted).toHaveBeenCalledTimes(1);
  });

  it('works without data', () => {
    expect(create(null).nativeElement.textContent).toContain('Excluir este item?');
  });
});
