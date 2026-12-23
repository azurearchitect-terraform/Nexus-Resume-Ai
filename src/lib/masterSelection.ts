import type { MasterResume } from "../types";
import { computeMatchScore, type MatchScoreOptions, type MatchScoreResult } from "./matchScore";

export function masterResumeText(data: MasterResume["data"]): string {
  return typeof data === "string" ? data : JSON.stringify(data, null, 2);
}

export const EDITOR_CANDIDATE_ID = "__editor__";

export interface MasterComparison {
  id: string;
  name: string;
  text: string;
  analysis: MatchScoreResult;
  /** This candidate is the text currently in the editor, not a saved master's stored content. */
  fromEditor: boolean;
}

function canonicalResume(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text));
  } catch {
    return text.replace(/\s+/g, " ").trim();
  }
}

/** The editor holds text that differs from the selected master as saved (or matches no saved master). */
export function hasUnsavedEdits(selected: MasterResume | undefined, editorText: string): boolean {
  if (!editorText.trim()) return false;
  if (!selected) return true;
  return canonicalResume(editorText) !== canonicalResume(masterResumeText(selected.data));
}

/**
 * Score every saved master against the job description, best first.
 *
 * The editor's text stands in for the selected master (it may carry edits), and competes
 * as its own candidate when no saved master is selected. Returns an empty list - never
 * throws - when there is nothing to score, so a selection problem cannot block an
 * optimization of the text already in the editor.
 */
export function compareMasterResumes(
  masters: MasterResume[],
  jd: string,
  selectedId: string,
  currentText: string,
  options: MatchScoreOptions = {}
): MasterComparison[] {
  if (!jd.trim()) return [];
  const comparisons: MasterComparison[] = [];
  const hasEditorText = currentText.trim().length > 0;
  for (const master of masters) {
    const fromEditor = master.id === selectedId && hasEditorText;
    const text = fromEditor ? currentText : masterResumeText(master.data);
    const analysis = computeMatchScore(text, jd, options);
    if (analysis) comparisons.push({ id: master.id, name: master.name, text, analysis, fromEditor });
  }
  if (hasEditorText && !masters.some((master) => master.id === selectedId)) {
    const analysis = computeMatchScore(currentText, jd, options);
    if (analysis) {
      comparisons.push({ id: EDITOR_CANDIDATE_ID, name: "Current editor text", text: currentText, analysis, fromEditor: true });
    }
  }
  const isCurrent = (candidate: MasterComparison) => candidate.fromEditor || candidate.id === selectedId;
  return comparisons.sort((a, b) =>
    b.analysis.score - a.analysis.score || Number(isCurrent(b)) - Number(isCurrent(a))
  );
}

export interface MasterSourceDecision {
  comparison: MasterComparison[];
  /** The resume to optimize; null when nothing could be scored (optimize the editor text as before). */
  best: MasterComparison | null;
  /** Move the editor and the selected master to `best`; false when that would discard the user's unsaved edits. */
  syncEditor: boolean;
}

export function selectMasterSource(
  masters: MasterResume[],
  jd: string,
  selectedId: string,
  editorText: string,
  options: MatchScoreOptions = {}
): MasterSourceDecision {
  const comparison = compareMasterResumes(masters, jd, selectedId, editorText, options);
  const best = comparison[0] ?? null;
  const selected = masters.find((master) => master.id === selectedId);
  return {
    comparison,
    best,
    syncEditor: best !== null && !best.fromEditor && !hasUnsavedEdits(selected, editorText),
  };
}

interface BundledEduTarget {
  institution: string;
  degree: string;
  semester: string;
  expectedCompletion: string;
}

function bundledEducationTargets(bundledMaster: unknown): BundledEduTarget[] {
  const edu = (bundledMaster as any)?.education;
  if (!Array.isArray(edu)) return [];
  return edu
    .map((entry: any) => ({
      institution: String(entry?.institution || entry?.school || "").trim().toLowerCase(),
      degree: String(entry?.degree || "").trim().toLowerCase(),
      semester: String(entry?.semester ?? entry?.sem ?? "").trim(),
      expectedCompletion: String(entry?.expected_completion ?? "").trim(),
    }))
    .filter((entry) => entry.institution && entry.degree && (entry.semester || entry.expectedCompletion));
}

function institutionsMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const norm = (s: string) => s.replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  return na === nb || na.includes(nb) || nb.includes(na);
}

function degreesMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const norm = (s: string) => s.replace(/[^a-z0-9]+/g, " ").trim();
  const na = norm(a);
  const nb = norm(b);
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  return false;
}

function upgradeSemesterString(currentSem: string, targetSem: string): string | null {
  const currentNum = Number(currentSem);
  const targetNum = Number(targetSem);
  if (Number.isFinite(currentNum) && Number.isFinite(targetNum) && currentNum < targetNum) {
    return targetSem;
  }
  if (!Number.isFinite(targetNum)) return null;

  // Handle "Pursuing (Sem 5)", "Sem - 5", "Sem 5", "Semester 5", "Sem - 5th"
  const semFirst = currentSem.match(/^(.*?\b(?:sem(?:ester)?\s*[-–:]?\s*))(\d+)(st|nd|rd|th)?(.*)$/i);
  if (semFirst && Number(semFirst[2]) < targetNum) {
    const suffix = semFirst[3] ? (targetNum === 6 ? "th" : semFirst[3]) : "";
    return `${semFirst[1]}${targetSem}${suffix}${semFirst[4]}`;
  }

  // Handle "5th Sem", "5th Semester", "Pursuing (5th Sem)"
  const numFirst = currentSem.match(/^(.*?\b)(\d+)(st|nd|rd|th)?(\s*sem(?:ester)?\b.*)$/i);
  if (numFirst && Number(numFirst[2]) < targetNum) {
    const suffix = numFirst[3] ? (targetNum === 6 ? "th" : numFirst[3]) : "";
    return `${numFirst[1]}${targetSem}${suffix}${numFirst[4]}`;
  }

  const embedded = currentSem.match(/^(.*?\b)(\d+)(st|nd|rd|th)?(\b.*)$/i);
  if (embedded && Number(embedded[2]) < targetNum) {
    const suffix = embedded[3] ? (targetNum === 6 ? "th" : embedded[3]) : "";
    return `${embedded[1]}${targetSem}${suffix}${embedded[4]}`;
  }
  return null;
}

function reconcileEducationLine(line: string, target: BundledEduTarget): string {
  if (!line.toLowerCase().includes(target.institution)) return line;
  let updated = line;

  // Replace stale March 2027 expected completion with the bundled target (e.g. June 2027)
  if (target.expectedCompletion && /june\s*2027/i.test(target.expectedCompletion)) {
    updated = updated.replace(/\bExpected\s*[:\-]?\s*Mar(?:ch)?\s*[-–]?\s*2027\b/gi, `Expected ${target.expectedCompletion}`);
  }

  if (Number(target.semester) === 6) {
    updated = updated
      .replace(
        /\b(Sem(?:ester)?\s*(?:[-–:]\s*(?:Pursuing\s*\(\s*Sem\s*)?|[-–:\s]+))5(th)?(\s*\)?)\b/gi,
        (_m, prefix, ord, tail) => `${prefix}${target.semester}${ord ? "th" : ""}${tail}`
      )
      .replace(
        /\b5(th)?(\s*sem(?:ester)?)\b/gi,
        (_m, ord, tail) => `${target.semester}${ord ? "th" : ""}${tail}`
      );

    // If the line mentions the target institution + Expected ... 2027 but has no semester token yet, insert Sem 6
    if (!/\bsem(?:ester)?\b/i.test(updated) && /\|\s*Expected\b/i.test(updated)) {
      updated = updated.replace(/(\|\s*)(Expected\b)/i, `$1Sem ${target.semester} | $2`);
    }
  }

  return updated;
}

