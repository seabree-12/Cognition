export interface Subject {
  id: string;
  title: string;
  body: string;
}
export interface Path {
  id: string;
  title: string;
  subject: string;
  steps: string[];
  done: string[];
  current: string | null;
  next_question: string;
}
export interface Diagram {
  sourceLine: number;
  id: string;
  localId: string;
  title: string;
  note: string;
  subjects: string[];
  source: string;
  caption: string;
}
export interface Note {
  id: string;
  title: string;
  subjects: string[];
  aliases?: string[];
  tags?: string[];
  body: string;
  assets: Record<string, string>;
  diagrams: Diagram[];
  backlinks: string[];
  explanations?: Record<string, Record<string, string>>;
}
export interface Database {
  subjects: Subject[];
  paths: Path[];
  notes: Note[];
  diagrams: Diagram[];
}
