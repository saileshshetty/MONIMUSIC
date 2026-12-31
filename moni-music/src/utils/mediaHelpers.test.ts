import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanSongTitle,
  detectSongLanguage,
  extractYouTubeVideoId,
  getYouTubeCoverCandidates,
  hasWrongScriptForLanguage,
  titleTokenOverlap,
} from './mediaHelpers';
import { findActiveLyricIndex } from './musicLogic';

test('extractYouTubeVideoId handles raw IDs, yt- prefixes, and YouTube URLs', () => {
  assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('yt-dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(
    extractYouTubeVideoId('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'),
    'dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s'),
    'dQw4w9WgXcQ'
  );
  assert.equal(extractYouTubeVideoId('not-a-valid-id'), null);
});

test('getYouTubeCoverCandidates prioritizes maxresdefault and never returns mqdefault/default', () => {
  const candidates = getYouTubeCoverCandidates('abc123DEF45', 'https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg');
  assert.deepEqual(candidates, [
    'https://i.ytimg.com/vi/abc123DEF45/maxresdefault.jpg',
    'https://i.ytimg.com/vi/abc123DEF45/sddefault.jpg',
    'https://i.ytimg.com/vi/abc123DEF45/hqdefault.jpg',
  ]);
  for (const url of candidates) {
    assert.ok(!url.includes('mqdefault'));
    assert.ok(!url.includes('/default.jpg'));
  }
});

test('cleanSongTitle strips YouTube clutter while preserving core song title', () => {
  assert.equal(
    cleanSongTitle('Na Roja Nuvve (From "Kushi") | Full Video Song 4K | Vijay Deverakonda'),
    'Na Roja Nuvve'
  );
  assert.equal(
    cleanSongTitle('Arabic Kuthu - Official Lyrical Video | Beast | Thalapathy Vijay'),
    'Arabic Kuthu'
  );
  assert.equal(
    cleanSongTitle('Kesariya [Official Music Video] - 4K UHD'),
    'Kesariya'
  );
  assert.equal(cleanSongTitle('Gali Gali Full Song (Telugu)'), 'Gali Gali Full Song');
});

test('detectSongLanguage accurately locks pan-Indian songs by script, title, and label', () => {
  assert.equal(
    detectSongLanguage({ title: 'Na Roja Nuvve', artist: 'Saregama Telugu', album: 'Kushi' }, 'hindi'),
    'telugu'
  );
  assert.equal(
    detectSongLanguage({ title: 'Arabic Kuthu', artist: 'Sun TV', album: 'Beast (Tamil)' }, 'hindi'),
    'tamil'
  );
  assert.equal(
    detectSongLanguage({ title: 'Gali Gali (Telugu)', artist: 'T-Series', album: 'KGF' }, 'hindi'),
    'telugu'
  );
  assert.equal(
    detectSongLanguage({ title: 'కేసరియా', artist: 'Sony Music' }, 'hindi'),
    'telugu'
  );
  assert.equal(
    detectSongLanguage({ title: 'Kesariya', artist: 'Sony Music India', album: 'Brahmastra' }, 'tamil'),
    'hindi'
  );
});

test('hasWrongScriptForLanguage hard-rejects wrong script lyrics', () => {
  const tamilSample = 'அரபிக் குத்து ஹலமித்தி ஹபிபோ பாடல் வரிகள்';
  const teluguSample = 'నా రోజా నువ్వే నా హృదయం నువ్వే ప్రేమ గీతం';
  assert.equal(hasWrongScriptForLanguage(tamilSample, 'telugu'), true);
  assert.equal(hasWrongScriptForLanguage(teluguSample, 'telugu'), false);
  assert.equal(hasWrongScriptForLanguage(teluguSample, 'tamil'), true);
  assert.equal(hasWrongScriptForLanguage(tamilSample, 'tamil'), false);
});

test('titleTokenOverlap rejects unrelated song matches', () => {
  assert.equal(titleTokenOverlap('Gali Gali', 'Neeli Meghamulalo (From "35 Chinna Katha Kaadu")(Telugu)'), 0);
  assert.equal(titleTokenOverlap('Gali Gali', 'Star Crossing Night (feat. GALI)'), 0);
  assert.ok(titleTokenOverlap('Na Roja Nuvve', 'Na Roja Nuvve (From "Kushi")') >= 0.9);
});

test('findActiveLyricIndex handles unsorted, duplicate, and NaN timestamps cleanly', () => {
  const lines = [
    { time: 0, text: 'Line 0' },
    { time: Number.NaN, text: 'Broken line' },
    { time: 12.5, text: 'Line 12.5' },
    { time: 8.0, text: 'Line 8.0' },
    { time: 20.0, text: 'Line 20.0' },
  ];
  assert.equal(findActiveLyricIndex(lines, 9.0), 3);
  assert.equal(findActiveLyricIndex(lines, 13.0), 2);
  assert.equal(findActiveLyricIndex(lines, 21.0), 4);
});
