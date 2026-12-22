export type DrugLabel = {
  id: string;
  brandName: string;
  genericName: string;
  manufacturer: string;
  route: string;
  purpose: string;
  warnings: string;
  directions: string;
};

type OpenFdaResult = {
  id?: string;
  purpose?: string[];
  indications_and_usage?: string[];
  warnings?: string[];
  boxed_warning?: string[];
  dosage_and_administration?: string[];
  openfda?: {
    brand_name?: string[];
    generic_name?: string[];
    manufacturer_name?: string[];
    route?: string[];
  };
};

type OpenFdaResponse = {
  results?: OpenFdaResult[];
};

const labelUrl = 'https://api.fda.gov/drug/label.json';

// Label sections often start by repeating their own heading, e.g. "Purpose Pain reliever".
function clean(text: string | undefined, heading: RegExp): string {
  if (!text) return '';
  return text.replace(heading, '').replace(/\s+/g, ' ').trim();
}

function toDrugLabel(result: OpenFdaResult, index: number): DrugLabel {
  return {
    id: result.id ?? String(index),
    brandName: result.openfda?.brand_name?.[0] ?? 'Unnamed label',
    genericName: result.openfda?.generic_name?.[0] ?? '',
    manufacturer: result.openfda?.manufacturer_name?.[0] ?? '',
    route: result.openfda?.route?.[0] ?? '',
    purpose:
      clean(result.purpose?.[0], /^\s*purposes?\s*/i) ||
      clean(result.indications_and_usage?.[0], /^\s*(\d+\s*)?indications?( and usage)?\s*/i),
    warnings:
      clean(result.boxed_warning?.[0], /^\s*(boxed )?warnings?\s*/i) || clean(result.warnings?.[0], /^\s*warnings?\s*/i),
    directions: clean(result.dosage_and_administration?.[0], /^\s*(\d+\s*)?(directions|dosage and administration)\s*/i),
  };
}

/** Searches US drug labels by brand or generic name. */
export async function searchDrugLabels(name: string, signal?: AbortSignal): Promise<DrugLabel[]> {
  const term = name.replace(/["\\]/g, '').trim();
  if (!term) return [];

  const search = `openfda.brand_name:"${term}" openfda.generic_name:"${term}"`;
  const response = await fetch(`${labelUrl}?search=${encodeURIComponent(search)}&limit=12`, { signal });

  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`openFDA request failed with status ${response.status}`);

  const data = (await response.json()) as OpenFdaResponse;
  const seen = new Set<string>();
  const labels: DrugLabel[] = [];

  for (const [index, result] of (data.results ?? []).entries()) {
    const label = toDrugLabel(result, index);
    const key = `${label.brandName}|${label.genericName}|${label.manufacturer}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
  }

  return labels.slice(0, 8);
}
