import { Athlete } from '../models/athlete';
import { Team } from '../models/team';

export type ImportColumnRole = 'ignore' | 'firstName' | 'lastName' | 'fullName' | 'teamName';

export interface RosterImportRow {
  firstName: string;
  lastName: string;
  teamName: string;
}

export interface RosterImportResult {
  importedCount: number;
  skippedCount: number;
  createdTeamsCount: number;
  athletes: Athlete[];
  teams: Team[];
}

export interface ParsedTable {
  rows: string[][];
  columnCount: number;
  hasHeader: boolean;
  headers: string[];
  dataRows: string[][];
  suggestedMapping: ImportColumnRole[];
}

export interface PreviewImportRow {
  index: number;
  firstName: string;
  lastName: string;
  teamName: string;
  status: 'ready' | 'duplicate' | 'invalid';
  reason: string | null;
  selected: boolean;
}

export const MAX_IMPORT_ROWS = 500;

function detectDelimiter(text: string): string {
  const sampleLines = text.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 5);
  const candidates = ['\t', ',', ';'];
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    let score = 0;
    for (const line of sampleLines) {
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === delim && !inQuotes) {
          score++;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestScore > 0 ? bestDelimiter : ',';
}

function parseDelimitedText(rawText: string, delimiter: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') {
        i++;
      }
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function normalizeHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function guessRoleFromHeader(header: string): ImportColumnRole {
  const norm = normalizeHeader(header);
  if (!norm) {
    return 'ignore';
  }
  if (['firstname', 'first', 'fname', 'givenname', 'given', 'forename'].includes(norm)) {
    return 'firstName';
  }
  if (['lastname', 'last', 'lname', 'surname', 'familyname', 'family'].includes(norm)) {
    return 'lastName';
  }
  if (['name', 'fullname', 'athlete', 'athletename', 'runner', 'runnername', 'student', 'studentname', 'player'].includes(norm)) {
    return 'fullName';
  }
  if (['team', 'teamname', 'school', 'group', 'squad', 'club', 'division', 'program'].includes(norm)) {
    return 'teamName';
  }
  return 'ignore';
}

export function parseRosterInput(rawText: string): ParsedTable {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      rows: [],
      columnCount: 0,
      hasHeader: false,
      headers: [],
      dataRows: [],
      suggestedMapping: [],
    };
  }

  const delimiter = detectDelimiter(trimmed);
  const rawRows = parseDelimitedText(trimmed, delimiter);
  if (rawRows.length === 0) {
    return {
      rows: [],
      columnCount: 0,
      hasHeader: false,
      headers: [],
      dataRows: [],
      suggestedMapping: [],
    };
  }

  const columnCount = rawRows.reduce((max, r) => Math.max(max, r.length), 0);
  const normalizedRows = rawRows.map((r) => {
    const padded = [...r];
    while (padded.length < columnCount) {
      padded.push('');
    }
    return padded;
  });

  const firstRowGuesses = normalizedRows[0].map((cell) => guessRoleFromHeader(cell));
  const hasHeader = firstRowGuesses.some((role) => role !== 'ignore');

  const headers = hasHeader
    ? normalizedRows[0]
    : Array.from({ length: columnCount }, (_, i) => `Column ${i + 1}`);
  const dataRows = hasHeader ? normalizedRows.slice(1) : normalizedRows;

  let suggestedMapping: ImportColumnRole[];
  if (hasHeader) {
    // Avoid assigning the same non-ignore role to multiple columns automatically
    const used = new Set<ImportColumnRole>();
    suggestedMapping = firstRowGuesses.map((role) => {
      if (role === 'ignore' || used.has(role)) {
        return 'ignore';
      }
      used.add(role);
      return role;
    });
  } else if (columnCount === 1) {
    suggestedMapping = ['fullName'];
  } else if (columnCount === 2) {
    suggestedMapping = ['firstName', 'lastName'];
  } else {
    suggestedMapping = Array.from({ length: columnCount }, (_, i) => {
      if (i === 0) return 'firstName';
      if (i === 1) return 'lastName';
      if (i === 2) return 'teamName';
      return 'ignore';
    });
  }

  return {
    rows: normalizedRows,
    columnCount,
    hasHeader,
    headers,
    dataRows,
    suggestedMapping,
  };
}

