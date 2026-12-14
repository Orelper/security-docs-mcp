/** Three views of the same text: sections to read, chunks to search by word, vectors to search by meaning. */
export const schema = (dimensions: number) => `
  CREATE TABLE guides (
    id    TEXT PRIMARY KEY,
    title TEXT NOT NULL
  );
  CREATE TABLE sections (
    id        INTEGER PRIMARY KEY,
    guide_id  TEXT NOT NULL REFERENCES guides(id),
    parent_id INTEGER REFERENCES sections(id),
    anchor    TEXT NOT NULL,
    heading   TEXT NOT NULL,
    path      TEXT NOT NULL, -- JSON array of headings
    body      TEXT NOT NULL,
    UNIQUE (guide_id, anchor)
  );
  CREATE TABLE chunks (
    id         INTEGER PRIMARY KEY,
    section_id INTEGER NOT NULL REFERENCES sections(id),
    text       TEXT NOT NULL
  );
  CREATE VIRTUAL TABLE chunk_words USING fts5(title, path, text, tokenize = 'porter unicode61');
  CREATE VIRTUAL TABLE chunk_vectors USING vec0(embedding float[${dimensions}] distance_metric=cosine);
`;
