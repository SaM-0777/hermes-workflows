/**
 * The studio's link to the Hermes host.
 *
 * The studio renders natively inside the app now, so it talks to its own backend
 * through `ctx.rest` (the plugin's `/api/plugins/hermes-workflow` namespace)
 * directly — no frame, no postMessage, no handshake. `register()` installs these
 * once per plugin load; the pages and the studio components read them from here.
 */

export type HostRestOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: Record<string, unknown>;
  /** Per-request deadline in ms; forwarded to pluginRest and overrides the app's 30s default. */
  timeoutMs?: number;
};

export type HostRest = <T = unknown>(
  path: string,
  options?: HostRestOptions,
) => Promise<T>;

export type HostPickOpenPathOptions = {
  defaultPath?: string;
  filters?: { extensions: string[]; name: string }[];
  title?: string;
};

export type HostOs = {
  pickOpenPath?: (options?: HostPickOpenPathOptions) => Promise<null | string>;
};

let rest: HostRest | null = null;
let os: HostOs | null = null;
let activeWorkflowId: string | null = null;

export function setHostRest(next: HostRest | null): void {
  rest = next;
}

/** Install the OS door handed to `register()`; `null` clears it on unload. */
export function setHostOs(next: HostOs | null): void {
  os = next;
}

/** The OS door, or `null` outside Hermes Desktop. Read at call time. */
export function hostOs(): HostOs | null {
  return os;
}

/** Call the plugin's own backend through the ctx.rest installed at register(). */
export function hostRest<T = unknown>(
  path: string,
  options?: HostRestOptions,
): Promise<T> {
  if (!rest) {
    throw new Error("The Workflow Studio is not mounted in Hermes Desktop.");
  }
  return rest<T>(path, options);
}

/** Workflow the studio page is editing; set by the page before it renders. */
export function setActiveWorkflowId(id: string | null): void {
  activeWorkflowId = id;
}

export function getWorkflowId(): string | null {
  return activeWorkflowId;
}
