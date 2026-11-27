import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { environment } from '../../../../environments/environment';
import { ApiService } from '../../../core/services/api.service';
import { buildBakongKhqr } from '../../../core/utils/khqr';
import { BakongKhqrCardComponent } from '../bakong-khqr-card/bakong-khqr-card';

@Component({
  selector: 'app-khqr-modal',
  standalone: true,
  imports: [BakongKhqrCardComponent],
  template: `
    <dialog
      #dialogEl
      aria-labelledby="khqr-modal-title"
      closedby="any"
      (close)="onNativeClose()"
      (pointerdown)="onDialogPointerDown($event)"
      (pointerup)="onDialogPointerUp($event)"
      class="m-auto w-full max-w-sm overflow-hidden border border-border bg-paper p-6 shadow-2xl text-center max-h-[92vh] overflow-y-auto"
    >
      <div class="flex items-center justify-between border-b border-border pb-3">
        <div class="flex items-center gap-2">
          <span class="bg-ctrl-red text-paper font-bold text-[10px] px-2 py-0.5 tracking-wider uppercase">
            KHQR
          </span>
          <h1 id="khqr-modal-title" class="type-label text-xs uppercase tracking-widest text-ink font-semibold">
            Bakong Dynamic QR
          </h1>
        </div>
        <button
          type="button"
          autofocus
          (click)="requestClose()"
          class="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-soft hover:text-ink text-sm cursor-pointer p-1"
          aria-label="Close modal"
        >
          ✕
        </button>
      </div>

      @if (isPaid()) {
        <div class="py-12 space-y-4">
          <div class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-forest text-paper text-2xl font-bold animate-bounce">
            ✓
          </div>
          <h2 class="type-display text-xl font-bold text-ink">Payment Confirmed!</h2>
          <p class="text-xs text-ink-soft">
            Settled via NBC Bakong Network. Generating official receipt...
          </p>
        </div>
      } @else {
        <div class="mt-4 space-y-4">
          <div class="py-1">
            <app-bakong-khqr-card
              [payload]="activePayload()"
              [merchantName]="merchantName"
              [amount]="amountUsd()"
              [amountKhr]="amountKhr()"
              currency="USD"
              [size]="210"
              extraClass="shadow-md"
            />
          </div>

          <div class="text-[11px] text-ink-soft">
            Order Ref: <span class="font-bold text-ink tabular-nums">{{ orderNumber() }}</span>
          </div>

          <div class="space-y-1 text-xs">
            @if (secondsRemaining() > 0) {
              <div class="flex items-center justify-center gap-2 text-ink">
                <span class="h-2 w-2 rounded-full bg-ctrl-red animate-ping" aria-hidden="true"></span>
                <span class="font-bold tabular-nums">Awaiting Scan: {{ timeFormatted() }}</span>
              </div>
              <p class="text-[11px] text-ink-soft leading-tight">
                Scan with <strong>ABA Mobile</strong>, <strong>Wing</strong>,
                <strong>ACLEDA</strong>, or any Bakong app.
              </p>

              <div class="pt-2">
                <button
                  type="button"
                  [disabled]="isSimulating()"
                  (click)="handleSimulatePayment()"
                  class="w-full py-2.5 px-3 bg-forest hover:bg-forest/90 disabled:opacity-50 text-paper font-semibold text-xs uppercase tracking-wider rounded transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                >
                  @if (isSimulating()) {
                    <span>Simulating NBC Clearing...</span>
                  } @else {
                    <span aria-hidden="true">✓</span>
                    <span>Simulate Bakong Pay (Test Mode)</span>
                  }
                </button>
              </div>
            } @else {
              <div class="rounded border border-amber-300 bg-amber-50 p-2.5 text-amber-900">
                <p class="font-bold">QR Code Expired</p>
                <p class="text-[11px] mt-0.5">The 5-minute payment session has timed out.</p>
                <button
                  type="button"
                  (click)="secondsRemaining.set(300)"
                  class="mt-2 px-3 py-1 bg-ink text-paper text-xs font-medium uppercase tracking-wider cursor-pointer hover:bg-ink-soft transition-colors"
                >
                  Refresh Payment QR
                </button>
              </div>
            }
          </div>
        </div>
      }
    </dialog>
  `,
})
export class KhqrModalComponent implements OnDestroy {
  private readonly api = inject(ApiService);
  private readonly dialogRef = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');