function splitFullName(raw: string): { firstName: string; lastName: string } {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { firstName: '', lastName: '' };
  }
  // Handle "Last, First" format
  if (cleaned.includes(',')) {
    const [lastPart, ...rest] = cleaned.split(',');
    return {
      firstName: rest.join(' ').trim(),
      lastName: lastPart.trim(),
    };
  }
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

function athleteKey(firstName: string, lastName: string, teamName: string): string {
  return `${firstName.trim().toLowerCase()}|${lastName.trim().toLowerCase()}|${teamName.trim().toLowerCase()}`;
}

export function buildImportPreview(
  dataRows: string[][],
  mapping: ImportColumnRole[],
  existingAthletes: Athlete[]
): PreviewImportRow[] {
  const existingKeys = new Set<string>(
    existingAthletes.map((a) => athleteKey(a.firstName, a.lastName, a.team?.name ?? ''))
  );
  const seenInFile = new Set<string>();

  const firstIdx = mapping.indexOf('firstName');
  const lastIdx = mapping.indexOf('lastName');
  const fullIdx = mapping.indexOf('fullName');
  const teamIdx = mapping.indexOf('teamName');

  return dataRows.map((cells, index) => {
    let firstName = firstIdx >= 0 ? (cells[firstIdx] ?? '').trim() : '';
    let lastName = lastIdx >= 0 ? (cells[lastIdx] ?? '').trim() : '';
    const teamName = teamIdx >= 0 ? (cells[teamIdx] ?? '').trim() : '';

    if (fullIdx >= 0 && (!firstName || !lastName)) {
      const split = splitFullName(cells[fullIdx] ?? '');
      if (!firstName) firstName = split.firstName;
      if (!lastName) lastName = split.lastName;
    }

    let status: 'ready' | 'duplicate' | 'invalid' = 'ready';
    let reason: string | null = null;

    if (!firstName && !lastName) {
      status = 'invalid';
      reason = 'Missing name';
    } else if (!firstName) {
      status = 'invalid';
      reason = 'Missing first name';
    } else if (!lastName) {
      status = 'invalid';
      reason = 'Missing last name';
    } else if (firstName.length > 30) {
      status = 'invalid';
      reason = 'First name over 30 chars';
    } else if (lastName.length > 30) {
      status = 'invalid';
      reason = 'Last name over 30 chars';
    } else if (teamName.length > 50) {
      status = 'invalid';
      reason = 'Team name over 50 chars';
    } else {
      const key = athleteKey(firstName, lastName, teamName);
      if (existingKeys.has(key)) {
        status = 'duplicate';
        reason = 'Already on roster';
      } else if (seenInFile.has(key)) {
        status = 'duplicate';
        reason = 'Duplicate in import';
      } else {
        seenInFile.add(key);
      }
    }

    return {
      index,
      firstName,
      lastName,
      teamName,
      status,
      reason,
      selected: status === 'ready',
    };
  });
}

export function getNewTeamNames(previewRows: PreviewImportRow[], existingTeams: Team[]): string[] {
  const existingNames = new Set(existingTeams.map((t) => t.name.trim().toLowerCase()));
  const seenNew = new Set<string>();
  const newNames: string[] = [];

  for (const row of previewRows) {
    if (!row.selected || row.status !== 'ready') {
      continue;
    }
    const name = row.teamName.trim();
    if (!name) {
      continue;
    }
    const lower = name.toLowerCase();
    if (!existingNames.has(lower) && !seenNew.has(lower)) {
      seenNew.add(lower);
      newNames.push(name);
    }
  }

  return newNames;
}

export function downloadRosterTemplateCsv(): void {
  const lines = [
    'First Name,Last Name,Team',
    'Maya,Lin,Varsity',
    'Jordan,Rivera,JV',
    'Sam,Patel,',
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'roster-template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