/**
 * Updates stale semester values (e.g. "5" -> "6", "5th Sem" -> "6th Sem") and stale expected completion
 * dates (e.g. "Expected March 2027" -> "Sem 6 | Expected June 2027") inside cached localStorage/Firestore
 * master resumes when they match the bundled master resume's institution & degree.
 */
export function reconcileBundledEducationText(
  rawText: string,
  bundledMaster: unknown
): { text: string; changed: boolean } {
  const targets = bundledEducationTargets(bundledMaster);
  if (!rawText || targets.length === 0) return { text: rawText, changed: false };

  try {
    const parsed = JSON.parse(rawText);
    const { data, changed } = reconcileBundledEducationData(parsed, targets);
    if (!changed) return { text: rawText, changed: false };
    return { text: JSON.stringify(data, null, 2), changed: true };
  } catch {
    let updated = rawText;
    let changed = false;
    for (const target of targets) {
      const next = reconcileEducationLine(updated, target);
      if (next !== updated) {
        updated = next;
        changed = true;
      }
    }
    return { text: updated, changed };
  }
}

function reconcileBundledEducationData(
  data: any,
  targets: BundledEduTarget[]
): { data: any; changed: boolean } {
  if (!data || typeof data !== "object" || !Array.isArray(data.education)) {
    return { data, changed: false };
  }
  let changed = false;
  const nextEducation = data.education.map((entry: any) => {
    if (typeof entry === "string") {
      let updated = entry;
      for (const target of targets) {
        const next = reconcileEducationLine(updated, target);
        if (next !== updated) {
          updated = next;
          changed = true;
        }
      }
      return updated;
    }
    if (!entry || typeof entry !== "object") return entry;
    const inst = String(entry.institution || entry.school || "").trim().toLowerCase();
    const deg = String(entry.degree || "").trim().toLowerCase();
    const match = targets.find((t) => institutionsMatch(t.institution, inst) && degreesMatch(t.degree, deg));
    if (!match) return entry;

    const updates: Record<string, unknown> = {};
    let entryChanged = false;

    if (match.semester) {
      const currentSem = String(entry.semester ?? entry.sem ?? "").trim();
      if (!currentSem) {
        updates.semester = match.semester;
        entryChanged = true;
      } else if (currentSem !== match.semester) {
        const nextSem = upgradeSemesterString(currentSem, match.semester);
        if (nextSem && nextSem !== currentSem) {
          updates.semester = nextSem;
          entryChanged = true;
        }
      }
    }

    if (match.expectedCompletion && /june\s*2027/i.test(match.expectedCompletion)) {
      const currentExpected = String(entry.expected_completion ?? "").trim();
      if (/march\s*[-–]?\s*2027/i.test(currentExpected)) {
        updates.expected_completion = match.expectedCompletion;
        entryChanged = true;
      }
    }

    if (!entryChanged) return entry;
    changed = true;
    const updated = { ...entry, ...updates };
    if ("semester" in updates && "sem" in updated) delete updated.sem;
    return updated;
  });

  if (!changed) return { data, changed: false };
  return { data: { ...data, education: nextEducation }, changed: true };
}

export function reconcileBundledEducation(
  resumes: MasterResume[],
  bundledMaster: unknown
): { resumes: MasterResume[]; changed: boolean } {
  const targets = bundledEducationTargets(bundledMaster);
  if (!Array.isArray(resumes) || targets.length === 0) return { resumes, changed: false };

  let anyChanged = false;
  const nextResumes = resumes.map((resume) => {
    if (!resume || !resume.data) return resume;
    if (typeof resume.data === "string") {
      const { text, changed } = reconcileBundledEducationText(resume.data, bundledMaster);
      if (!changed) return resume;
      anyChanged = true;
      try {
        return { ...resume, data: JSON.parse(text) };
      } catch {
        return { ...resume, data: text as any };
      }
    }
    const { data, changed } = reconcileBundledEducationData(resume.data, targets);
    if (!changed) return resume;
    anyChanged = true;
    return { ...resume, data };
  });

  return { resumes: anyChanged ? nextResumes : resumes, changed: anyChanged };
}
