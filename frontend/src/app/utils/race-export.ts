export interface ExportableLapEntry {
  firstName: string;
  lastName: string;
  teamName?: string | null;
  totalTimeMillis: number;
  laps: number[];
  relayGroupId?: number | null;
  relayLeg?: number | null;
  relayTotalLegs?: number | null;
}

export interface ExportableRace {
  raceName: string;
  startTime: string;
  entries: ExportableLapEntry[];
}

export function formatStopwatch(ms: number): string {
  const safe = Math.max(0, Math.round(ms));
  const hundredths = Math.floor((safe % 1000) / 10);
  const seconds = Math.floor((safe / 1000) % 60);
  const minutes = Math.floor((safe / (1000 * 60)) % 60);
  const hours = Math.floor(safe / (1000 * 60 * 60));

  const m = minutes.toString().padStart(2, '0');
  const s = seconds.toString().padStart(2, '0');
  const cs = hundredths.toString().padStart(2, '0');

  if (hours >= 1) {
    return `${hours.toString().padStart(2, '0')}:${m}:${s}.${cs}`;
  }
  return `${m}:${s}.${cs}`;
}

export function formatRaceDateShort(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return raw;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function csvEscape(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function slugifyFilename(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'race-results';
}

function groupEntries(entries: ExportableLapEntry[]): {
  relayGroups: { groupId: number; entries: ExportableLapEntry[]; totalTime: number }[];
  individuals: ExportableLapEntry[];
} {
  const relayMap = new Map<number, ExportableLapEntry[]>();
  const individuals: ExportableLapEntry[] = [];

  for (const entry of entries) {
    if (entry.relayGroupId != null) {
      const list = relayMap.get(entry.relayGroupId) ?? [];
      list.push(entry);
      relayMap.set(entry.relayGroupId, list);
    } else {
      individuals.push(entry);
    }
  }

  const relayGroups = Array.from(relayMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([groupId, list]) => {
      const sorted = [...list].sort((a, b) => (a.relayLeg ?? 0) - (b.relayLeg ?? 0));
      return {
        groupId,
        entries: sorted,
        totalTime: sorted.reduce((sum, item) => sum + item.totalTimeMillis, 0),
      };
    });

  individuals.sort((a, b) => a.totalTimeMillis - b.totalTimeMillis);

  return { relayGroups, individuals };
}

function fullName(entry: ExportableLapEntry): string {
  return `${entry.firstName} ${entry.lastName}`.trim();
}

export function downloadRaceCsv(race: ExportableRace): string {
  const { relayGroups, individuals } = groupEntries(race.entries);
  const allEntries = [...relayGroups.flatMap(g => g.entries), ...individuals];
  const maxLaps = allEntries.reduce((max, p) => Math.max(max, p.laps?.length ?? 0), 0);

  const headers = [
    'Race Name',
    'Date',
    'Type',
    'Leg',
    'Athlete',
    'Team',
    'Total Time',
    'Relay Total',
  ];
  for (let i = 1; i <= maxLaps; i++) {
    headers.push(`Lap ${i}`);
  }

  const formattedDate = formatRaceDateShort(race.startTime);
  const rows: string[][] = [headers];

  for (const group of relayGroups) {
    const relayTotal = formatStopwatch(group.totalTime);
    for (const entry of group.entries) {
      const row = [
        race.raceName,
        formattedDate,
        `Relay ${group.groupId}`,
        `${entry.relayLeg ?? ''} of ${entry.relayTotalLegs ?? group.entries.length}`,
        fullName(entry),
        entry.teamName || 'No Team',
        formatStopwatch(entry.totalTimeMillis),
        relayTotal,
      ];
      for (let i = 0; i < maxLaps; i++) {
        row.push(entry.laps?.[i] !== undefined ? formatStopwatch(entry.laps[i]) : '');
      }
      rows.push(row);
    }
  }

  for (const entry of individuals) {
    const row = [
      race.raceName,
      formattedDate,
      'Individual',
      '',
      fullName(entry),
      entry.teamName || 'No Team',
      formatStopwatch(entry.totalTimeMillis),
      '',
    ];
    for (let i = 0; i < maxLaps; i++) {
      row.push(entry.laps?.[i] !== undefined ? formatStopwatch(entry.laps[i]) : '');
    }
    rows.push(row);
  }

  const csvContent = rows
    .map(row => row.map(cell => csvEscape(cell)).join(','))
    .join('\r\n');

  const dateStamp = race.startTime ? race.startTime.slice(0, 10) : 'results';
  const filename = `${slugifyFilename(race.raceName)}-${dateStamp}.csv`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}

export function formatRaceSummaryText(race: ExportableRace): string {
  const { relayGroups, individuals } = groupEntries(race.entries);
  const lines: string[] = [
    `${race.raceName} (${formatRaceDateShort(race.startTime)})`,
  ];

  for (const group of relayGroups) {
    lines.push('');
    lines.push(`Relay ${group.groupId} — ${formatStopwatch(group.totalTime)}`);
    for (const entry of group.entries) {
      const total = formatStopwatch(entry.totalTimeMillis);
      const splits = (entry.laps?.length ?? 0) > 1
        ? ` (${entry.laps.map(l => formatStopwatch(l)).join(', ')})`
        : '';
      lines.push(`  #${entry.relayLeg} ${fullName(entry)}: ${total}${splits}`);
    }
  }

  if (individuals.length > 0) {
    lines.push('');
    for (const entry of individuals) {
      const team = entry.teamName ? ` [${entry.teamName}]` : '';
      const total = formatStopwatch(entry.totalTimeMillis);
      const splits = (entry.laps?.length ?? 0) > 1
        ? ` (${entry.laps.map(l => formatStopwatch(l)).join(', ')})`
        : '';
      lines.push(`${fullName(entry)}${team}: ${total}${splits}`);
    }
  }

  return lines.join('\n');
}
