import { getCollection } from 'astro:content';

export const COLLECTIONS = ['literary', 'reflections', 'finance', 'papers', 'projects'] as const;
export type GardenCollection = typeof COLLECTIONS[number];

export interface NoteRef {
  slug: string;
  collection: GardenCollection;
  title: string;
}

// All notes across all collections, each tagged with which collection it's from.
export async function getAllNotes() {
  const [literary, reflections, finance, papers, projects] = await Promise.all([
    getCollection('literary'),
    getCollection('reflections'),
    getCollection('finance'),
    getCollection('papers'),
    getCollection('projects'),
  ]);
  return [
    ...literary.map(e     => ({ ...e, collection: 'literary'     as const })),
    ...reflections.map(e  => ({ ...e, collection: 'reflections'  as const })),
    ...finance.map(e      => ({ ...e, collection: 'finance'      as const })),
    ...papers.map(e       => ({ ...e, collection: 'papers'       as const })),
    ...projects.map(e     => ({ ...e, collection: 'projects'     as const })),
  ].filter(note => !note.data.private);
}

export type GardenNote = Awaited<ReturnType<typeof getAllNotes>>[number];

// Scan a note's raw markdown body for internal links of the form:
//   [text](/literary/slug)  [text](/reflections/slug)  [text](/papers/slug)  [text](/projects/slug)
// Returns the slugs of all linked notes.
function extractInternalLinks(body: string): string[] {
  const pattern = /\[([^\]]+)\]\(\/(literary|reflections|finance|papers|projects)\/([^)#?\s/]+)\)/g;
  const slugs: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(body)) !== null) {
    slugs.push(m[3]);
  }
  return slugs;
}

// Build the reverse link index at build time.
// Returns Map<targetSlug, [notes that link to it]>
export async function buildBacklinkIndex(): Promise<Map<string, NoteRef[]>> {
  const notes = await getAllNotes();
  const index = new Map<string, NoteRef[]>();

  for (const note of notes) {
    for (const targetSlug of extractInternalLinks(note.body)) {
      if (!index.has(targetSlug)) index.set(targetSlug, []);
      index.get(targetSlug)!.push({
        slug: note.slug,
        collection: note.collection,
        title: note.data.title,
      });
    }
  }

  return index;
}

export function noteUrl(collection: GardenCollection, slug: string): string {
  return `/${collection}/${slug}`;
}

export const STAGE_SYMBOL: Record<string, string> = {
  seedling: '○',
  budding:  '◑',
  evergreen: '●',
};

// Plain-language labels for how finished a note is.
export const STAGE_LABEL: Record<string, string> = {
  seedling: 'Early draft',
  budding:  'In progress',
  evergreen: 'Finished',
};

export const COLLECTION_LABEL: Record<GardenCollection, string> = {
  papers: 'Paper notes',
  literary: 'Prose',
  reflections: 'Essays',
  finance: 'Finance',
  projects: 'Projects',
};

export const COLLECTION_DESC: Record<GardenCollection, string> = {
  papers: 'Notes from reading research papers: what they claim and how the math works.',
  literary: 'Short prose and fiction.',
  reflections: 'Essays and thinking out loud.',
  finance: 'Notes on money and markets.',
  projects: 'Things I have built.',
};

export const byNewest = (a: GardenNote, b: GardenNote) =>
  (b.data.date?.getTime() ?? 0) - (a.data.date?.getTime() ?? 0);

// Minutes to read a note, from its real word count (display math and HTML left out).
export function readingMinutes(body: string): number {
  const words = body.replace(/\$\$[\s\S]*?\$\$|<[^>]+>/g, ' ').match(/[\p{L}\p{N}_]+/gu) ?? [];
  return Math.max(1, Math.round(words.length / 220));
}
