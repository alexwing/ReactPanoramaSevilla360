export interface WikiSummary {
  paragraphs: string[];
  image?: string;
  url: string;
}

interface WikiPage {
  missing?: string;
  extract?: string;
  thumbnail?: { source: string };
  langlinks?: { "*": string }[];
}

const titleOf = (url: string): string | null => {
  const match = url.match(/wikipedia\.org\/wiki\/([^#?]+)/);
  return match ? decodeURIComponent(match[1]) : null;
};

export const isWikipedia = (url: string): boolean => titleOf(url) !== null;

const readPage = async (lang: string, title: string, signal: AbortSignal): Promise<WikiPage | null> => {
  const query = new URLSearchParams({
    action: "query",
    origin: "*",
    format: "json",
    redirects: "1",
    prop: "extracts|pageimages|langlinks",
    exintro: "1",
    explaintext: "1",
    piprop: "thumbnail",
    pithumbsize: "800",
    lllang: "en",
    titles: title.replace(/_/g, " "),
  });
  const response = await fetch(`https://${lang}.wikipedia.org/w/api.php?${query}`, { signal });
  if (!response.ok) throw new Error(`Wikipedia: ${response.status}`);
  const page = Object.values((await response.json()).query.pages as Record<string, WikiPage>)[0];
  return page?.extract ? page : null;
};

/** Entradilla del artículo (los enlaces son a la Wikipedia en español), en inglés si se pide y existe. */
export const readWikipedia = async (url: string, lang: string, signal: AbortSignal): Promise<WikiSummary | null> => {
  const title = titleOf(url);
  if (!title) return null;
  let page = await readPage("es", title, signal);
  let source = url;
  const english = page?.langlinks?.[0]?.["*"];
  if (lang === "en" && english) {
    const translated = await readPage("en", english, signal);
    if (translated) {
      page = { ...translated, thumbnail: translated.thumbnail ?? page?.thumbnail };
      source = `https://en.wikipedia.org/wiki/${encodeURIComponent(english.replace(/ /g, "_"))}`;
    }
  }
  if (!page?.extract) return null;
  return { paragraphs: page.extract.split("\n").filter((line) => line.trim()), image: page.thumbnail?.source, url: source };
};
