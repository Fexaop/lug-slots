import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import type { Json } from "@/lib/types/database";

/** Try to parse a JSON string; return original value on failure. */
export function tryParseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (
    !(
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    )
  ) {
    return value;
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return value;
  }
}

/** Normalize formdata: parse double-encoded JSON strings recursively (one level deep for keys). */
export function normalizeFormdata(
  formdata: Json | null | undefined,
): Record<string, unknown> | null {
  if (!formdata || typeof formdata !== "object" || Array.isArray(formdata)) {
    return null;
  }
  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(formdata as Record<string, unknown>)) {
    out[key] = tryParseJson(raw);
  }
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

/** Q&A maps: every value is a scalar (string/number/boolean/null). */
function isQaMap(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false;
  const entries = Object.entries(value);
  if (entries.length === 0) return false;
  return entries.every(
    ([, v]) =>
      v === null ||
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean",
  );
}

const markdownComponents = {
  a: ({
    href,
    children,
  }: {
    href?: string;
    children?: ReactNode;
  }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all text-sky-400 underline decoration-sky-400/40 underline-offset-2 hover:text-sky-300"
    >
      {children}
    </a>
  ),
  p: ({ children }: { children?: ReactNode }) => (
    <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
  ),
  ul: ({ children }: { children?: ReactNode }) => (
    <ul className="mb-2 list-disc space-y-1 pl-4 last:mb-0">{children}</ul>
  ),
  ol: ({ children }: { children?: ReactNode }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-4 last:mb-0">{children}</ol>
  ),
  li: ({ children }: { children?: ReactNode }) => (
    <li className="leading-relaxed">{children}</li>
  ),
  strong: ({ children }: { children?: ReactNode }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  em: ({ children }: { children?: ReactNode }) => (
    <em className="italic">{children}</em>
  ),
  code: ({ children }: { children?: ReactNode }) => (
    <code className="rounded bg-zinc-800 px-1 py-0.5 font-mono text-[0.85em] text-zinc-100">
      {children}
    </code>
  ),
  pre: ({ children }: { children?: ReactNode }) => (
    <pre className="mb-2 overflow-x-auto rounded-md bg-zinc-900 p-2 font-mono text-[0.85em] last:mb-0">
      {children}
    </pre>
  ),
  h1: ({ children }: { children?: ReactNode }) => (
    <h4 className="mb-1 text-sm font-semibold text-foreground">{children}</h4>
  ),
  h2: ({ children }: { children?: ReactNode }) => (
    <h4 className="mb-1 text-sm font-semibold text-foreground">{children}</h4>
  ),
  h3: ({ children }: { children?: ReactNode }) => (
    <h4 className="mb-1 text-sm font-semibold text-foreground">{children}</h4>
  ),
};

export function MarkdownText({ text }: { text: string }) {
  return (
    <div className="text-sm text-foreground/90">
      <ReactMarkdown components={markdownComponents}>{text}</ReactMarkdown>
    </div>
  );
}

function formatLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function ScalarValue({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }
  if (typeof value === "boolean") {
    return <span>{value ? "Yes" : "No"}</span>;
  }
  if (typeof value === "number") {
    return <span>{value}</span>;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return <span className="text-muted-foreground">—</span>;
    // Plain URLs look better as markdown links
    const asMd =
      /^https?:\/\/\S+$/i.test(trimmed) && !trimmed.includes("\n")
        ? `[${trimmed}](${trimmed})`
        : value;
    return <MarkdownText text={asMd} />;
  }
  return (
    <pre className="overflow-x-auto whitespace-pre-wrap break-words font-mono text-[0.8rem] text-foreground/90">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function QaBlock({ data }: { data: Record<string, unknown> }) {
  return (
    <div className="space-y-3">
      {Object.entries(data).map(([question, answer]) => (
        <div
          key={question}
          className="rounded-md border border-border/80 bg-black/40 p-3"
        >
          <p className="mb-1.5 text-xs font-medium leading-snug text-muted-foreground">
            {question}
          </p>
          <ScalarValue value={answer} />
        </div>
      ))}
    </div>
  );
}

function JsonBlock({ value }: { value: unknown }) {
  return (
    <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-border/80 bg-black/40 p-3 font-mono text-[0.75rem] leading-relaxed text-foreground/90">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function FormFieldValue({ value }: { value: unknown }) {
  if (isQaMap(value)) {
    return <QaBlock data={value} />;
  }
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object" || item === null)) {
      return (
        <ul className="list-disc space-y-1 pl-4 text-sm text-foreground/90">
          {value.map((item, i) => (
            <li key={i}>
              <ScalarValue value={item} />
            </li>
          ))}
        </ul>
      );
    }
    return <JsonBlock value={value} />;
  }
  if (isPlainObject(value)) {
    return <JsonBlock value={value} />;
  }
  return <ScalarValue value={value} />;
}

export function FormDataPanel({
  formdata,
}: {
  formdata: Json | null | undefined;
}) {
  const fields = normalizeFormdata(formdata);
  if (!fields || Object.keys(fields).length === 0) return null;

  return (
    <div className="mt-2 space-y-4 rounded-lg border border-border bg-black/50 p-3">
      {Object.entries(fields).map(([key, value]) => (
        <section key={key} className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {formatLabel(key)}
          </h4>
          <FormFieldValue value={value} />
        </section>
      ))}
    </div>
  );
}
