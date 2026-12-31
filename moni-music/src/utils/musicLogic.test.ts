import test from 'node:test';
import assert from 'node:assert/strict';
import { ARTISTS, ALBUMS, TRACKS, RADIO_STATIONS } from '../data/catalog';
import {
  filterArtistsByLanguages,
  filterAlbumsByLanguages,
  filterTracksByLanguages,
  filterRadioByLanguages,
  searchCatalog,
  computeNextTrackIndex,
  computePrevTrackIndex,
  moveQueueItem,
  insertPlayNext,
  buildSmartShuffleQueue,
  findActiveLyricIndex,
  formatTime,
  formatTotalDuration,
  computeSleepFadeMultiplier,
  formatSleepCountdown,
  estimateDataUsageMbPerHour,
  clampEqGain,
  computeEqResponseDb,
  isJukeboxTitle,
  detectTrackMood,
  getVibeMoodLabel,
  pickSimilarMoodNextTrack,
  PLAYER_UI_STYLES,
  AUDIO_QUALITIES,
} from './musicLogic';

test('strict language filter isolates tamil, telugu, hindi and leaks zero other languages', () => {
  const chosen = ['tamil', 'telugu', 'hindi'] as const;
  const artists = filterArtistsByLanguages(ARTISTS, [...chosen]);
  const albums = filterAlbumsByLanguages(ALBUMS, [...chosen]);
  const tracks = filterTracksByLanguages(TRACKS, [...chosen]);
  const radio = filterRadioByLanguages(RADIO_STATIONS, [...chosen]);

  assert.ok(artists.length > 0);
  assert.ok(albums.length > 0);
  assert.ok(tracks.length > 0);
  assert.ok(radio.length > 0);

  for (const a of artists) assert.ok(chosen.includes(a.language as 'tamil' | 'telugu' | 'hindi'), `Leaked artist: ${a.name} (${a.language})`);
  for (const al of albums) assert.ok(chosen.includes(al.language as 'tamil' | 'telugu' | 'hindi'), `Leaked album: ${al.title} (${al.language})`);
  for (const t of tracks) assert.ok(chosen.includes(t.language as 'tamil' | 'telugu' | 'hindi'), `Leaked track: ${t.title} (${t.language})`);
  for (const r of radio) assert.ok(chosen.includes(r.language as 'tamil' | 'telugu' | 'hindi'), `Leaked radio: ${r.title} (${r.language})`);
});

test('expanded industry artist rosters and authentic cinema/album track categories', () => {
  const tamilArtists = filterArtistsByLanguages(ARTISTS, ['tamil']);
  const teluguArtists = filterArtistsByLanguages(ARTISTS, ['telugu']);
  const hindiArtists = filterArtistsByLanguages(ARTISTS, ['hindi']);

  assert.ok(tamilArtists.length >= 25, `Expected >= 25 Tamil artists, got ${tamilArtists.length}`);
  assert.ok(teluguArtists.length >= 20, `Expected >= 20 Telugu artists, got ${teluguArtists.length}`);
  assert.ok(hindiArtists.length >= 20, `Expected >= 20 Hindi artists, got ${hindiArtists.length}`);

  for (const t of TRACKS) {
    assert.ok(t.songCategory === 'cinema' || t.songCategory === 'album', `Invalid songCategory on ${t.title}`);
  }
});

test('search matches lyric lines and respects selected language boundary', () => {
  const res = searchCatalog(
    'munbe vaa',
    { tracks: TRACKS, artists: ARTISTS, albums: ALBUMS, playlists: [] },
    ['tamil']
  );
  assert.ok(res.lyricMatches.length >= 1);
  assert.ok(res.lyricMatches.every((m) => m.track.language === 'tamil'));

  // Searching English lyrics while only Tamil is selected must yield zero matches
  const leaked = searchCatalog(
    'blinded by the lights',
    { tracks: TRACKS, artists: ARTISTS, albums: ALBUMS, playlists: [] },
    ['tamil']
  );
  assert.equal(leaked.tracks.length, 0);
  assert.equal(leaked.lyricMatches.length, 0);
});

test('playback repeat & shuffle navigation behaves correctly', () => {
  assert.equal(computeNextTrackIndex(0, 4, 'off', false), 1);
  assert.equal(computeNextTrackIndex(3, 4, 'off', false), -1);
  assert.equal(computeNextTrackIndex(3, 4, 'all', false), 0);
  assert.equal(computeNextTrackIndex(2, 4, 'one', false), 2);
  assert.equal(computeNextTrackIndex(1, 4, 'off', true, () => 0.25), 2);

  assert.deepEqual(computePrevTrackIndex(2, 4, 8), { index: 2, restartCurrent: true });
  assert.deepEqual(computePrevTrackIndex(2, 4, 1), { index: 1, restartCurrent: false });
  assert.deepEqual(computePrevTrackIndex(0, 4, 0), { index: 3, restartCurrent: false });
});

test('queue reorder and play next work immutably', () => {
  assert.deepEqual(moveQueueItem(['a', 'b', 'c', 'd'], 3, 1), ['a', 'd', 'b', 'c']);
  assert.deepEqual(insertPlayNext(['a', 'b', 'c', 'd'], 0, 'd'), ['a', 'd', 'b', 'c']);
});

test('smart shuffle never inserts tracks outside selected languages', () => {
  const base = ['tm-c1', 'tm-c2'];
  const queue = buildSmartShuffleQueue(base, TRACKS, ['tamil', 'telugu'], ['ar-rahman'], () => 0.3);
  const trackMap = new Map(TRACKS.map((t) => [t.id, t]));
  assert.ok(queue.length >= base.length);
  for (const id of queue) {
    const t = trackMap.get(id);
    assert.ok(t && (t.language === 'tamil' || t.language === 'telugu'));
  }
});

