import { Injectable, signal } from '@angular/core';

export type EcToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface EcToastMessage {
  readonly id: number;
  readonly tone: EcToastTone;
  readonly title: string;
  readonly description?: string;
  readonly durationMs: number;
}

export interface EcToastOptions {
  readonly tone?: EcToastTone;
  readonly title: string;
  readonly description?: string;
  readonly durationMs?: number;
}

const DEFAULT_DURATION_MS = 4500;

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 0;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly _toasts = signal<readonly EcToastMessage[]>([]);

  readonly toasts = this._toasts.asReadonly();

  show(options: EcToastOptions): number {
    this.nextId += 1;
    const id = this.nextId;
    const toast: EcToastMessage = {
      id,
      tone: options.tone ?? 'info',
      title: options.title,
      description: options.description,
      durationMs: options.durationMs ?? DEFAULT_DURATION_MS,
    };

    this._toasts.update((items) => [...items, toast]);
    this.scheduleDismiss(toast);
    return id;
  }

  success(title: string, description?: string, durationMs?: number): number {
    return this.show({ tone: 'success', title, description, durationMs });
  }

  error(title: string, description?: string, durationMs = 6500): number {
    return this.show({ tone: 'danger', title, description, durationMs });
  }

  warning(title: string, description?: string, durationMs?: number): number {
    return this.show({ tone: 'warning', title, description, durationMs });
  }

  info(title: string, description?: string, durationMs?: number): number {
    return this.show({ tone: 'info', title, description, durationMs });
  }

  pause(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }
  }

  resume(id: number): void {
    const toast = this._toasts().find((item) => item.id === id);
    if (toast) {
      this.scheduleDismiss(toast);
    }
  }

  dismiss(id: number): void {
    this.pause(id);
    this._toasts.update((items) => items.filter((item) => item.id !== id));
  }

  clear(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    this._toasts.set([]);
  }

  private scheduleDismiss(toast: EcToastMessage): void {
    if (toast.durationMs <= 0) {
      return;
    }
    this.pause(toast.id);
    const timer = setTimeout(() => {
      this.dismiss(toast.id);
    }, toast.durationMs);
    this.timers.set(toast.id, timer);
  }
}
