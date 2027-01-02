import {Component, OnDestroy, OnInit} from '@angular/core';
import {interval, Subscription} from "rxjs";

@Component({
  selector: 'app-stopwatch',
  templateUrl: './stopwatch.component.html',
  styleUrls: ['./stopwatch.component.scss']
})
export class StopwatchComponent implements OnInit, OnDestroy{
  hours: string = '00';
  minutes: string = '00';
  seconds: string = '00';
  timing!: string;
  tempo: number = 0;
  tempoTotal: number = 0;
  status: string = 'stopped';
  audio!: HTMLAudioElement;
  private subscription!: Subscription;
  private startedAt = 0;

  constructor() { }

  ngOnInit(): void {
  }

  ngOnDestroy(): void {
    // The component lives inside an *ngIf (screen width): without this the interval kept
    // ticking and the alarm kept ringing after it was destroyed.
    this.subscription?.unsubscribe();
    this.audio?.pause();
  }

  playTime(): void {
    if(this.tempoTotal == 0){
      this.tempoTotal = this.toNumber(this.hours) * 3600 + this.toNumber(this.minutes) * 60 + this.toNumber(this.seconds);
      this.hours = '00';
      this.minutes = '00';
      this.seconds = '00';
    }
    if (this.tempoTotal != 0){
      this.status = 'running'
      // Never run two intervals at the same time.
      this.subscription?.unsubscribe();
      // By the clock: browsers slow down the timers of tabs in the background.
      this.startedAt = Date.now() - this.tempo * 1000;
      this.subscription = interval(500)
        .subscribe(x => { this.getTimeDifference(); });
    }
  }

  /** An empty field is null. */
  private toNumber(value: any): number {
    return Math.max(0, Math.floor(Number(value)) || 0);
  }

  /** Changed while paused: starts again with what is on the screen. */
  edited(): void {
    this.tempo = 0;
    this.tempoTotal = 0;
  }

  twentyFiveMinutes(): void{
    this.unsubscribeImplementation('reset');
    this.minutes = '25';
  }

  fiveMinutes(): void{
    this.unsubscribeImplementation('reset');
    this.minutes = '05';
  }

  firstZero(numero: number): string{
    if(numero < 10){
      return '0' + numero;
    }
    return numero.toString();
  }
  //---------------------------------//
  getTimeDifference(): void{
    const tempo = Math.min(this.tempoTotal, Math.floor((Date.now() - this.startedAt) / 1000));
    if (tempo == this.tempo) {
      return;
    }
    this.tempo = tempo;
    this.allocateTimeUnits(this.tempo)

    if(this.tempoTotal <= this.tempo){
      this.unsubscribeImplementation('');
    }
  }

  allocateTimeUnits (time: any): void{
    if(time >= 60){
      if(Math.floor(time/60) >= 60){
        this.minutes = this.firstZero(Math.floor(time/60) % 60);
        this.hours = this.firstZero(Math.floor(Math.floor(time/60)/60));
      }
      else{
        this.minutes = this.firstZero(Math.floor(time/60));
      }
      this.seconds = this.firstZero(time%60);
      if(this.hours == '23' && this.minutes == '59' && this.seconds == '59'){
        this.unsubscribeImplementation('');
      }
    }
    else{
      this.seconds = this.firstZero(time);
    }
  }

  unsubscribeImplementation(tipo: string): void{
    if(tipo == 'cancel'){
      this.audio?.pause();
      this.status = ''
    }
    else{
      if(this.tempoTotal != 0 && this.tempoTotal <= this.tempo){
        this.playAudio();
        this.status = 'cancel';
      }
      if(this.subscription != undefined){
        this.subscription.unsubscribe();
      }
    }
    this.setToZero(tipo);
  }

  setToZero(value: string): void{
    if(value == 'reset' || value == 'cancel'){
      this.tempo = 0
      this.hours = '00';
      this.minutes = '00';
      this.seconds = '00';
      this.tempoTotal = 0;
    }
    if(this.status != 'cancel'){
      this.status = 'stopped'
    }
  }
  //---------------------------------//

  playAudio(){
    this.audio = new Audio();
    this.audio.src = "../../../assets/audio/ring.wav";
    this.audio.loop = true;
    this.audio.load();
    this.audio.play();
  }
}
