import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import * as QRCode from 'qrcode';
import {
  EcAlertComponent,
  EcBadgeComponent,
  EcButtonComponent,
  EcDialogComponent,
  EcMoneyComponent,
} from '@ec/ui';
import { environment } from '../../../../environments/environment';
import { ApiService } from '../../../core/services/api.service';
import { buildBakongKhqr } from '../../../core/utils/khqr';
import { BakongKhqrCardComponent } from '../bakong-khqr-card/bakong-khqr-card';

const RESERVATION_TTL_SECONDS = 15 * 60;
const POLL_INTERVAL_MS = 3000;

@Component({
  selector: 'app-khqr-modal',
  standalone: true,
  imports: [
    BakongKhqrCardComponent,
    EcDialogComponent,
    EcMoneyComponent,
    EcBadgeComponent,
    EcButtonComponent,
    EcAlertComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ec-dialog
      [open]="open()"
      title="NBC Bakong KHQR Payment"
      size="md"
      [preventClose]="isVerifying()"
      (closed)="handleClose()"
    >
      @if (status() === 'paid') {
        <div class="flex flex-col items-center gap-4 py-8 text-center">
          <ec-badge status="PAID" [dot]="true" />
          <h3 class="text-xl font-semibold text-ec-ink">Payment Confirmed</h3>
          <p class="max-w-sm text-sm text-ec-ink-secondary">
            Settled via NBC Bakong Network for order
            <strong class="ec-tabular-nums text-ec-ink">{{ orderNumber() }}</strong>.
            Opening your tax invoice...
          </p>
        </div>
      } @else {
        <div class="flex flex-col items-center gap-4">
          <div class="flex w-full items-center justify-between gap-3 rounded-[6px] border border-ec-border bg-ec-subtle px-3.5 py-2.5 text-xs">
            <div>
              <span class="text-ec-ink-secondary">Order Ref: </span>
              <strong class="ec-tabular-nums text-ec-ink">{{ orderNumber() }}</strong>
            </div>
            <ec-money
              [amountUsd]="amountUsd()"
              [amountKhr]="amountKhr()"
              size="sm"
            />
          </div>

          <div class="w-full max-w-xs">
            <app-bakong-khqr-card
              [payload]="activePayload()"
              [merchantName]="merchantName"
              [amount]="amountUsd()"
              [amountKhr]="amountKhr()"
              currency="USD"
              [size]="210"
            />
          </div>

          <!-- Countdown & Live Polling Status -->
          @if (status() === 'expired') {
            <ec-alert tone="warning" title="Reservation expired" class="w-full">
              The 15-minute stock reservation window has elapsed. Please return to checkout to
              generate a fresh KHQR code.
            </ec-alert>
          } @else {
            <div class="flex flex-col items-center gap-1 text-center">
              <div class="flex items-center gap-2 text-xs font-semibold text-ec-ink">
                <ec-badge status="PENDING" [dot]="true" />
                <span class="ec-tabular-nums">Expires in {{ timeFormatted() }}</span>
              </div>
              <p class="text-xs text-ec-ink-secondary">
                {{ statusMessage() }}
              </p>
            </div>
          }

          @if (errorMessage()) {
            <ec-alert tone="danger" title="Verification error" class="w-full">
              {{ errorMessage() }}
            </ec-alert>
          }

          <!-- Action Controls -->
          <div class="flex w-full flex-col gap-2 pt-1">
            @if (status() !== 'expired') {
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ec-button
                  variant="primary"
                  size="md"
                  [fullWidth]="true"
                  [loading]="isVerifying()"
                  (pressed)="verifyNow()"
                >
                  Check Payment Status
                </ec-button>
                <ec-button
                  variant="outline"
                  size="md"
                  [fullWidth]="true"
                  (pressed)="downloadQrPng()"
                >
                  Download QR PNG
                </ec-button>
              </div>
            }

            @if (showSandboxButton()) {
              <div class="mt-2 rounded-[6px] border border-ec-warning-border bg-ec-warning-bg p-3 text-center">
                <p class="mb-2 text-[11px] font-semibold uppercase tracking-wider text-ec-warning-text">
                  DEV SANDBOX · Non-Production Only
                </p>
                <ec-button
                  variant="secondary"
                  size="sm"
                  [fullWidth]="true"
                  [loading]="isVerifying()"
                  (pressed)="confirmSandboxPayment()"
                >
                  Confirm Dev Sandbox Payment
                </ec-button>
              </div>
            }
          </div>
        </div>
      }
    </ec-dialog>
  `,
})
export class KhqrModalComponent {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly open = input<boolean>(false);
  readonly orderNumber = input<string>('');
  readonly amountUsd = input<number>(0);
  readonly amountKhr = input<number>(0);
  readonly paymentId = input<string | null>(null);
  readonly khqrPayload = input<string | null>(null);
  readonly allowSandbox = input<boolean>(false);

  readonly paid = output<void>();
  readonly closed = output<void>();

  protected readonly merchantName = environment.bakongMerchantName || 'CLOTHES ATELIER';
  protected readonly status = signal<'awaiting' | 'verifying' | 'paid' | 'expired'>('awaiting');
  protected readonly secondsRemaining = signal<number>(RESERVATION_TTL_SECONDS);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly isVerifying = computed(() => this.status() === 'verifying');
  protected readonly showSandboxButton = computed(
    () => !environment.production && this.allowSandbox() && this.status() !== 'expired' && Boolean(this.paymentId()),
  );

  protected readonly activePayload = computed(() => {
    const provided = this.khqrPayload();
    if (provided && provided.trim().length > 0) {
      return provided;
    }
    return buildBakongKhqr({
      accountId: environment.bakongAccountId || 'clothes_atelier@aclb',
      merchantName: this.merchantName,
      merchantCity: 'Phnom Penh',
      amount: this.amountUsd(),
      currency: 'USD',
      billNumber: this.orderNumber() || 'ORDER',
    }).qr;
  });

  protected readonly timeFormatted = computed(() => {
    const total = Math.max(0, this.secondsRemaining());
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  });

  protected readonly statusMessage = computed(() => {
    switch (this.status()) {
      case 'verifying':
        return 'Verifying transaction with Bakong...';
      default:
        return 'Scan with ABA Mobile, ACLEDA, Wing, or any Bakong app.';
    }
  });

  private countdownTimer: ReturnType<typeof setInterval> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      if (this.open()) {
        this.startSession();
      } else {
        this.stopTimers();
      }
    });

    this.destroyRef.onDestroy(() => this.stopTimers());
  }

  protected async verifyNow(): Promise<void> {
    const id = this.paymentId();
    if (!id || this.status() === 'paid' || this.status() === 'expired') {
      return;
    }
    this.status.set('verifying');
    this.errorMessage.set(null);

    try {
      const res = await this.api.verifyPayment(id);
      if (res.status === 'COMPLETED') {
        this.handlePaid();
      } else {
        this.status.set('awaiting');
        this.errorMessage.set('Payment not settled yet. Complete the transfer in your bank app and check again.');
      }
    } catch {
      // Never auto-confirm payment on error!
      this.status.set('awaiting');
      this.errorMessage.set('Could not reach Bakong verification service. Please retry in a few seconds.');
    }
  }

  protected async confirmSandboxPayment(): Promise<void> {
    if (environment.production || !this.allowSandbox()) {
      return;
    }
    const id = this.paymentId();
    if (!id) {
      return;
    }
    this.status.set('verifying');
    this.errorMessage.set(null);

    try {
      const res = await this.api.sandboxConfirmPayment(id);
      if (res.status === 'COMPLETED') {
        this.handlePaid();
      } else {
        this.status.set('awaiting');
        this.errorMessage.set('Sandbox confirmation did not settle payment.');
      }
    } catch {
      this.status.set('awaiting');
      this.errorMessage.set('Sandbox endpoint is disabled or unreachable.');
    }
  }

  protected async downloadQrPng(): Promise<void> {
    try {
      const dataUrl = await QRCode.toDataURL(this.activePayload(), {
        width: 512,
        margin: 2,
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `khqr-${this.orderNumber() || 'payment'}.png`;
      link.click();
    } catch {
      this.errorMessage.set('Unable to export QR image.');
    }
  }

  protected handleClose(): void {
    this.stopTimers();
    this.closed.emit();
  }

  private startSession(): void {
    this.stopTimers();
    this.status.set('awaiting');
    this.secondsRemaining.set(RESERVATION_TTL_SECONDS);
    this.errorMessage.set(null);

    this.countdownTimer = setInterval(() => {
      const next = this.secondsRemaining() - 1;
      if (next <= 0) {
        this.secondsRemaining.set(0);
        this.status.set('expired');
        this.stopTimers();
      } else {
        this.secondsRemaining.set(next);
      }
    }, 1000);

    if (this.paymentId()) {
      this.pollTimer = setInterval(() => {
        void this.pollStatus();
      }, POLL_INTERVAL_MS);
    }
  }

  private async pollStatus(): Promise<void> {
    const id = this.paymentId();
    if (!id || this.status() === 'paid' || this.status() === 'expired') {
      return;
    }
    try {
      const res = await this.api.checkPaymentStatus(id);
      if (res.status === 'COMPLETED') {
        this.handlePaid();
      } else if (res.status === 'FAILED') {
        this.errorMessage.set('Payment failed or was cancelled. Please retry checkout.');
        this.stopTimers();
      }
    } catch {
      // Transient polling errors are tolerated until user manually checks or timer expires.
    }
  }

  private handlePaid(): void {
    this.stopTimers();
    this.status.set('paid');
    this.errorMessage.set(null);
    this.paid.emit();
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
  }
}
