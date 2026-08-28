import { Database, SlidersHorizontal } from "lucide-react";
import type { CatalogProvider, CatalogSearchFacets } from "../../application/catalog-search";
import { CheckboxField } from "../../components/ui/checkbox-field";
import { SelectField, type SelectOption } from "../../components/ui/select-field";
import type { MediaKind } from "../../domain/work";
import { mediaKindLabels } from "../../domain/work";
import { mediaOptions } from "./media-options";

export type SearchMediaFilter = "all" | MediaKind;

const languageOptions: SelectOption[] = [
  { label: "Any language", value: "any" },
  { label: "English", value: "en" },
  { label: "Japanese", value: "ja" },
  { label: "Portuguese", value: "pt" },
];

interface CatalogFilterSidebarProps {
  enabledProviderIds: string[];
  facets?: CatalogSearchFacets;
  language: string;
  mediaFilter: SearchMediaFilter;
  onLanguageChange: (language: string) => void;
  onMediaFilterChange: (filter: SearchMediaFilter) => void;
  onProviderToggle: (providerId: string) => void;
  providers: CatalogProvider[];
}

export function CatalogFilterSidebar({
  enabledProviderIds,
  facets,
  language,
  mediaFilter,
  onLanguageChange,
  onMediaFilterChange,
  onProviderToggle,
  providers,
}: CatalogFilterSidebarProps) {
  return (
    <aside className="add-entry-sidebar" aria-label="Catalog filters">
      <div className="add-entry-sidebar__heading">
        <SlidersHorizontal aria-hidden="true" size={15} />
        Filters
      </div>

      <fieldset className="catalog-filter-group">
        <legend>Media type</legend>
        <button
          aria-pressed={mediaFilter === "all"}
          className="catalog-filter-button"
          onClick={() => onMediaFilterChange("all")}
          type="button"
        >
          <Database aria-hidden="true" size={16} />
          <span>All media</span>
          <small>{facets?.total ?? 0}</small>
        </button>
        {mediaOptions.map(({ icon: Icon, label, value }) => (
          <button
            aria-pressed={mediaFilter === value}
            className="catalog-filter-button"
            key={value}
            onClick={() => onMediaFilterChange(value)}
            type="button"
          >
            <Icon aria-hidden="true" size={16} />
            <span>{label}</span>
            <small>{facets?.kindCounts[value] ?? 0}</small>
          </button>
        ))}
      </fieldset>

      <fieldset className="catalog-filter-group catalog-source-filters">
        <legend>Sources</legend>
        {providers.map((provider) => {
          const isCompatible =
            mediaFilter === "all" || provider.supportedKinds.includes(mediaFilter);
          return (
            <CheckboxField
              checked={isCompatible && enabledProviderIds.includes(provider.id)}
              className="catalog-source-filter"
              description={provider.supportedKinds.map((kind) => mediaKindLabels[kind]).join(" · ")}
              disabled={!isCompatible}
              key={provider.id}
              label={provider.label}
              onCheckedChange={() => onProviderToggle(provider.id)}
            />
          );
        })}
      </fieldset>

      <SelectField
        className="catalog-language"
        label="Language"
        onValueChange={onLanguageChange}
        options={languageOptions}
        value={language}
      />
    </aside>
  );
}
