import { Play, Radio } from 'lucide-react';
import { getLanguageMeta } from '../data/catalog';
import type { Artist, LanguageId, RadioStation, Track } from '../types/music';
import { AlbumCover, ArtistAvatar } from './Artwork';

interface RadioViewProps {
  stations: RadioStation[];
  artists: Artist[];
  tracks: Track[];
  selectedLanguages: LanguageId[];
  onPlayStation: (station: RadioStation) => void;
  onPlayArtistRadio: (artistId: string) => void;
}

export function RadioView({
  stations,
  artists,
  tracks,
  selectedLanguages,
  onPlayStation,
  onPlayArtistRadio,
}: RadioViewProps) {
  const langLabel = selectedLanguages.map((id) => getLanguageMeta(id).name).join(', ');

  return (
    <div className="space-y-8 pb-8">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          Live Radio & Endless Mixes
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Curated 24/7 radio stations strictly broadcasting in {langLabel} · {tracks.length} tracks ready.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {stations.map((station) => (
          <div
            key={station.id}
            className="rounded-2xl overflow-hidden bg-white dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] flex flex-col"
          >
            <div className="relative h-40">
              <AlbumCover
                src={station.coverImage}
                alt={station.title}
                palette={station.palette}
                sizeClass="w-full h-full"
                roundedClass="rounded-none"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium text-emerald-300">
                    Live · {getLanguageMeta(station.language).name}
                  </div>
                  <h2 className="font-display text-lg font-bold text-white leading-tight">
                    {station.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onPlayStation(station)}
                  aria-label={`Play ${station.title}`}
                  className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#090B10] flex items-center justify-center shrink-0 shadow-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {station.subtitle}
              </p>
              <span className="text-[11px] text-slate-500 shrink-0">{station.listeners}</span>
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-violet-500" />
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Artist Radio
          </h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onPlayArtistRadio(artist.id)}
              className="flex flex-col items-center gap-2.5 p-3 rounded-2xl bg-white dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.08] border border-slate-200/70 dark:border-white/[0.07] cursor-pointer"
            >
              <ArtistAvatar artist={artist} size="md" />
              <div className="text-center w-full min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {artist.name} Radio
                </div>
                <div className="text-[11px] text-slate-500">
                  {getLanguageMeta(artist.language).name}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
