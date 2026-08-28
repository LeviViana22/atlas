import type { EditionMetadata, MediaKind, WorkDetail } from "./work";

const languageNames: Record<string, string> = {
  de: "German",
  en: "English",
  es: "Spanish",
  fr: "French",
  it: "Italian",
  ja: "Japanese",
  jpn: "Japanese",
  pt: "Portuguese",
  eng: "English",
  deu: "German",
  fra: "French",
  spa: "Spanish",
  por: "Portuguese",
};

export function editionMetadataDetails(metadata?: EditionMetadata, kind?: MediaKind): WorkDetail[] {
  if (!metadata) return [];

  return [
    metadata.publishers.length
      ? {
          label: metadata.publishers.length === 1 ? "Publisher" : "Publishers",
          value: metadata.publishers.join(", "),
        }
      : undefined,
    metadata.labels.length
      ? {
          label: metadata.labels.length === 1 ? "Label" : "Labels",
          value: metadata.labels.join(", "),
        }
      : undefined,
    metadata.releaseDate
      ? { label: kind === "book" ? "Published" : "Released", value: metadata.releaseDate }
      : undefined,
    metadata.physicalFormat ? { label: "Format", value: metadata.physicalFormat } : undefined,
    metadata.pageCount ? { label: "Pages", value: String(metadata.pageCount) } : undefined,
    metadata.languages.length
      ? {
          label: metadata.languages.length === 1 ? "Language" : "Languages",
          value: metadata.languages.map(languageName).join(", "),
        }
      : undefined,
    metadata.catalogNumbers.length
      ? { label: "Catalog number", value: metadata.catalogNumbers.join(", ") }
      : undefined,
    metadata.countries.length
      ? {
          label: metadata.countries.length === 1 ? "Country" : "Countries",
          value: metadata.countries.join(", "),
        }
      : undefined,
    metadata.releaseStatus ? { label: "Release status", value: metadata.releaseStatus } : undefined,
    metadata.trackCount ? { label: "Tracks", value: String(metadata.trackCount) } : undefined,
    ...Object.entries(metadata.identifiers).map(([label, values]) => ({
      label,
      value: values.join(", "),
    })),
  ].filter((detail): detail is WorkDetail => Boolean(detail));
}

function languageName(language: string): string {
  return languageNames[language.toLocaleLowerCase()] ?? language;
}
