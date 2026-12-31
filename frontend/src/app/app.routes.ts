import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/tournament/tournament.component').then((m) => m.TournamentComponent),
  },
  {
    path: 'judge',
    loadComponent: () => import('./pages/judge/judge.component').then((m) => m.JudgeComponent),
  },
  {
    path: 'life-points',
    loadComponent: () => import('./pages/life-points/life-points.component').then((m) => m.LifePointsComponent),
  },
  {
    path: 'angelechy',
    loadComponent: () => import('./pages/angelechy/angelechy.component').then((m) => m.AngelechyComponent),
  },
  {
    path: 'resultados',
    loadComponent: () => import('./pages/results/results.component').then((m) => m.ResultsComponent),
  },
  {
    path: 'resultados/editar',
    loadComponent: () => import('./pages/results/results-editor.component').then((m) => m.ResultsEditorComponent),
  },
  {
    path: 'dinamicas',
    loadComponent: () => import('./pages/dinamicas/dinamicas.component').then((m) => m.DinamicasComponent),
  },
  {
    path: 'dinamicas/pinturillo',
    data: { game: 'pinturillo' },
    loadComponent: () =>
      import('./pages/dinamicas/ronda-cronometrada/ronda-cronometrada.component').then((m) => m.RondaCronometradaComponent),
  },
  {
    path: 'dinamicas/mimica',
    data: { game: 'mimica' },
    loadComponent: () =>
      import('./pages/dinamicas/ronda-cronometrada/ronda-cronometrada.component').then((m) => m.RondaCronometradaComponent),
  },
  {
    path: 'dinamicas/quien-es',
    loadComponent: () => import('./pages/dinamicas/quien-es/quien-es.component').then((m) => m.QuienEsComponent),
  },
  {
    path: 'dinamicas/zoom',
    loadComponent: () => import('./pages/dinamicas/zoom/zoom.component').then((m) => m.ZoomComponent),
  },
  {
    path: 'dinamicas/adivina-efecto',
    loadComponent: () =>
      import('./pages/dinamicas/adivina-efecto/adivina-efecto.component').then((m) => m.AdivinaEfectoComponent),
  },
  {
    path: 'dinamicas/mas-o-menos',
    loadComponent: () =>
      import('./pages/dinamicas/mas-o-menos/mas-o-menos.component').then((m) => m.MasOMenosComponent),
  },
  { path: '**', redirectTo: '' },
];
