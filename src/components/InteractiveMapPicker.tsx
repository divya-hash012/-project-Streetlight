import { Compass, ExternalLink, MapPin } from 'lucide-react';
import { useState } from 'react';

interface InteractiveMapPickerProps {
  latitude: string;
  longitude: string;
  onChangeCoordinates: (lat: string, lng: string) => void;
  readOnly?: boolean;
}

export function InteractiveMapPicker({
  latitude,
  longitude,
  onChangeCoordinates,
  readOnly = false,
}: InteractiveMapPickerProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [showEmbed, setShowEmbed] = useState(true);

  const latNum = Number.parseFloat(latitude);
  const lngNum = Number.parseFloat(longitude);
  const hasValidCoords =
    Number.isFinite(latNum) &&
    Number.isFinite(lngNum) &&
    latNum >= -90 &&
    latNum <= 90 &&
    lngNum >= -180 &&
    lngNum <= 180;

  const googleMapsUrl = hasValidCoords
    ? `https://www.google.com/maps?q=${latNum.toFixed(6)},${lngNum.toFixed(6)}`
    : null;

  const osmEmbedUrl = hasValidCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${(lngNum - 0.005).toFixed(6)},${(
        latNum - 0.004
      ).toFixed(6)},${(lngNum + 0.005).toFixed(6)},${(latNum + 0.004).toFixed(
        6
      )}&layer=mapnik&marker=${latNum.toFixed(6)},${lngNum.toFixed(6)}`
    : null;

  const handleUseGps = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is not supported on this device.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        onChangeCoordinates(
          position.coords.latitude.toFixed(6),
          position.coords.longitude.toFixed(6)
        );
      },
      (error) => {
        setLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setGeoError(
            'Location permission was denied. You can enter coordinates manually or click the map grid below.'
          );
        } else {
          setGeoError(
            'Unable to acquire GPS signal right now. You can enter coordinates manually or pick a point.'
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (readOnly) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = 0.5 - (e.clientY - rect.top) / rect.height;

    const baseLat = hasValidCoords ? latNum : 37.7749;
    const baseLng = hasValidCoords ? lngNum : -122.4194;
    const nextLat = Math.max(-85, Math.min(85, baseLat + relY * 0.02));
    const nextLng = Math.max(-180, Math.min(180, baseLng + relX * 0.02));
    onChangeCoordinates(nextLat.toFixed(6), nextLng.toFixed(6));
  };

  return (
    <div className="space-y-3">
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-600 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="h-4 w-4 text-violet-200" aria-hidden="true" />
            <span>{locating ? 'Detecting GPS Location...' : 'Use Current GPS Location'}</span>
          </button>

          {googleMapsUrl && (
            <a
              href={googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-600 underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {geoError && (
        <p className="text-xs text-violet-900 bg-violet-50 border border-violet-200 rounded-lg px-3 py-2">
          {geoError}
        </p>
      )}

      <div className="rounded-xl border border-slate-200 overflow-hidden bg-indigo-950">
        {hasValidCoords && osmEmbedUrl && showEmbed ? (
          <div className="relative h-56 w-full bg-slate-100">
            <iframe
              title="Streetlight Location Map"
              src={osmEmbedUrl}
              onError={() => setShowEmbed(false)}
              className="w-full h-full border-0"
              loading="lazy"
            />
          </div>
        ) : (
          <div
            onClick={handleGridClick}
            role={readOnly ? undefined : 'button'}
            tabIndex={readOnly ? undefined : 0}
            onKeyDown={(e) => {
              if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                if (!hasValidCoords) {
                  onChangeCoordinates('37.774900', '-122.419400');
                }
              }
            }}
            className={`relative h-48 w-full flex flex-col items-center justify-center p-4 text-center select-none ${
              readOnly ? 'cursor-default' : 'cursor-crosshair'
            }`}
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
              backgroundSize: '28px 28px',
            }}
          >
            <div className="h-10 w-10 rounded-full bg-violet-500/25 border border-violet-400 flex items-center justify-center mb-2">
              <MapPin className="h-5 w-5 text-violet-300" aria-hidden="true" />
            </div>
            <p className="text-sm font-medium text-white">
              {hasValidCoords
                ? `Pinned at ${latNum.toFixed(5)}, ${lngNum.toFixed(5)}`
                : 'Click anywhere on the grid or use GPS to pin location'}
            </p>
            {!readOnly && (
              <p className="text-xs text-blue-200/75 mt-1">
                Coordinates adjust smoothly around your selected point
              </p>
            )}
          </div>
        )}

        <div className="bg-indigo-950 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-100">
          <span className="font-mono tabular-nums">
            {hasValidCoords
              ? `LAT ${latNum.toFixed(6)} · LNG ${lngNum.toFixed(6)}`
              : 'No GPS coordinates pinned yet'}
          </span>
          <div className="flex items-center gap-3">
            {hasValidCoords && (
              <button
                type="button"
                onClick={() => setShowEmbed((prev) => !prev)}
                className="text-violet-300 hover:text-violet-200 font-medium cursor-pointer"
              >
                {showEmbed ? 'Use Coordinate Grid' : 'Show Map View'}
              </button>
            )}
            {readOnly && googleMapsUrl && (
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-violet-300 hover:text-violet-200 font-medium"
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
