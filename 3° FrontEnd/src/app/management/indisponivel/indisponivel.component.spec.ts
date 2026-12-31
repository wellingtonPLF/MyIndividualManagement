import { TestBed } from '@angular/core/testing';

import { IndisponivelComponent } from './indisponivel.component';

describe('IndisponivelComponent', () => {
  it('can be closed', () => {
    TestBed.configureTestingModule({ declarations: [IndisponivelComponent] });
    const fixture = TestBed.createComponent(IndisponivelComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button').textContent).toContain('Entendi');
  });
});
