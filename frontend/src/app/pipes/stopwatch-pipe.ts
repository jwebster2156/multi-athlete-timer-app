import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'stopwatch',
})
export class StopwatchPipe implements PipeTransform {

  transform(value: number | undefined | null): string {
    if (value === undefined || value === null || value < 0) {
      return '00:00:00.00'; 
    }

    // 1. Extract the totals
    const hundredths = Math.floor((value % 1000) / 10);
    const seconds = Math.floor((value / 1000) % 60);
    const minutes = Math.floor((value / (1000 * 60)) % 60);
    const hours = Math.floor(value / (1000 * 60 * 60));

    // 2. Format with leading zeros
    const m = minutes.toString().padStart(2, '0');
    const s = seconds.toString().padStart(2, '0');
    const ms = hundredths.toString().padStart(2, '0');

    if (hours >= 1) {
      const h = hours.toString().padStart(2, '0');
      return `${h}:${m}:${s}.${ms}`;
    }

    return `${m}:${s}.${ms}`;

    }

}
