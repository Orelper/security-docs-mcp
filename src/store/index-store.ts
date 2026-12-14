import { existsSync } from "node:fs";
import Database from "better-sqlite3";
import * as sqliteVec from "sqlite-vec";
import type { Guide, Passage, SectionText } from "../types.js";
import { absoluteLinks } from "./links.js";
import { schema } from "./schema.js";

const SITE = "https://cheatsheetseries.owasp.org/cheatsheets";
const guideUrl = (guideId: string) => `${SITE}/${guideId}.html`;

export interface NewSection {
  guideId: string;
  parentId: number | null;
  anchor: string;
  heading: string;
  path: string[];
  body: string;
}

export interface NewChunk {
  sectionId: number;
  guideTitle: string;
  path: string[];
  text: string;
  vector: Float32Array;
}

export type IndexStore = ReturnType<typeof createStore>;

/** Creates an empty index. Pass ":memory:" for one that is never written to disk. */
export function createIndex(path: string, dimensions: number): IndexStore {
  const db = new Database(path);
  sqliteVec.load(db);
  db.exec(schema(dimensions));
  return createStore(db);
}

/** Opens a finished index for searching. Nothing can be written through it. */
export function openIndex(path: string): IndexStore {
  if (!existsSync(path)) throw new Error(`No search index at ${path}. Run "npm run build:index" first.`);
  const db = new Database(path, { readonly: true });
  sqliteVec.load(db);
  return createStore(db);
}

/** Every SQL statement in the project lives here. */
function createStore(db: Database.Database) {
  return { ...writers(db), ...searches(db), ...readers(db), close: () => db.close() };
}

function writers(db: Database.Database) {
  return {
    addGuide(guide: Omit<Guide, "url">): void {
      db.prepare("INSERT INTO guides (id, title) VALUES (?, ?)").run(guide.id, guide.title);
    },

    addSection(s: NewSection): number {
      const result = db
        .prepare("INSERT INTO sections (guide_id, parent_id, anchor, heading, path, body) VALUES (?, ?, ?, ?, ?, ?)")
        .run(s.guideId, s.parentId, s.anchor, s.heading, JSON.stringify(s.path), s.body);
      return Number(result.lastInsertRowid);
    },

    addChunks: db.transaction((chunks: NewChunk[]) => {
      const addText = db.prepare("INSERT INTO chunks (section_id, text) VALUES (?, ?)");
      const addWords = db.prepare("INSERT INTO chunk_words (rowid, title, path, text) VALUES (?, ?, ?, ?)");
      const addVector = db.prepare("INSERT INTO chunk_vectors (rowid, embedding) VALUES (?, ?)");
      for (const { sectionId, guideTitle, path, text, vector } of chunks) {
        const id = addText.run(sectionId, text).lastInsertRowid;
        addWords.run(id, guideTitle, path.join(" "), text);
        addVector.run(BigInt(id), vector);
      }
    }),
  };
}

function searches(db: Database.Database) {
  return {
    /** Chunk ids, best first. A chunk matches when it contains any of the query's words. */
    keywordSearch(query: string, limit: number): number[] {
      const words = query.match(/[\p{L}\p{N}]+/gu);
      if (!words) return [];
      // Quoting each word stops FTS5 from reading AND, * or : as search syntax.
      const match = words.map((word) => `"${word}"`).join(" OR ");
      return db
        .prepare("SELECT rowid FROM chunk_words WHERE chunk_words MATCH ? ORDER BY rank LIMIT ?")
        .pluck()
        .all(match, limit) as number[];
    },

    /** Chunk ids, nearest in meaning first. */
    vectorSearch(vector: Float32Array, limit: number): number[] {
      return db
        .prepare("SELECT rowid FROM chunk_vectors WHERE embedding MATCH ? AND k = ? ORDER BY distance")
        .pluck()
        .all(vector, limit) as number[];
    },
  };
}

interface SectionRow {
  id: number;
  guide_id: string;
  title: string;
  anchor: string;
  path: string;
  text: string;
}

const citation = (row: SectionRow) => ({
  guideId: row.guide_id,
  guideTitle: row.title,
  sectionId: row.anchor,
  path: JSON.parse(row.path) as string[],
  text: absoluteLinks(row.text, guideUrl(row.guide_id)),
  url: `${guideUrl(row.guide_id)}#${row.anchor}`,
});

function readers(db: Database.Database) {
  return {
    /** Passages in the order of the given chunk ids. */
    passages(chunkIds: number[]): Passage[] {
      const find = db.prepare(`
        SELECT c.id, s.guide_id, g.title, s.anchor, s.path, c.text
        FROM chunks c JOIN sections s ON s.id = c.section_id JOIN guides g ON g.id = s.guide_id
        WHERE c.id = ?`);
      return chunkIds.map((id) => citation(find.get(id) as SectionRow));
    },

    section(guideId: string, anchor: string): SectionText | undefined {
      const row = db
        .prepare(
          `SELECT s.id, s.guide_id, g.title, s.anchor, s.path, s.body AS text
           FROM sections s JOIN guides g ON g.id = s.guide_id
           WHERE s.guide_id = ? AND s.anchor = ?`,
        )
        .get(guideId, anchor) as SectionRow | undefined;
      if (!row) return undefined;
      const subsections = db
        .prepare("SELECT anchor AS sectionId, heading FROM sections WHERE parent_id = ? ORDER BY id")
        .all(row.id) as SectionText["subsections"];
      return { ...citation(row), subsections };
    },

    /** Section ids of one guide, in reading order. Empty when the guide does not exist. */
    sectionIds(guideId: string): string[] {
      return db.prepare("SELECT anchor FROM sections WHERE guide_id = ? ORDER BY id").pluck().all(guideId) as string[];
    },

    guides(contains = ""): Guide[] {
      const rows = db
        .prepare("SELECT id, title FROM guides WHERE instr(lower(title), lower(?)) > 0 ORDER BY title")
        .all(contains) as Omit<Guide, "url">[];
      return rows.map((guide) => ({ ...guide, url: guideUrl(guide.id) }));
    },
  };
}
