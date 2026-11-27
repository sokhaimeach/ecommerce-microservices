import { DecimalPipe } from '@angular/common';
import {
  Component,
  ElementRef,
  computed,
  effect,
  input,
  viewChild,
} from '@angular/core';
import QRCode from 'qrcode';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-bakong-khqr-card',
  standalone: true,
  imports: [DecimalPipe],
  template: `
    <div
      [class]="
        'relative bg-white rounded-2xl md:rounded-[22px] shadow-lg border border-gray-100 overflow-hidden text-left mx-auto select-none ' +
        extraClass()
      "
      [style.maxWidth.px]="size() + 70"
    >
      <div class="relative bg-[#E11E26] h-11 md:h-12 flex items-center justify-center px-4">
        <svg
          viewBox="0 0 110 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 md:h-4.5 w-auto"
          role="img"
          aria-label="KHQR"
        >
          <path
            d="M6 3H10.5V21H6V3ZM11 12.8L18.8 3H24.5L15.2 13.5L25 21H19.2L11 14.2V21H6.5V12.8H11Z"
            fill="#FFFFFF"
          />
          <path d="M29 3H33.5V10.2H42.5V3H47V21H42.5V13.8H33.5V21H29V3Z" fill="#FFFFFF" />
          <rect
            x="52"
            y="3"
            width="18"
            height="18"
            rx="3.5"
            stroke="#FFFFFF"
            stroke-width="3.8"
            fill="none"
          />
          <rect x="58.5" y="9.5" width="5" height="5" rx="1" fill="#FFFFFF" />
          <path
            d="M76 3H86C90.2 3 93.2 5.5 93.2 9.2C93.2 12.2 91 14.3 87.8 15L94 21H88.5L82.8 15.2H80.5V21H76V3ZM80.5 6.6V11.8H85.5C87.6 11.8 88.8 10.8 88.8 9.2C88.8 7.6 87.6 6.6 85.5 6.6H80.5Z"
            fill="#FFFFFF"
          />
        </svg>

        <div
          class="absolute right-0 top-full w-0 h-0 border-t-[14px] border-t-[#E11E26] border-l-[14px] border-l-transparent z-10 pointer-events-none"
          aria-hidden="true"
        ></div>
      </div>

      <div class="px-5 pt-3.5 pb-2">
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="text-gray-900 text-[13px] md:text-sm font-semibold tracking-tight truncate">
              {{ resolvedMerchantName() }}
            </div>
            @if (amountKhr() !== undefined && amountKhr()! > 0) {
              <div class="text-[10px] md:text-[11px] tabular-nums text-gray-500 font-medium mt-0.5">
                ≈ {{ amountKhr() | number }} KHR
              </div>
            }
          </div>

          @if (amount() !== undefined && amount()! > 0) {
            <div class="text-right shrink-0">
              <div class="text-gray-900 tabular-nums font-bold text-sm md:text-base leading-tight">
                {{
                  currency() === 'KHR'
                    ? (amount() | number) + ' ៛'
                    : '$' + (amount() | number: '1.2-2')
                }}
              </div>
              <div class="text-[9px] md:text-[10px] text-gray-500 uppercase tracking-wider font-semibold">
                {{ currency() }}
              </div>
            </div>
          }
        </div>
      </div>

      <div class="border-b border-dashed border-gray-200 mx-5 my-1"></div>

      <div class="p-4 md:p-5 flex items-center justify-center bg-white">
        <div class="relative inline-flex items-center justify-center" [style.width.px]="size()" [style.height.px]="size()">
          <canvas #qrCanvas [width]="size()" [height]="size()" class="block"></canvas>
          <div
            class="absolute rounded-full bg-white p-0.5 flex items-center justify-center pointer-events-none"
            [style.width.px]="badgeSize()"
            [style.height.px]="badgeSize()"
            aria-hidden="true"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" class="h-full w-full">
              <circle cx="50" cy="50" r="46" fill="#000000" stroke="#FFFFFF" stroke-width="6.5" />
              <g transform="translate(50, 52) scale(0.046, -0.046) translate(-270, -600)" fill="#FFFFFF">
                <path d="M388 531V102Q388 0 238 0H59V138Q200 138 200 185V531H50V669H200V806L95 905L43 955Q12 984 12 1012Q12 1033 28 1053L65 1102L140 1200H388V1062H140L388 840V669H488V531Z" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      <div class="pb-3 md:pb-4"></div>
    </div>
  `,
})
export class BakongKhqrCardComponent {
  readonly payload = input.required<string>();
  readonly merchantName = input<string | undefined>(undefined);
  readonly amount = input<number | undefined>(undefined);
  readonly amountKhr = input<number | undefined>(undefined);
  readonly currency = input<'USD' | 'KHR'>('USD');
  readonly size = input(220);
  readonly extraClass = input('');

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('qrCanvas');

  protected readonly resolvedMerchantName = computed(
    () => this.merchantName() || environment.bakongMerchantName || 'DevClothes',
  );
  protected readonly badgeSize = computed(() => Math.round(this.size() * 0.17));

  constructor() {
    effect(() => {
      const canvas = this.canvasRef()?.nativeElement;
      const text = this.payload();
      const width = this.size();
      if (!canvas || !text) return;

      QRCode.toCanvas(canvas, text, {
        width,
        margin: 0,
        errorCorrectionLevel: 'Q',
        color: { dark: '#000000', light: '#FFFFFF' },
      }).catch((err: unknown) => {
        console.error('Failed to render KHQR canvas:', err);
      });
    });
  }
}