test('sleep timer fade-out multiplier and countdown formatting', () => {
  assert.equal(computeSleepFadeMultiplier(20, 8), 1);
  assert.equal(computeSleepFadeMultiplier(8, 8), 1);
  const mid = computeSleepFadeMultiplier(4, 8);
  assert.ok(mid > 0.6 && mid < 0.85, `Expected equal-power midpoint ~0.707, got ${mid}`);
  assert.equal(computeSleepFadeMultiplier(0, 8), 0);
  assert.equal(computeSleepFadeMultiplier(-2, 8), 0);
  assert.equal(computeSleepFadeMultiplier(3, 0), 1);

  assert.equal(formatSleepCountdown(65), '1:05');
  assert.equal(formatSleepCountdown(7.2), '0:08');
  assert.equal(formatSleepCountdown(0), '0:00');
});

test('lyric sync index, time formatting, EQ clamp, and quality tiers', () => {
  const lyrics = [{ time: 0 }, { time: 15 }, { time: 30 }];
  assert.equal(findActiveLyricIndex(lyrics, 0), 0);
  assert.equal(findActiveLyricIndex(lyrics, 16), 1);
  assert.equal(findActiveLyricIndex(lyrics, 42), 2);
  assert.equal(formatTime(125), '2:05');
  assert.equal(formatTotalDuration(3720), '1 hr 2 min');
  assert.equal(AUDIO_QUALITIES.length, 5);
  assert.equal(estimateDataUsageMbPerHour('lossless', true), 11);
  assert.equal(estimateDataUsageMbPerHour('lossless', false), 630);
  assert.equal(clampEqGain(19), 12);
  assert.equal(clampEqGain(-20), -12);
});

test('EQ frequency response curve, jukebox filter, and 10+ selectable player UI styles', () => {
  // Flat returns 0 across spectrum
  assert.equal(computeEqResponseDb([0, 0, 0, 0, 0], 60), 0);
  assert.equal(computeEqResponseDb([0, 0, 0, 0, 0], 1000), 0);
  assert.equal(computeEqResponseDb([0, 0, 0, 0, 0], 14000), 0);

  // Bass boost lifts 60 Hz substantially
  assert.ok(computeEqResponseDb([8, 4, 0, 0, 0], 60) > 6);
  // Treble boost lifts 14 kHz substantially
  assert.ok(computeEqResponseDb([0, 0, 0, 4, 9], 14000) > 6);

  // Compilation/jukebox rejection
  assert.equal(isJukeboxTitle('Ilaiyaraaja Evergreen Hits Jukebox Vol 1', 220), true);
  assert.equal(isJukeboxTitle('Love Today Full Album Non-Stop', 190), true);
  assert.equal(isJukeboxTitle('All Songs Compilation', 180), true);
  assert.equal(isJukeboxTitle('Normal Song Title', 1800), true);
  assert.equal(isJukeboxTitle('Short Teaser', 20), true);

  // Individual cinema songs pass
  assert.equal(isJukeboxTitle('Munbe Vaa - Official Video', 320), false);
  assert.equal(isJukeboxTitle('Ennai Vittu (From "Love Today")', 245), false);

  // Studio Classic + 10 concepts = 11 total selectable Now Playing UIs
  assert.equal(PLAYER_UI_STYLES.length, 11);
});

test('Spotify-style mood detection and smart mood autoplay selection', () => {
  assert.equal(detectTrackMood('Ennai Vittu - Official Sad Song', 'Love Today'), 'sad');
  assert.equal(detectTrackMood('Badass Leo Anthem', 'KGF Mass BGM'), 'mass');
  assert.equal(detectTrackMood('Midnight Rain Lo-Fi Chill', 'Slowed Reverb'), 'lofi');
  assert.equal(detectTrackMood('Kesariya Love Song', 'Romantic Melody'), 'romantic');
  assert.equal(getVibeMoodLabel('sad'), 'Sad & Soulful');
  assert.equal(getVibeMoodLabel('mass'), 'Mass Beats');

  const base = TRACKS[0];
  const sadCurrent = {
    ...base,
    id: 'cur-sad',
    title: 'Heartbreak Tears Sad Song',
    language: 'tamil' as const,
    genre: 'Sad Melody',
    youtubeVideoId: 'vid-cur',
  };
  const sadMatchSameLang = {
    ...base,
    id: 'next-sad-tm',
    title: 'Alone Emotional Unplugged',
    language: 'tamil' as const,
    genre: 'Sad',
    youtubeVideoId: 'vid-sad-tm',
  };
  const sadOtherLang = {
    ...base,
    id: 'next-sad-hi',
    title: 'Dard Tanha Sad Song',
    language: 'hindi' as const,
    genre: 'Sad',
    youtubeVideoId: 'vid-sad-hi',
  };
  const massSameLang = {
    ...base,
    id: 'next-mass-tm',
    title: 'Hukum Mass Anthem',
    language: 'tamil' as const,
    genre: 'Mass',
    youtubeVideoId: 'vid-mass-tm',
  };
  const noVideoTrack = {
    ...base,
    id: 'no-video-sad',
    title: 'Broken Sad Song',
    language: 'tamil' as const,
    youtubeVideoId: undefined,
    isLocal: false,
  };

  const picked = pickSimilarMoodNextTrack(
    sadCurrent,
    [sadCurrent, sadOtherLang, massSameLang, noVideoTrack, sadMatchSameLang],
    []
  );
  assert.ok(picked);
  assert.equal(picked.mood, 'sad');
  assert.equal(picked.track.id, 'next-sad-tm');
});
