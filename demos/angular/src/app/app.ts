import { Component } from '@angular/core';
import { HeroSequence } from './hero-sequence/hero-sequence';

@Component({
  imports: [HeroSequence],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
