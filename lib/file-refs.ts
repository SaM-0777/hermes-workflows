/**
 * Media references as the studio stores them.
 *
 * A media parameter or port holds a JSON array of absolute paths, e.g.
 * `["/Users/me/Pictures/a.png", "/Users/me/Pictures/b.png"]`. The node's Python
 * receives exactly that array and turns it into real files with the loader
 * classes `lib/python-code.ts` generates (`ImageFiles`, `VideoFiles`,
 * `AudioFiles`). Nothing is copied and nothing is uploaded: the paths are the
 * user's own files, straight from the OS.
 *
 * The renderer gets those paths from the plugin SDK's curated OS door,
 * `ctx.os.pickOpenPath()`, installed by `register()` in `desktop/plugin.ts`.
 * That route opens one file per dialog, so each pick adds one file.
 */
import { hostOs } from "@/lib/host";

const EMPTY: string[] = [];

/** Extensions the native dialog should offer for an `accept` value. */
const ACCEPT_EXTENSIONS: Record<string, string[]> = {
  "image/*": [
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    "bmp",
    "tif",
    "tiff",
    "svg",
    "avif",
  ],
  "video/*": ["mp4", "mov", "m4v", "webm", "avi", "mkv", "mpeg", "mpg"],
  "audio/*": ["mp3", "wav", "m4a", "aac", "flac", "ogg", "opus", "aiff", "aif"],
};

/** Read the stored value back as paths. Anything unparseable is one raw path. */
export function parseFileRefs(value: string | undefined | null): string[] {
  const text = (value ?? "").trim();
  if (!text) return EMPTY;

  if (text.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === "string" ? item.trim() : ""))
          .filter((item) => item.length > 0);
      }
    } catch {
      // Fall through: a hand-edited value is still one path.
    }
  }

  return [text];
}

/** The inverse: paths back to the stored string, dropping blanks and repeats. */
export function serializeFileRefs(refs: string[]): string {
  const unique = [...new Set(refs.map((ref) => ref.trim()).filter(Boolean))];
  return unique.length ? JSON.stringify(unique) : "";
}

/** Append to (or, for a single-value field, replace) what is already stored. */
export function mergeFileRefs(
  current: string[],
  added: string[],
  multiple: boolean,
): string {
  return serializeFileRefs(multiple ? [...current, ...added] : added.slice(-1));
}

/** Last segment of a path, for display. */
export function fileNameOf(ref: string): string {
  const normalized = ref.replace(/\\/g, "/").replace(/\/+$/, "");
  return normalized.slice(normalized.lastIndexOf("/") + 1) || ref;
}

/** Native-dialog filters for an `accept` value, or undefined for any file. */
export function filtersForAccept(
  accept?: string,
  noun = "file",
): { name: string; extensions: string[] }[] | undefined {
  const rules = (accept ?? "")
    .split(",")
    .map((rule) => rule.trim().toLowerCase())
    .filter(Boolean);
  if (!rules.length) return undefined;

  const extensions = rules.flatMap((rule) => {
    if (ACCEPT_EXTENSIONS[rule]) return ACCEPT_EXTENSIONS[rule];
    if (rule.startsWith(".")) return [rule.slice(1)];
    return [];
  });

  const unique = [...new Set(extensions)].filter(Boolean);
  if (!unique.length) return undefined;

  return [
    { name: noun.charAt(0).toUpperCase() + noun.slice(1), extensions: unique },
  ];
}

export function withArticle(noun: string): string {
  return `${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`;
}

/**
 * Open the OS file picker once and return the path the user chose.
 *
 * The SDK's `ctx.os.pickOpenPath()` returns one path per dialog
 */
export async function pickMediaPaths({
  accept,
  noun,
}: {
  accept?: string;
  noun: string;
}): Promise<string[]> {
  const pickOpenPath = hostOs()?.pickOpenPath;
  if (!pickOpenPath) {
    throw new Error(
      "Choosing files needs Hermes Desktop — open the studio in the app to attach media.",
    );
  }

  const path = await pickOpenPath({
    title: `Choose ${withArticle(noun)}`,
    filters: filtersForAccept(accept, noun),
  });

  return path ? [path] : [];
}
