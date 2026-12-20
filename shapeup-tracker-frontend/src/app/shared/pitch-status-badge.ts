import { Component, computed, input } from '@angular/core';
import { PitchStatus, pitchStatusInfo } from '../core/models/project';

/** A coloured pill with the pitch's state, e.g. "Bet". Its title explains what the state means. */
@Component({
  selector: 'app-pitch-status-badge',
  template: `<span class="rounded-full border px-2 py-0.5 text-xs font-normal" [class]="info().tone" [title]="info().description">{{ info().label }}</span>`,
})
export class PitchStatusBadge {
  readonly status = input.required<PitchStatus>();
  protected readonly info = computed(() => pitchStatusInfo(this.status()));
}