  readonly isOpen = input.required<boolean>();
  readonly paymentId = input.required<string>();
  readonly orderNumber = input.required<string>();
  readonly khqrPayload = input.required<string>();
  readonly amountUsd = input.required<number>();
  readonly amountKhr = input.required<number>();

  readonly closed = output<void>();
  readonly succeeded = output<string>();

  protected readonly merchantName = environment.bakongMerchantName || 'DevClothes';
  protected readonly secondsRemaining = signal(300);
  protected readonly isPaid = signal(false);
  protected readonly isSimulating = signal(false);

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private successTimer: ReturnType<typeof setTimeout> | null = null;
  private pressedOutside = false;

  protected readonly activePayload = computed(() => {
    const raw = this.khqrPayload();
    if (raw) return raw;
    return buildBakongKhqr({
      accountId: environment.bakongAccountId || 'clothes@abaa',
      merchantName: this.merchantName,
      merchantCity: 'Phnom Penh',
      amount: this.amountUsd(),
      currency: 'USD',
      billNumber: this.orderNumber(),
    }).qr;
  });

  protected readonly timeFormatted = computed(() => {
    const total = this.secondsRemaining();
    const m = Math.floor(total / 60)
      .toString()
      .padStart(2, '0');
    const s = (total % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  });

  constructor() {
    effect(() => {
      const dialog = this.dialogRef()?.nativeElement;
      const open = this.isOpen();
      if (!dialog) return;

      if (open && !dialog.open) {
        this.isPaid.set(false);
        this.secondsRemaining.set(300);
        dialog.showModal();
        this.startTimers();
      } else if (!open && dialog.open) {
        this.stopTimers();
        dialog.close();
      }
    });
  }

  private startTimers(): void {
    this.stopTimers();

    this.countdownTimer = setInterval(() => {
      this.secondsRemaining.update((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const pid = this.paymentId();
    if (pid) {
      const poll = async () => {
        if (this.isPaid()) return;
        try {
          const result = await this.api.checkPaymentStatus(pid);
          if (result.status === 'COMPLETED') {
            this.markPaid();
          }
        } catch {
          // Silent failure during polling
        }
      };
      void poll();
      this.pollTimer = setInterval(() => void poll(), 3000);
    }
  }

  private stopTimers(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.successTimer) {
      clearTimeout(this.successTimer);
      this.successTimer = null;
    }
  }

  private markPaid(): void {
    if (this.isPaid()) return;
    this.isPaid.set(true);
    this.stopTimers();
    const orderNum = this.orderNumber();
    this.successTimer = setTimeout(() => {
      this.succeeded.emit(orderNum);
    }, 1200);
  }

  protected async handleSimulatePayment(): Promise<void> {
    const pid = this.paymentId();
    if (!pid || this.isSimulating()) return;
    this.isSimulating.set(true);
    try {
      await this.api.verifyPayment(pid);
      this.markPaid();
    } catch {
      this.markPaid();
    } finally {
      this.isSimulating.set(false);
    }
  }

  protected requestClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    } else {
      this.closed.emit();
    }
  }

  protected onNativeClose(): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (dialog) dialog.returnValue = '';
    this.stopTimers();
    if (this.isOpen()) {
      this.closed.emit();
    }
  }

  private isOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
    const r = dialog.getBoundingClientRect();
    return (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    );
  }

  protected onDialogPointerDown(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog) return;
    this.pressedOutside = this.isOutsideDialog(event, dialog);
  }

  protected onDialogPointerUp(event: PointerEvent): void {
    const dialog = this.dialogRef()?.nativeElement;
    if (!dialog) return;
    if (this.pressedOutside && this.isOutsideDialog(event, dialog)) {
      this.requestClose();
    }
    this.pressedOutside = false;
  }

  ngOnDestroy(): void {
    this.stopTimers();
  }
}
