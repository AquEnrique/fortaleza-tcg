import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { client, send, type Schemas } from '../api/client';

type Session = Schemas['Session'];

const STORAGE_KEY = 'session';

/** Who is logged in on this device. The backend is what actually checks the token. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly session = signal<Session | null>(this.readStored());

  /** Throws an ApiError if the user or password are wrong. */
  async login(user: string, password: string): Promise<void> {
    const session = await send(client.POST('/api/login', { body: { user, password } }));
    this.session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch (error) {
      console.error('Failed to save the session:', error);
    }
  }

  logout(): void {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Failed to remove the session:', error);
    }
  }

  private readStored(): Session | null {
    if (!this.isBrowser) return null;
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      return typeof stored?.token === 'string' && typeof stored.user === 'string' ? stored : null;
    } catch {
      return null;
    }
  }
}
