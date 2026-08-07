export interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
}

// Nominatim (OpenStreetMap) free geocoding — no API key needed. Please keep
// query volume low; this is fine for demo/personal use but Nominatim's usage
// policy disallows heavy production traffic against the public instance.
export async function searchAddress(query: string): Promise<GeocodeResult[]> {
  if (query.trim().length < 3) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) return [];
  const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
  return data.map((d) => ({ displayName: d.display_name, lat: parseFloat(d.lat), lng: parseFloat(d.lon) }));
}
