import { Injectable } from '@angular/core';
import { AthleteSortField, SortRule, getDefaultSortRules } from '../utils/athlete-filter-sort';

const STORAGE_KEY = 'athlete_sort_rules_v1';
const VALID_FIELDS = new Set<AthleteSortField>(['team', 'firstName', 'lastName', 'selected']);

@Injectable({
  providedIn: 'root',
})
export class AthleteSortService {
  private rules: SortRule[] = this.loadRules();

  private getInitialRules(): SortRule[] {
    return [
      { field: 'selected', direction: 'asc' },
      ...getDefaultSortRules(),
    ];
  }

  private loadRules(): SortRule[] {
    if (typeof localStorage === 'undefined') {
      return this.getInitialRules();
    }

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return this.getInitialRules();
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return this.getInitialRules();
      }

      const valid = parsed.filter(
        (item): item is SortRule =>
          item &&
          VALID_FIELDS.has(item.field) &&
          (item.direction === 'asc' || item.direction === 'desc')
      );

      return valid.length > 0 ? valid : this.getInitialRules();
    } catch {
      return this.getInitialRules();
    }
  }

  private saveRules(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.rules));
    } catch {
      // Ignore storage errors (e.g. private browsing quota limits)
    }
  }

  getRules(includeFields: AthleteSortField[]): SortRule[] {
    const allowed = new Set(includeFields);
    return this.rules.filter(rule => allowed.has(rule.field));
  }

  setRules(updatedSubset: SortRule[], managedFields: AthleteSortField[]): void {
    const managed = new Set(managedFields);
    const result: SortRule[] = [];
    let subsetIndex = 0;

    // Replace managed fields in place so hidden fields (like 'selected' on Roster) keep their exact position
    for (const existing of this.rules) {
      if (managed.has(existing.field)) {
        if (subsetIndex < updatedSubset.length) {
          result.push(updatedSubset[subsetIndex++]);
        }
      } else {
        result.push(existing);
      }
    }

    // Append any newly added rules from the subset
    while (subsetIndex < updatedSubset.length) {
      result.push(updatedSubset[subsetIndex++]);
    }

    this.rules = result;
    this.saveRules();
  }
}
