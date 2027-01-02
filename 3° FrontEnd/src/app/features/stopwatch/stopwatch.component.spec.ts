import { ComponentFixture, TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';

import { StopwatchComponent } from './stopwatch.component';

describe('StopwatchComponent', () => {
  let component: StopwatchComponent;
  let fixture: ComponentFixture<StopwatchComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [FormsModule], declarations: [StopwatchComponent] });
    fixture = TestBed.createComponent(StopwatchComponent);
    component = fixture.componentInstance;
    spyOn(component, 'playAudio');
  });

  it('counts by the clock and rings at the end', fakeAsync(() => {
    component.fiveMinutes();
    component.playTime();
    tick(65000);
    expect(component.minutes + ':' + component.seconds).toBe('01:05');
    tick(235000);
    expect(component.playAudio).toHaveBeenCalledTimes(1);
    expect(component.status).toBe('cancel');
  }));

  it('does not count the time it was paused', fakeAsync(() => {
    component.fiveMinutes();
    component.playTime();
    tick(10000);
    component.unsubscribeImplementation('stop');
    tick(60000);
    component.playTime();
    tick(5000);
    expect(component.seconds).toBe('15');
    discardPeriodicTasks();
  }));

  it('starts a new time after a pause', fakeAsync(() => {
    component.fiveMinutes();
    component.playTime();
    tick(10000);
    component.unsubscribeImplementation('stop');
    component.twentyFiveMinutes();
    component.playTime();
    expect(component.tempoTotal).toBe(1500);
    discardPeriodicTasks();
  }));

  it('treats an empty field as zero', () => {
    component.seconds = null as any;
    component.playTime();
    expect(component.status).toBe('stopped');
  });
});
