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
    path: 'genesys-list',
    loadComponent: () => import('./pages/genesys-list/genesys-list.component').then((m) => m.GenesysListComponent),
  },
  {
    path: 'angelechy',
    loadComponent: () => import('./pages/angelechy/angelechy.component').then((m) => m.AngelechyComponent),
  },
  {
    path: 'amigo-seteado',
    loadComponent: () => import('./pages/amigo-seteado/amigo-seteado.component').then((m) => m.AmigoSeteadoComponent),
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
    data: { game: 'quien-es' },
    loadComponent: () =>
      import('./pages/dinamicas/arte-oculto/arte-oculto.component').then((m) => m.ArteOcultoComponent),
  },
  {
    path: 'dinamicas/zoom',
    data: { game: 'zoom' },
    loadComponent: () =>
      import('./pages/dinamicas/arte-oculto/arte-oculto.component').then((m) => m.ArteOcultoComponent),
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
