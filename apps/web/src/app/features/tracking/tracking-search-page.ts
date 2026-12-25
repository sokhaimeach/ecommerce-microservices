import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  EcButtonComponent,
  EcCardComponent,
  EcFormFieldComponent,
  EcInputComponent,
} from '@ec/ui';

@Component({
  selector: 'app-tracking-search-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    EcCardComponent,
    EcFormFieldComponent,
    EcInputComponent,
    EcButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto flex min-h-[70vh] w-full max-w-lg flex-col justify-center px-4 py-12">
      <div class="mb-6 text-center">
        <h1
          class="text-ec-ink"
          style="font-family: var(--ec-font-display); font-size: var(--ec-text-display-lg); line-height: 1.12;"
        >
          Track Your Parcel
        </h1>
        <p class="mt-2 text-sm text-ec-ink-secondary">
          Enter your CLOTHES tracking number to view live Phnom Penh rider telemetry and
          fulfillment milestones.
        </p>
      </div>

      <ec-card variant="default" padding="lg">
        <form [formGroup]="lookupForm" (ngSubmit)="onLookup()" novalidate class="flex flex-col gap-4">
          <ec-form-field
            label="Tracking Number"
            hint="Format: KH-YYYYMMDD-XXXX"
            [required]="true"
            [error]="submitted() && lookupForm.invalid ? 'Enter a valid tracking number.' : null"
          >
            <ec-input
              formControlName="trackingNumber"
              placeholder="KH-20261225-0001"
              [clearable]="true"
            />
          </ec-form-field>

          <ec-button type="submit" variant="primary" size="lg" [fullWidth]="true">
            Track Shipment
          </ec-button>
        </form>
      </ec-card>
    </div>
  `,
})
export class TrackingSearchPageComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);

  protected readonly submitted = signal<boolean>(false);
  readonly lookupForm = this.fb.nonNullable.group({
    trackingNumber: ['', [Validators.required, Validators.minLength(4)]],
  });

  protected onLookup(): void {
    this.submitted.set(true);
    if (this.lookupForm.invalid) {
      return;
    }
    const code = this.lookupForm.controls.trackingNumber.value.trim();
    void this.router.navigate(['/tracking', code]);
  }
}
