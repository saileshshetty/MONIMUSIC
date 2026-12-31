import type {
  Album,
  Artist,
  ConnectDevice,
  JamParticipant,
  LanguageId,
  LanguageOption,
  MoodId,
  RadioStation,
  SynthSpec,
  Track,
} from '../types/music';

// Generated studio-quality editorial artworks saved inside src/assets/images/
export const ART = {
  heroStage: '/src/assets/images/hero_concert_stage_1798603910694.jpg',
  midnightWaves: '/src/assets/images/mix_midnight_waves_1798603910198.jpg',
  cinemaTwilight: '/src/assets/images/mix_cinema_twilight_1798603911313.jpg',
  monsoonNights: '/src/assets/images/mix_monsoon_nights_1798603910822.jpg',
  studioPulse: '/src/assets/images/mix_studio_pulse_1798603911408.jpg',
  goldenHorizon: '/src/assets/images/mix_golden_horizon_1798603911162.jpg',
} as const;

export const MONI_LOGO_PATH = '/assets/moni-logo-mark.png';
export const MONI_LOGO_FULL_PATH = '/assets/moni-logo-full.png';
export const MONI_LOGO_WORDMARK_PATH = '/assets/moni-logo-wordmark.png';

export const LANGUAGES: LanguageOption[] = [
  { id: 'tamil', name: 'Tamil', nativeName: 'தமிழ்', region: 'Kollywood · Chennai', accent: '#10b981' },
  { id: 'telugu', name: 'Telugu', nativeName: 'తెలుగు', region: 'Tollywood · Hyderabad', accent: '#8b5cf6' },
  { id: 'hindi', name: 'Hindi', nativeName: 'हिन्दी', region: 'Bollywood · Mumbai', accent: '#f59e0b' },
  { id: 'malayalam', name: 'Malayalam', nativeName: 'മലയാളം', region: 'Mollywood · Kochi', accent: '#14b8a6' },
  { id: 'kannada', name: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'Sandalwood · Bengaluru', accent: '#f43f5e' },
  { id: 'punjabi', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', region: 'Pollywood · Chandigarh', accent: '#eab308' },
  { id: 'english', name: 'English', nativeName: 'Global Hits', region: 'International', accent: '#3b82f6' },
  { id: 'korean', name: 'Korean', nativeName: '한국어', region: 'K-Pop · Seoul', accent: '#ec4899' },
];

export const MOODS: {
  id: MoodId;
  label: string;
  tagline: string;
  palette: [string, string];
  coverImage: string;
}[] = [
  { id: 'chill', label: 'Chill', tagline: 'Unwind and slow down', palette: ['#0f766e', '#1e1b4b'], coverImage: ART.goldenHorizon },
  { id: 'workout', label: 'Workout', tagline: 'High-energy anthems', palette: ['#059669', '#312e81'], coverImage: ART.heroStage },
  { id: 'focus', label: 'Focus', tagline: 'Deep studio instrumentals', palette: ['#4c1d95', '#0f172a'], coverImage: ART.studioPulse },
  { id: 'party', label: 'Party', tagline: 'Bass drops & dance floors', palette: ['#7c3aed', '#0d9488'], coverImage: ART.midnightWaves },
  { id: 'romance', label: 'Romance', tagline: 'Late-night melodies', palette: ['#9d174d', '#312e81'], coverImage: ART.monsoonNights },
  { id: 'roadtrip', label: 'Road Trip', tagline: 'Open highway soundtracks', palette: ['#b45309', '#1e293b'], coverImage: ART.cinemaTwilight },
];

const PALETTE_POOL: [string, string, string][] = [
  ['#065f46', '#10b981', '#1e1b4b'],
  ['#4c1d95', '#7c3aed', '#064e3b'],
  ['#78350f', '#f59e0b', '#1c1917'],
  ['#1e3a8a', '#6366f1', '#0f172a'],
  ['#0f766e', '#2dd4bf', '#1e293b'],
  ['#831843', '#f472b6', '#0f172a'],
  ['#5b21b6', '#a78bfa', '#0f172a'],
  ['#7c2d12', '#f97316', '#1e1b4b'],
  ['#14532d', '#34d399', '#1e1b4b'],
  ['#0e7490', '#22d3ee', '#1e1b4b'],
];

const COVER_POOL = [
  ART.cinemaTwilight,
  ART.heroStage,
  ART.goldenHorizon,
  ART.monsoonNights,
  ART.midnightWaves,
  ART.studioPulse,
];

function makeInitials(name: string): string {
  const parts = name.replace(/\./g, '').split(/\s+|-/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function makeArtist(
  idx: number,
  id: string,
  name: string,
  language: LanguageId,
  industry: string,
  role: string,
  followers: string,
  monthlyListeners: string,
  bio: string
): Artist {
  return {
    id,
    name,
    language,
    industry,
    role,
    followers,
    monthlyListeners,
    verified: true,
    initials: makeInitials(name),
    bio,
    palette: PALETTE_POOL[idx % PALETTE_POOL.length],
    coverImage: COVER_POOL[idx % COVER_POOL.length],
  };
}

// ---------- FULL INDUSTRY ARTIST ROSTERS (160 ARTISTS ACROSS 8 LANGUAGES) ----------
const TAMIL_ROSTER: Artist[] = [
  ['ar-rahman', 'A. R. Rahman', 'Composer · Producer', '38.4M', '42.1M', 'Oscar-winning composer whose orchestral fusion transformed Tamil and world cinema.'],
  ['anirudh', 'Anirudh Ravichander', 'Composer · Vocalist', '24.6M', '31.8M', 'Chart-topping Tamil hitmaker behind modern youth anthems and stadium scores.'],
  ['ilaiyaraaja', 'Ilaiyaraaja', 'Maestro · Composer', '18.2M', '20.5M', 'Legendary symphony composer bridging Carnatic ragas and Western classical harmony.'],
  ['yuvan', 'Yuvan Shankar Raja', 'Composer · Singer', '15.9M', '19.4M', 'Beloved Kollywood icon known for soulful melodies and atmospheric late-night scores.'],
  ['harris', 'Harris Jayaraj', 'Composer · Arranger', '11.4M', '14.2M', 'Master of shimmering acoustic guitars and unforgettable Tamil romantic soundtracks.'],
  ['gv-prakash', 'G. V. Prakash Kumar', 'Composer · Actor', '9.8M', '12.6M', 'Versatile Tamil composer blending folk rhythms with contemporary cinema production.'],
  ['santhosh-narayanan', 'Santhosh Narayanan', 'Composer · Producer', '8.7M', '11.4M', 'Genre-defying Kollywood composer celebrating raw brass, gaana, and indie textures.'],
  ['deva', 'Deva', 'Composer · Vocalist', '6.4M', '8.9M', 'Iconic gaana and mass cinema hitmaker defining 90s Tamil pop culture.'],
  ['vidyasagar-tm', 'Vidyasagar', 'Composer · Maestro', '7.2M', '9.5M', 'Timeless Tamil melody maker celebrated for lush strings and classic film albums.'],
  ['d-imman', 'D. Imman', 'Composer · Director', '7.5M', '10.1M', 'National Award winning Tamil composer behind rural folk and family drama hits.'],
  ['hip-hop-tamizha', 'Hiphop Tamizha', 'Duo · Rapper', '6.9M', '9.2M', 'Pioneering Tamil hip-hop duo known for viral youth anthems and independent albums.'],
  ['spb-tm', 'S. P. Balasubrahmanyam', 'Legendary Vocalist', '14.3M', '16.8M', 'Timeless voice behind thousands of classic Tamil cinema songs across five decades.'],
  ['ks-chithra-tm', 'K. S. Chithra', 'Playback Vocalist', '11.1M', '13.6M', 'Six-time National Award winning nightingale of South Indian film music.'],
  ['s-janaki', 'S. Janaki', 'Playback Vocalist', '7.8M', '9.1M', 'Expressive golden-era legend adored for unmatched range in Tamil cinema.'],
  ['shankar-mahadevan-tm', 'Shankar Mahadevan', 'Vocalist · Composer', '10.4M', '12.9M', 'Classical virtuoso powering iconic high-energy Tamil soundtracks.'],
  ['hariharan-tm', 'Hariharan', 'Vocalist · Ghazal', '8.9M', '10.8M', 'Silky baritone voice behind evergreen Tamil romantic cinema hits.'],
  ['karthik-tm', 'Karthik', 'Playback Vocalist', '7.1M', '9.4M', 'Beloved Tamil singer known for effortless pop hooks and emotional ballads.'],
  ['sid-sriram-tm', 'Sid Sriram', 'Vocalist · R&B', '13.2M', '18.5M', 'Soaring Carnatic-meets-soul voice defining modern Tamil love songs.'],
  ['shreya-tm', 'Shreya Ghoshal', 'Playback Vocalist', '12.6M', '15.2M', 'Virtuoso vocalist treasured for crystalline Tamil cinema melodies.'],
  ['vijay-yesudas-tm', 'Vijay Yesudas', 'Playback Vocalist', '4.6M', '6.2M', 'Warm expressive voice delivering poignant Tamil drama soundtracks.'],
  ['sean-roldan', 'Sean Roldan', 'Composer · Singer', '3.9M', '5.6M', 'Indie-rooted Tamil composer blending acoustic warmth and soulful vocals.'],
  ['sam-cs', 'Sam C. S.', 'Composer · Score', '4.8M', '6.9M', 'High-intensity Tamil background score specialist and orchestral arranger.'],
  ['ghibran', 'Ghibran', 'Composer · Producer', '4.2M', '5.9M', 'Critically acclaimed Tamil film composer crafting lush thematic scores.'],
  ['leon-james-tm', 'Leon James', 'Composer · Vocalist', '3.5M', '5.1M', 'Fresh Tamil romantic-comedy soundtracks with bright pop grooves.'],
  ['darbuka-siva', 'Darbuka Siva', 'Composer · Drummer', '2.8M', '4.1M', 'Acclaimed percussionist and composer behind intimate indie Tamil albums.'],
  ['vivek-mervin', 'Vivek-Mervin', 'Composer Duo', '3.1M', '4.6M', 'Energetic Tamil duo creating catchy contemporary dance and film songs.'],
  ['pradeep-kumar', 'Pradeep Kumar', 'Vocalist · Guitarist', '5.4M', '7.8M', 'Evocative indie voice cherished for timeless Tamil ballads and acoustic albums.'],
  ['chinmayi', 'Chinmayi Sripada', 'Playback Vocalist', '6.2M', '8.3M', 'Graceful classical-trained vocalist behind iconic Tamil romantic numbers.'],
].map((row, idx) => makeArtist(idx, row[0], row[1], 'tamil', 'Tamil Cinema', row[2], row[3], row[4], row[5]));

const TELUGU_ROSTER: Artist[] = [
  ['dsp', 'Devi Sri Prasad', 'Composer · Performer', '19.2M', '23.7M', 'Rockstar DSP bringing unstoppable percussive energy to Telugu cinema.'],
  ['thaman', 'S. S. Thaman', 'Composer · Drummer', '16.8M', '21.3M', 'Hitmaking Telugu composer celebrated for roaring brass motifs and dance anthems.'],
  ['keeravani', 'M. M. Keeravani', 'Academy Award Composer', '14.5M', '17.9M', 'Epic orchestral storyteller behind timeless Telugu cinema classics.'],
  ['sid-sriram', 'Sid Sriram', 'Playback Vocalist · R&B', '17.4M', '22.8M', 'Soaring soul voice defining modern Telugu cinema love ballads.'],
  ['hesham', 'Hesham Abdul Wahab', 'Composer · Vocalist', '6.3M', '9.1M', 'Creator of lush acoustic strings and heartfelt Telugu romantic albums.'],
  ['ram-miriyala', 'Ram Miriyala', 'Indie Vocalist · Producer', '5.1M', '7.8M', 'Fresh Telangana folk-pop voice bringing candid charm to Telugu songs.'],
  ['mani-sharma', 'Mani Sharma', 'Melody Brahma', '9.4M', '12.1M', 'Iconic Telugu composer famous for thrilling background scores and 2000s hits.'],
  ['mickey-j-meyer', 'Mickey J. Meyer', 'Composer · Producer', '5.8M', '8.2M', 'Master of clean acoustic love songs and feel-good Telugu cinema albums.'],
  ['anup-rubens', 'Anup Rubens', 'Composer · Arranger', '5.2M', '7.4M', 'Warm melodious Telugu film composer behind cherished family entertainers.'],
  ['gopi-sundar-te', 'Gopi Sundar', 'Composer · Programmer', '5.9M', '8.1M', 'Orchestral and contemporary hitmaker across Telugu romantic dramas.'],
  ['koti', 'Koti', 'Veteran Composer', '4.1M', '5.6M', 'Prolific Telugu cinema composer behind beloved evergreen soundtracks.'],
  ['chakri', 'Chakri', 'Composer · Vocalist', '4.8M', '6.5M', 'Unforgettable 2000s mass and romantic hitmaker in Tollywood.'],
  ['spb-te', 'S. P. Balasubrahmanyam', 'Legendary Vocalist', '16.5M', '19.2M', 'The towering icon of Telugu cinema playback singing.'],
  ['ks-chithra-te', 'K. S. Chithra', 'Playback Vocalist', '10.6M', '12.8M', 'Timeless Telugu melody queen praised across generations.'],
  ['sunitha', 'Sunitha Upadrashta', 'Playback Vocalist', '6.1M', '7.9M', 'Velvet Telugu voice synonymous with classical depth and grace.'],
  ['geetha-madhuri', 'Geetha Madhuri', 'Playback Vocalist', '5.7M', '7.6M', 'Versatile singer powering blockbuster Telugu dance and melody hits.'],
  ['mangli', 'Mangli', 'Folk Vocalist', '8.4M', '11.2M', 'Dynamic Telangana folk powerhouse leading viral Telugu festive anthems.'],
  ['anurag-kulkarni', 'Anurag Kulkarni', 'Playback Vocalist', '6.8M', '9.3M', 'Contemporary Telugu chart-topper known for smooth romantic timbre.'],
  ['armaan-te', 'Armaan Malik', 'Playback Vocalist', '7.4M', '10.5M', 'Silky modern pop voice behind blockbuster Telugu love tracks.'],
  ['kaala-bhairava', 'Kaala Bhairava', 'Vocalist · Composer', '4.9M', '6.8M', 'Commanding vocalist behind epic Telugu cinema anthems.'],
  ['vivek-sagar', 'Vivek Sagar', 'Indie Composer', '3.4M', '5.2M', 'Creative Telugu indie composer crafting breezy acoustic soundtracks.'],
  ['bheems-ceciroleo', 'Bheems Ceciroleo', 'Composer · Lyricist', '4.3M', '6.4M', 'High-voltage folk and mass entertainment composer in Telugu cinema.'],
  ['radhan', 'Radhan', 'Composer · Producer', '3.1M', '4.8M', 'Minimalist atmospheric sound designer behind intense Telugu hits.'],
  ['anirudh-te', 'Anirudh Ravichander', 'Composer · Vocalist', '11.8M', '15.4M', 'Cross-industry hitmaker scoring massive Telugu cinema blockbusters.'],
].map((row, idx) => makeArtist(idx + 3, row[0], row[1], 'telugu', 'Telugu Cinema', row[2], row[3], row[4], row[5]));

const HINDI_ROSTER: Artist[] = [
  ['arijit-singh', 'Arijit Singh', 'Playback Vocalist', '64.2M', '54.9M', 'The defining contemporary voice of Hindi cinema and heartfelt ballads.'],
  ['shreya-ghoshal', 'Shreya Ghoshal', 'Playback Vocalist', '44.8M', '38.2M', 'Virtuoso Indian vocalist lauded for crystalline classical mastery.'],
  ['pritam', 'Pritam', 'Composer · Arranger', '32.6M', '41.4M', 'Hit factory behind Bollywood road-trip anthems and Sufi rock soundtracks.'],
  ['amit-trivedi', 'Amit Trivedi', 'Composer · Indie Icon', '14.9M', '19.7M', 'Genre-bending Hindi producer fusing indie rock, jazz, and regional folk.'],
  ['vishal-shekhar', 'Vishal-Shekhar', 'Composer Duo', '19.3M', '26.5M', 'Powerhouse duo delivering glossy pop and unforgettable Hindi dance hits.'],
  ['sunidhi', 'Sunidhi Chauhan', 'Vocalist · Performer', '16.1M', '18.9M', 'Electrifying vocal range powering chart-busting Bollywood anthems.'],
  ['ar-rahman-hi', 'A. R. Rahman', 'Composer · Producer', '29.8M', '34.6M', 'Iconic Hindi film albums blending Sufi emotion with global sound design.'],
  ['sonu-nigam', 'Sonu Nigam', 'Playback Vocalist', '27.4M', '24.9M', 'Versatile Bollywood legend revered for golden vocal precision.'],
  ['atif-aslam', 'Atif Aslam', 'Vocalist · Rock Pop', '28.1M', '26.3M', 'Soulful voice behind timeless Hindi romantic cinema classics.'],
  ['kk', 'KK', 'Playback Vocalist', '21.5M', '19.8M', 'Unforgettable warm voice of nostalgia and iconic 2000s Bollywood hits.'],
  ['kishore-kumar', 'Kishore Kumar', 'Evergreen Legend', '18.9M', '16.4M', 'Beloved golden-era genius whose joyous Hindi songs endure forever.'],
  ['lata-mangeshkar', 'Lata Mangeshkar', 'Nightingale of India', '22.4M', '18.7M', 'Iconic voice defining seven decades of classic Hindi cinema music.'],
  ['mohammed-rafi', 'Mohammed Rafi', 'Evergreen Legend', '17.6M', '15.2M', 'Master playback vocalist admired for unmatched versatility and warmth.'],
  ['alka-yagnik', 'Alka Yagnik', 'Playback Vocalist', '24.3M', '21.6M', 'Queen of 90s Hindi cinema melodies and global streaming charts.'],
  ['udit-narayan', 'Udit Narayan', 'Playback Vocalist', '19.8M', '17.9M', 'Bright joyful voice defining romantic Bollywood golden hits.'],
  ['kumar-sanu', 'Kumar Sanu', 'Playback Vocalist', '18.4M', '16.8M', 'Record-holding 90s Hindi melody maker.'],
  ['mohit-chauhan', 'Mohit Chauhan', 'Vocalist · Indie', '13.7M', '15.2M', 'Earthy heartfelt storyteller behind beloved Hindi travel soundtracks.'],
  ['armaan-malik', 'Armaan Malik', 'Pop · Playback', '17.2M', '19.4M', 'Modern Hindi pop vocalist bridging Bollywood and global R&B.'],
  ['jubin-nautiyal', 'Jubin Nautiyal', 'Playback Vocalist', '26.8M', '23.9M', 'Silky emotional ballads topping Hindi streaming charts worldwide.'],
  ['badshah', 'Badshah', 'Rapper · Producer', '22.9M', '25.1M', 'Chart-topping Hindi pop-rap hitmaker behind massive album singles.'],
  ['neha-kakkar', 'Neha Kakkar', 'Pop Vocalist', '24.1M', '21.3M', 'High-energy Hindi pop and party chart sensation.'],
  ['shankar-ehsaan-loy', 'Shankar-Ehsaan-Loy', 'Composer Trio', '15.6M', '18.4M', 'Trailblazing trio blending rock, classical, and orchestral Bollywood magic.'],
  ['sachin-jigar', 'Sachin-Jigar', 'Composer Duo', '14.2M', '20.1M', 'Modern Bollywood duo behind infectious dance and soulful soundtracks.'],
  ['mithoon', 'Mithoon', 'Composer · Lyricist', '12.8M', '16.3M', 'Poetic master of sweeping modern Hindi romantic melodies.'],
  ['sachet-parampara', 'Sachet-Parampara', 'Composer Duo', '13.5M', '17.8M', 'Powerhouse contemporary Hindi cinema and devotional album duo.'],
  ['shaan-hi', 'Shaan', 'Playback Vocalist', '11.9M', '13.4M', 'Cheerful timeless voice behind feel-good Bollywood favorites.'],
].map((row, idx) => makeArtist(idx + 5, row[0], row[1], 'hindi', 'Hindi Cinema', row[2], row[3], row[4], row[5]));

const MALAYALAM_ROSTER: Artist[] = [
  ['sushin-shyam', 'Sushin Shyam', 'Composer · Producer', '7.4M', '10.6M', 'Boundary-pushing electronic composer leading modern Malayalam cinema.'],
  ['vidyasagar', 'Vidyasagar', 'Composer · Maestro', '8.9M', '11.2M', 'Beloved melody maker behind misty hill-station Malayalam classics.'],
  ['shaan-rahman', 'Shaan Rahman', 'Composer · Vocalist', '5.6M', '7.9M', 'Feel-good Malayalam hitmaker blending acoustic hooks with coastal charm.'],
  ['gopi-sundar', 'Gopi Sundar', 'Composer · Programmer', '6.2M', '8.4M', 'Rich orchestral arrangements and heartfelt Malayalam drama scores.'],
  ['kj-yesudas', 'K. J. Yesudas', 'Legendary Vocalist', '10.8M', '12.4M', 'The celestial voice of Malayalam classical and cinema traditions.'],
  ['ks-chithra-ml', 'K. S. Chithra', 'Playback Vocalist', '9.2M', '10.9M', 'Iconic melody singer cherished in every Malayalam household.'],
  ['sujatha-mohan', 'Sujatha Mohan', 'Playback Vocalist', '6.1M', '7.4M', 'Sweet graceful voice behind classic Malayalam romantic hits.'],
  ['vineeth-sreenivasan', 'Vineeth Sreenivasan', 'Vocalist · Director', '5.8M', '8.1M', 'Youth favorite delivering nostalgic Malayalam cinema ballads.'],
  ['bijibal', 'Bijibal', 'Composer · Arranger', '3.9M', '5.3M', 'Soulful minimalist composer crafting heartfelt Malayalam soundtracks.'],
  ['deepak-dev', 'Deepak Dev', 'Composer · Producer', '4.4M', '6.1M', 'Versatile score composer balancing lush symphony and modern pop.'],
  ['ouseppachan', 'Ouseppachan', 'Violinist · Composer', '3.7M', '4.9M', 'National Award winning composer famed for expressive string arrangements.'],
  ['jakes-bejoy', 'Jakes Bejoy', 'Composer · Score', '4.2M', '6.3M', 'Dynamic modern thriller and mass score composer in Mollywood.'],
  ['hesham-ml', 'Hesham Abdul Wahab', 'Composer · Vocalist', '4.8M', '6.7M', 'Intimate acoustic romance composer rising fast across Malayalam films.'],
  ['sithara', 'Sithara Krishnakumar', 'Vocalist · Composer', '4.5M', '6.2M', 'Powerhouse folk and classical singer leading Malayalam indie bands.'],
  ['mg-sreekumar', 'M. G. Sreekumar', 'Playback Vocalist', '5.1M', '6.5M', 'Dynamic classic voice behind iconic Malayalam festival and mass tracks.'],
  ['rex-vijayan', 'Rex Vijayan', 'Composer · Guitarist', '3.3M', '4.7M', 'Indie rock pioneer redefining cool contemporary Malayalam film music.'],
  ['job-kurian', 'Job Kurian', 'Indie Vocalist', '2.4M', '3.6M', 'Soulful acoustic songwriter celebrated for poetic Malayalam albums.'],
  ['dabzee', 'Dabzee', 'Rapper · Vocalist', '3.8M', '5.9M', 'Viral Malabar hip-hop voice energizing modern Malayalam cinema.'],
].map((row, idx) => makeArtist(idx + 2, row[0], row[1], 'malayalam', 'Malayalam Cinema', row[2], row[3], row[4], row[5]));

const KANNADA_ROSTER: Artist[] = [
  ['raghu-dixit', 'Raghu Dixit', 'Folk-Rock Vocalist', '5.8M', '7.5M', 'Global ambassador of Kannada folk rock with joyful acoustic energy.'],
  ['arjun-janya', 'Arjun Janya', 'Composer · Director', '7.1M', '9.3M', 'Sandalwood melody specialist behind soaring Kannada romantic hits.'],
  ['vijay-prakash', 'Vijay Prakash', 'Vocalist · Composer', '6.4M', '8.8M', 'Soulful powerhouse celebrated across Kannada classical fusion and cinema.'],
  ['charan-raj', 'Charan Raj', 'Composer · Producer', '4.2M', '6.1M', 'Experimental sonic architect reshaping modern Kannada film scores.'],
  ['hamsalekha', 'Hamsalekha', 'Legendary Composer', '5.6M', '6.9M', 'Naadabrahma who penned and composed golden-era Kannada cinema classics.'],
  ['mano-murthy', 'Mano Murthy', 'Composer · Melody', '4.9M', '6.4M', 'Creator of evergreen rain-soaked Kannada romantic albums.'],
  ['v-harikrishna', 'V. Harikrishna', 'Composer · Producer', '5.3M', '7.1M', 'Chart-busting Kannada mass and melody director across major stars.'],
  ['gurukiran', 'Gurukiran', 'Composer · Singer', '4.1M', '5.4M', 'Vibrant Sandalwood hitmaker defining 2000s cinema music.'],
  ['ravi-basrur', 'Ravi Basrur', 'Composer · Score', '6.8M', '9.5M', 'Monumental action-drama composer behind massive pan-India Kannada scores.'],
  ['ajaneesh-loknath', 'B. Ajaneesh Loknath', 'Composer · Producer', '5.4M', '7.8M', 'Rooted folk-and-synth genius crafting unforgettable Kannada cinema music.'],
  ['sonu-kn', 'Sonu Nigam', 'Playback Vocalist', '7.6M', '9.2M', 'Beloved voice behind Kannada cinema’s most iconic modern love songs.'],
  ['rajesh-krishnan', 'Rajesh Krishnan', 'Playback Vocalist', '4.5M', '5.8M', 'Evergreen romantic tenor treasured across Karnataka.'],
  ['sanjith-hegde', 'Sanjith Hegde', 'Playback Vocalist', '4.8M', '7.1M', 'Bright youthful voice dominating contemporary Kannada film charts.'],
  ['anuradha-bhat', 'Anuradha Bhat', 'Playback Vocalist', '3.6M', '4.9M', 'Expressive classical-trained vocalist behind blockbuster Kannada tracks.'],
  ['vasuki-vaibhav', 'Vasuki Vaibhav', 'Indie · Composer', '3.2M', '4.7M', 'Warm poetic voice bringing fresh storytelling to Kannada albums.'],
  ['chandan-shetty', 'Chandan Shetty', 'Rapper · Pop', '3.9M', '5.2M', 'High-energy Kannada party rapper and independent music star.'],
].map((row, idx) => makeArtist(idx + 6, row[0], row[1], 'kannada', 'Kannada Cinema', row[2], row[3], row[4], row[5]));

const PUNJABI_ROSTER: Artist[] = [
  ['diljit', 'Diljit Dosanjh', 'Vocalist · Performer', '28.5M', '34.2M', 'Global Punjabi superstar selling out arenas worldwide.'],
  ['ap-dhillon', 'AP Dhillon', 'Artist · Producer', '15.3M', '21.7M', 'Sleek nocturnal synth-pop revolutionizing contemporary Punjabi albums.'],
  ['karan-aujla', 'Karan Aujla', 'Lyricist · Vocalist', '17.1M', '24.9M', 'Sharp lyrical flow meeting infectious Punjabi percussion and bounce.'],
  ['guru-randhawa', 'Guru Randhawa', 'Vocalist · Songwriter', '14.6M', '19.1M', 'Upbeat Punjabi party hits and global summer sing-alongs.'],
  ['sidhu-moose-wala', 'Sidhu Moose Wala', 'Rapper · Legend', '26.4M', '28.9M', 'Unmatched Punjabi hip-hop icon whose bold albums reshaped the culture.'],
  ['shubh', 'Shubh', 'Vocalist · Writer', '12.9M', '18.4M', 'Minimalist viral Punjabi trap-pop topping international charts.'],
  ['harrdy-sandhu', 'Harrdy Sandhu', 'Vocalist · Actor', '13.8M', '16.5M', 'Silky romantic hooks and high-energy Punjabi dancefloor anthems.'],
  ['b-praak', 'B Praak', 'Vocalist · Composer', '15.7M', '19.2M', 'Emotionally charged powerhouse voice behind soul-stirring Punjabi ballads.'],
  ['jaani', 'Jaani', 'Lyricist · Composer', '11.2M', '14.6M', 'Hit songwriter behind modern Punjabi heartbreak and pop classics.'],
  ['ammy-virk', 'Ammy Virk', 'Vocalist · Actor', '10.4M', '13.1M', 'Heartfelt Punjabi cinema melodies and traditional folk charm.'],
  ['jassie-gill', 'Jassie Gill', 'Vocalist · Actor', '9.1M', '11.4M', 'Feel-good Punjabi romantic pop and upbeat youth albums.'],
  ['garry-sandhu', 'Garry Sandhu', 'Vocalist · Producer', '8.7M', '10.9M', 'Classic modern Punjabi pop and wedding dance favorites.'],
  ['honey-singh', 'Yo Yo Honey Singh', 'Rapper · Producer', '19.5M', '21.8M', 'Pioneer of mainstream Punjabi-Hindi urban pop and club anthems.'],
  ['mika-singh', 'Mika Singh', 'Vocalist · Performer', '9.8M', '11.7M', 'Signature high-voltage bhangra voice energizing every celebration.'],
  ['jasmine-sandlas', 'Jasmine Sandlas', 'Vocalist · Rapper', '6.4M', '8.8M', 'Bold fierce Punjabi pop-hip-hop icon blending East and West.'],
  ['sunanda-sharma', 'Sunanda Sharma', 'Vocalist · Actor', '7.2M', '9.1M', 'Infectious joyful voice leading viral Punjabi dance singles.'],
].map((row, idx) => makeArtist(idx + 1, row[0], row[1], 'punjabi', 'Punjabi Music', row[2], row[3], row[4], row[5]));

const ENGLISH_ROSTER: Artist[] = [
  ['the-weeknd', 'The Weeknd', 'Vocalist · Producer', '89.4M', '108.2M', 'Nocturnal synth-pop auteur crafting cinematic late-night R&B epics.'],
  ['billie-eilish', 'Billie Eilish', 'Vocalist · Songwriter', '78.1M', '92.4M', 'Whisper-close vocals, cavernous sub-bass, and intimate alt-pop.'],
  ['daft-punk', 'Daft Punk', 'Electronic Duo', '41.2M', '48.6M', 'Iconic French house pioneers blending vocoders and analog disco synths.'],
  ['coldplay', 'Coldplay', 'Alternative Rock', '68.9M', '84.1M', 'Stadium anthems of sky-high piano chords and luminous hope.'],
  ['dua-lipa', 'Dua Lipa', 'Dance-Pop Vocalist', '56.3M', '73.5M', 'Glittering nu-disco basslines and bold modern dance-pop hooks.'],
  ['hans-zimmer', 'Hans Zimmer', 'Film Score Composer', '23.7M', '31.4M', 'Monumental orchestral architecture fusing modular synths and strings.'],
  ['taylor-swift', 'Taylor Swift', 'Singer-Songwriter', '114.2M', '118.6M', 'Storytelling pop and indie-folk icon defining modern album craft.'],
  ['drake', 'Drake', 'Rapper · Vocalist', '92.8M', '98.1M', 'Chart-dominating hip-hop and melodic R&B hitmaker.'],
  ['kendrick-lamar', 'Kendrick Lamar', 'Hip-Hop Artist', '58.4M', '76.3M', 'Pulitzer-winning lyricist crafting visionary hip-hop albums.'],
  ['bruno-mars', 'Bruno Mars', 'Vocalist · Producer', '74.5M', '89.2M', 'Retro funk, silky soul, and immaculate pop showmanship.'],
  ['lana-del-rey', 'Lana Del Rey', 'Singer-Songwriter', '48.9M', '59.7M', 'Dreamy cinematic Americana and nocturnal poetic ballads.'],
  ['post-malone', 'Post Malone', 'Vocalist · Guitarist', '52.1M', '66.4M', 'Genre-blending pop, hip-hop, and heartfelt country-rock anthems.'],
  ['ed-sheeran', 'Ed Sheeran', 'Singer-Songwriter', '112.4M', '86.9M', 'Acoustic guitar storyteller behind global stadium sing-alongs.'],
  ['ariana-grande', 'Ariana Grande', 'Pop · R&B Vocalist', '96.3M', '82.7M', 'Four-octave powerhouse blending polished R&B and pop melodies.'],
  ['imagine-dragons', 'Imagine Dragons', 'Pop Rock Band', '54.2M', '61.5M', 'Thunderous percussion and soaring arena rock choruses.'],
  ['eminem', 'Eminem', 'Rapper · Producer', '81.6M', '74.8M', 'Master storyteller and one of the sharpest lyricists in hip-hop.'],
  ['rihanna', 'Rihanna', 'Vocalist · Icon', '72.4M', '79.3M', 'Fearless global pop, dancehall, and R&B trailblazer.'],
  ['harry-styles', 'Harry Styles', 'Vocalist · Rock Pop', '46.8M', '58.1M', 'Warm 70s-inspired pop-rock albums and bright horn arrangements.'],
].map((row, idx) => makeArtist(idx + 4, row[0], row[1], 'english', 'Global Music', row[2], row[3], row[4], row[5]));

const KOREAN_ROSTER: Artist[] = [
  ['bts', 'BTS', 'Global Group', '74.8M', '66.3M', 'Chart-shattering Seoul septet known for heartfelt storytelling and pop craft.'],
  ['iu', 'IU', 'Singer-Songwriter', '21.9M', '28.1M', 'Beloved Korean soloist celebrated for poetic lyrics and warm acoustic pop.'],
  ['newjeans', 'NewJeans', 'Pop · R&B Group', '19.4M', '32.7M', 'Fresh Y2K-inspired garage rhythms and effortless replay value.'],
  ['blackpink', 'BLACKPINK', 'Global Group', '51.2M', '44.5M', 'High-impact hip-hop-meets-pop anthems dominating world stages.'],
  ['stray-kids', 'Stray Kids', 'Self-Produced Group', '22.6M', '29.4M', 'Explosive bass-driven K-pop performance group producing their own albums.'],
  ['seventeen', 'SEVENTEEN', 'Performance Group', '18.3M', '24.8M', 'Precision choreography paired with uplifting vocal and synth production.'],
  ['twice', 'TWICE', 'Pop Group', '24.7M', '27.9M', 'Bright infectious K-pop hooks adored across the globe.'],
  ['exo', 'EXO', 'Vocal Group', '16.9M', '19.5M', 'Rich R&B harmonies and iconic cinematic K-pop title tracks.'],
  ['jung-kook', 'Jung Kook', 'Solo Vocalist', '25.4M', '36.2M', 'Sleek global pop vocals bridging Seoul and Western radio charts.'],
  ['jimin', 'Jimin', 'Solo Vocalist', '19.8M', '26.5M', 'Airy emotional tenor powering record-setting solo K-pop albums.'],
  ['aespa', 'aespa', 'Hyper-Pop Group', '14.5M', '22.1M', 'Futuristic synth textures and sharp futuristic pop hooks.'],
  ['le-sserafim', 'LE SSERAFIM', 'Pop Group', '13.2M', '21.4M', 'Confident fearless dance-pop and stylish club-ready beats.'],
  ['taeyeon', 'TAEYEON', 'Vocalist · Ballad', '10.6M', '13.8M', 'Acclaimed Korean OST and ballad queen with soaring emotional control.'],
  ['bigbang', 'BIGBANG', 'Legendary Group', '14.1M', '16.2M', 'Iconic trailblazers who shaped the global K-pop wave.'],
].map((row, idx) => makeArtist(idx + 7, row[0], row[1], 'korean', 'K-Pop · Seoul', row[2], row[3], row[4], row[5]));

export const ARTISTS: Artist[] = [
  ...TAMIL_ROSTER,
  ...TELUGU_ROSTER,
  ...HINDI_ROSTER,
  ...MALAYALAM_ROSTER,
  ...KANNADA_ROSTER,
  ...PUNJABI_ROSTER,
  ...ENGLISH_ROSTER,
  ...KOREAN_ROSTER,
];

// ---------- STRICTLY CINEMA SONGS & ALBUM SONGS ----------
// No generic invented tracks — only authentic Cinema soundtracks & Album releases.
// When YOUTUBE_API_KEY is configured in server Secrets, live official YouTube streams
// replace and expand these results seamlessly via /api/youtube/search.
interface SeedTrackDef {
  id: string;
  title: string;
  artistId: string;
  albumTitle: string;
  songCategory: 'cinema' | 'album';
  duration: number;
  genre: string;
  mood: MoodId;
  year: number;
  plays: string;
  trendingRank?: number;
  isNewRelease?: boolean;
  coverImage: string;
  lyrics: { time: number; text: string; translation?: string }[];
  synth: SynthSpec;
}

const TRACK_SEEDS: SeedTrackDef[] = [
  // TAMIL — Cinema & Album Songs
  {
    id: 'tm-c1',
    title: 'Munbe Vaa',
    artistId: 'ar-rahman',
    albumTitle: 'Sillunu Oru Kaadhal (OST)',
    songCategory: 'cinema',
    duration: 358,
    genre: 'Cinema Song · Romance',
    mood: 'romance',
    year: 2006,
    plays: '112M',
    trendingRank: 1,
    coverImage: ART.monsoonNights,
    lyrics: [
      { time: 0, text: 'Munbe vaa en anbe vaa', translation: 'Come before me, come my love' },
      { time: 18, text: 'Oone vaa uyire vaa', translation: 'Come as my very breath and soul' },
      { time: 36, text: 'Poo poovaai pooppomaa', translation: 'Shall we blossom gently together' },
      { time: 54, text: 'Neeyum naanum vaazhvomaa', translation: 'Shall we live inside this melody forever' },
    ],
    synth: { bpm: 84, rootMidi: 57, scale: 'kharaharapriya', style: 'orchestral', chords: [0, 3, 4, 2], seed: 11 },
  },
  {
    id: 'tm-c2',
    title: 'Why This Kolaveri Di',
    artistId: 'anirudh',
    albumTitle: '3 (Original Motion Picture Soundtrack)',
    songCategory: 'cinema',
    duration: 249,
    genre: 'Cinema Song · Folk Pop',
    mood: 'party',
    year: 2011,
    plays: '420M',
    trendingRank: 2,
    coverImage: ART.heroStage,
    lyrics: [
      { time: 0, text: 'Yo boys I am singing song', translation: 'Classic viral cinema anthem' },
      { time: 16, text: 'Soup song flop song', translation: 'Playful late-night singalong' },
      { time: 32, text: 'Why this kolaveri kolaveri kolaveri di', translation: 'Why this playful fury in my heart' },
    ],
    synth: { bpm: 118, rootMidi: 55, scale: 'minor', style: 'beat', chords: [0, 5, 6, 4], seed: 23 },
  },
  {
    id: 'tm-c3',
    title: 'Kaatu Kuyilu Manasukkulle',
    artistId: 'ilaiyaraaja',
    albumTitle: 'Thalapathi (OST)',
    songCategory: 'cinema',
    duration: 328,
    genre: 'Cinema Song · Classic',
    mood: 'roadtrip',
    year: 1991,
    plays: '68M',
    trendingRank: 4,
    coverImage: ART.goldenHorizon,
    lyrics: [
      { time: 0, text: 'Kaatu kuyilu manasukkulle paadudhe', translation: 'A forest koel sings deep within the heart' },
      { time: 18, text: 'Paattukku enga ooril panjamillai', translation: 'Our hometown never runs short of music' },
      { time: 36, text: 'Natpukku edhuvume eedaaguma', translation: 'Can anything ever equal true friendship' },
    ],
    synth: { bpm: 108, rootMidi: 60, scale: 'kalyani', style: 'acoustic', chords: [0, 4, 5, 3], seed: 37 },
  },
  {
    id: 'tm-a1',
    title: 'Enna Solla Pogirai',
    artistId: 'ar-rahman',
    albumTitle: 'Kandukondain Kandukondain (OST)',
    songCategory: 'cinema',
    duration: 356,
    genre: 'Cinema Song · Melody',
    mood: 'chill',
    year: 2000,
    plays: '84M',
    trendingRank: 3,
    coverImage: ART.cinemaTwilight,
    lyrics: [
      { time: 0, text: 'Enna solla pogirai', translation: 'What words are you about to speak' },
      { time: 18, text: 'Sandhanam kadandha maalayile', translation: 'In this twilight steeped in sandalwood' },
      { time: 36, text: 'Kaathirukken en kadhaliye', translation: 'I wait softly here for you' },
    ],
    synth: { bpm: 88, rootMidi: 58, scale: 'major', style: 'melody', chords: [0, 3, 5, 4], seed: 41 },
  },
  {
    id: 'tm-a2',
    title: 'Vaadi Pulla Vaadi',
    artistId: 'hip-hop-tamizha',
    albumTitle: 'Meesaya Murukku (Album)',
    songCategory: 'album',
    duration: 242,
    genre: 'Album Song · Indie Pop',
    mood: 'workout',
    year: 2017,
    plays: '165M',
    isNewRelease: true,
    coverImage: ART.midnightWaves,
    lyrics: [
      { time: 0, text: 'Vaadi pulla vaadi en kaadhaliye', translation: 'Come back into the rhythm of my heart' },
      { time: 16, text: 'Isaiyile vaazhum nam ninaivugal', translation: 'Our memories stay alive inside the music' },
    ],
    synth: { bpm: 124, rootMidi: 52, scale: 'minor', style: 'electronic', chords: [0, 5, 3, 4], seed: 53 },
  },

  // TELUGU — Cinema & Album Songs
  {
    id: 'te-c1',
    title: 'Naatu Naatu',
    artistId: 'keeravani',
    albumTitle: 'RRR (Original Motion Picture Soundtrack)',
    songCategory: 'cinema',
    duration: 215,
    genre: 'Cinema Song · Mass Dance',
    mood: 'workout',
    year: 2022,
    plays: '340M',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.heroStage,
    lyrics: [
      { time: 0, text: 'Polam gattu dhummulona', translation: 'Dancing across the open dusty fields' },
      { time: 15, text: 'Naatu naatu naatu naatu', translation: 'Raw rustic rhythm shaking the floor' },
      { time: 30, text: 'Veedhi veedhi dholu moge', translation: 'Drums echoing through every avenue' },
    ],
    synth: { bpm: 132, rootMidi: 50, scale: 'minor', style: 'beat', chords: [0, 6, 4, 5], seed: 71 },
  },
  {
    id: 'te-c2',
    title: 'Samajavaragamana',
    artistId: 'sid-sriram',
    albumTitle: 'Ala Vaikunthapurramuloo (OST)',
    songCategory: 'cinema',
    duration: 221,
    genre: 'Cinema Song · Soul Melody',
    mood: 'romance',
    year: 2020,
    plays: '280M',
    trendingRank: 2,
    coverImage: ART.monsoonNights,
    lyrics: [
      { time: 0, text: 'Nee kaallani pattuku vadalanannavi choode naa kallu', translation: 'My eyes refuse to turn away from your grace' },
      { time: 17, text: 'Samajavaragamana ninu choosi aagagalana', translation: 'Seeing you how could I ever pause my heart' },
    ],
    synth: { bpm: 86, rootMidi: 56, scale: 'kharaharapriya', style: 'acoustic', chords: [0, 3, 5, 4], seed: 79 },
  },
  {
    id: 'te-c3',
    title: 'Srivalli',
    artistId: 'dsp',
    albumTitle: 'Pushpa: The Rise (OST)',
    songCategory: 'cinema',
    duration: 224,
    genre: 'Cinema Song · Folk Romance',
    mood: 'chill',
    year: 2021,
    plays: '310M',
    trendingRank: 3,
    coverImage: ART.goldenHorizon,
    lyrics: [
      { time: 0, text: 'Nuvvu navvuthe ee lokamanta velugune', translation: 'When you smile the whole world brightens' },
      { time: 16, text: 'Srivalli nee choope naaku sangeetham', translation: 'Your gaze itself feels like music to me' },
    ],
    synth: { bpm: 98, rootMidi: 55, scale: 'major', style: 'melody', chords: [0, 4, 3, 5], seed: 83 },
  },
  {
    id: 'te-a1',
    title: 'Inkem Inkem Inkem Kaavaale',
    artistId: 'sid-sriram',
    albumTitle: 'Geetha Govindam (OST)',
    songCategory: 'cinema',
    duration: 266,
    genre: 'Cinema Song · Romance',
    mood: 'romance',
    year: 2018,
    plays: '240M',
    coverImage: ART.cinemaTwilight,
    lyrics: [
      { time: 0, text: 'Inkem inkem inkem kaavaale', translation: 'What more could a heart ever wish for' },
      { time: 18, text: 'Chaaley idhi chaaley', translation: 'This moment alone is more than enough' },
    ],
    synth: { bpm: 92, rootMidi: 60, scale: 'major', style: 'acoustic', chords: [0, 5, 3, 4], seed: 89 },
  },

  // HINDI — Cinema & Album Songs
  {
    id: 'hi-c1',
    title: 'Kesariya',
    artistId: 'arijit-singh',
    albumTitle: 'Brahmāstra (OST)',
    songCategory: 'cinema',
    duration: 268,
    genre: 'Cinema Song · Romantic',
    mood: 'romance',
    year: 2022,
    plays: '590M',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.goldenHorizon,
    lyrics: [
      { time: 0, text: 'Kesariya tera ishq hai piya', translation: 'Your love glows saffron-gold, my dear' },
      { time: 16, text: 'Rang jaaoon jo main haath lagaaun', translation: 'I take on its hue whenever I reach out' },
      { time: 34, text: 'Din beete saara teri fikr mein', translation: 'Every daylight hour turns into thoughts of you' },
    ],
    synth: { bpm: 94, rootMidi: 60, scale: 'major', style: 'acoustic', chords: [0, 4, 5, 3], seed: 107 },
  },
  {
    id: 'hi-c2',
    title: 'Tum Hi Ho',
    artistId: 'arijit-singh',
    albumTitle: 'Aashiqui 2 (OST)',
    songCategory: 'cinema',
    duration: 262,
    genre: 'Cinema Song · Ballad',
    mood: 'chill',
    year: 2013,
    plays: '480M',
    trendingRank: 2,
    coverImage: ART.monsoonNights,
    lyrics: [
      { time: 0, text: 'Hum tere bin ab reh nahi sakte', translation: 'I cannot live without your warmth' },
      { time: 18, text: 'Kyunki tum hi ho ab tum hi ho', translation: 'Because you are my peace and my song' },
    ],
    synth: { bpm: 84, rootMidi: 57, scale: 'minor', style: 'acoustic', chords: [0, 5, 3, 4], seed: 113 },
  },
  {
    id: 'hi-a1',
    title: 'Heeriye',
    artistId: 'arijit-singh',
    albumTitle: 'Heeriye (Single Album)',
    songCategory: 'album',
    duration: 199,
    genre: 'Album Song · Pop',
    mood: 'party',
    year: 2023,
    plays: '360M',
    isNewRelease: true,
    coverImage: ART.midnightWaves,
    lyrics: [
      { time: 0, text: 'Heeriye heeriye aa', translation: 'Come close under these bright evening skies' },
      { time: 15, text: 'Teri hoke maraan jind jaan karaan', translation: 'Giving my whole heart to this rhythm' },
    ],
    synth: { bpm: 114, rootMidi: 55, scale: 'minor', style: 'electronic', chords: [0, 3, 5, 4], seed: 127 },
  },
  {
    id: 'hi-c3',
    title: 'Ilahi',
    artistId: 'pritam',
    albumTitle: 'Yeh Jawaani Hai Deewani (OST)',
    songCategory: 'cinema',
    duration: 229,
    genre: 'Cinema Song · Travel',
    mood: 'roadtrip',
    year: 2013,
    plays: '270M',
    trendingRank: 3,
    coverImage: ART.cinemaTwilight,
    lyrics: [
      { time: 0, text: 'Ilahi mera jee aaye aaye', translation: 'May my spirit fly free across the horizon' },
      { time: 16, text: 'Kal pe sawaal hai jeena filhaal hai', translation: 'Tomorrow can wait — live right now' },
    ],
    synth: { bpm: 118, rootMidi: 62, scale: 'major', style: 'acoustic', chords: [0, 4, 5, 3], seed: 131 },
  },

  // MALAYALAM
  {
    id: 'ml-c1',
    title: 'Illuminati',
    artistId: 'sushin-shyam',
    albumTitle: 'Aavesham (OST)',
    songCategory: 'cinema',
    duration: 212,
    genre: 'Cinema Song · Electronic',
    mood: 'party',
    year: 2024,
    plays: '145M',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.heroStage,
    lyrics: [
      { time: 0, text: 'Aavesham nirayunna raathiri', translation: 'A night overflowing with pure excitement' },
      { time: 15, text: 'Thaalathil aadu ee nadhiyil', translation: 'Move freely with the thunderous beat' },
    ],
    synth: { bpm: 126, rootMidi: 52, scale: 'minor', style: 'beat', chords: [0, 5, 6, 4], seed: 149 },
  },
  {
    id: 'ml-c2',
    title: 'Malare',
    artistId: 'vidyasagar',
    albumTitle: 'Premam (OST)',
    songCategory: 'cinema',
    duration: 315,
    genre: 'Cinema Song · Melody',
    mood: 'romance',
    year: 2015,
    plays: '118M',
    trendingRank: 2,
    coverImage: ART.goldenHorizon,
    lyrics: [
      { time: 0, text: 'Malare ninne kaanathirunnal', translation: 'If I go a moment without seeing you' },
      { time: 18, text: 'Manasinu novum ee nilavu', translation: 'Even the moonlight feels quiet and blue' },
    ],
    synth: { bpm: 84, rootMidi: 60, scale: 'kalyani', style: 'acoustic', chords: [0, 4, 3, 5], seed: 151 },
  },

  // KANNADA
  {
    id: 'kn-c1',
    title: 'Singara Siriye',
    artistId: 'ajaneesh-loknath',
    albumTitle: 'Kantara (OST)',
    songCategory: 'cinema',
    duration: 282,
    genre: 'Cinema Song · Folk',
    mood: 'romance',
    year: 2022,
    plays: '185M',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.monsoonNights,
    lyrics: [
      { time: 0, text: 'Singara siriye angalavu neene', translation: 'Radiant beauty filling this misty courtyard' },
      { time: 17, text: 'Preethiya belake nanna baduku', translation: 'The glow of affection lighting every step' },
    ],
    synth: { bpm: 92, rootMidi: 57, scale: 'major', style: 'melody', chords: [0, 4, 5, 3], seed: 173 },
  },
  {
    id: 'kn-a1',
    title: 'Lokada Kalaji',
    artistId: 'raghu-dixit',
    albumTitle: 'Jag Changa (Album)',
    songCategory: 'album',
    duration: 248,
    genre: 'Album Song · Folk Rock',
    mood: 'roadtrip',
    year: 2013,
    plays: '42M',
    coverImage: ART.heroStage,
    lyrics: [
      { time: 0, text: 'Lokada kalaji madabeda thamma', translation: 'Do not carry the worries of the whole world' },
    ],
    synth: { bpm: 118, rootMidi: 59, scale: 'pentatonic', style: 'acoustic', chords: [0, 3, 4, 0], seed: 167 },
  },

  // PUNJABI
  {
    id: 'pb-a1',
    title: 'Lover',
    artistId: 'diljit',
    albumTitle: 'MoonChild Era (Album)',
    songCategory: 'album',
    duration: 191,
    genre: 'Album Song · Pop',
    mood: 'chill',
    year: 2021,
    plays: '260M',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.midnightWaves,
    lyrics: [
      { time: 0, text: 'Mera dil naal tere lagya', translation: 'My heart found its home right beside you' },
      { time: 14, text: 'Raatan vich chamkan sitare', translation: 'Stars glowing softly through the night sky' },
    ],
    synth: { bpm: 112, rootMidi: 58, scale: 'minor', style: 'electronic', chords: [0, 3, 5, 4], seed: 191 },
  },
  {
    id: 'pb-a2',
    title: 'Excuses',
    artistId: 'ap-dhillon',
    albumTitle: 'Hidden Gems (Album)',
    songCategory: 'album',
    duration: 176,
    genre: 'Album Song · Synth-Pop',
    mood: 'party',
    year: 2020,
    plays: '390M',
    trendingRank: 2,
    coverImage: ART.studioPulse,
    lyrics: [
      { time: 0, text: 'Kehndi hundi si chand tak raah bana de', translation: 'She asked for a path stretching to the moon' },
    ],
    synth: { bpm: 108, rootMidi: 55, scale: 'dorian', style: 'electronic', chords: [0, 5, 3, 4], seed: 193 },
  },

  // ENGLISH
  {
    id: 'en-a1',
    title: 'Blinding Lights',
    artistId: 'the-weeknd',
    albumTitle: 'After Hours (Album)',
    songCategory: 'album',
    duration: 200,
    genre: 'Album Song · Synth-Pop',
    mood: 'party',
    year: 2020,
    plays: '4.1B',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.midnightWaves,
    lyrics: [
      { time: 0, text: 'I have been tryna call you late tonight' },
      { time: 16, text: 'I said ooh I am blinded by the lights' },
      { time: 32, text: 'No I cannot sleep until I feel your touch' },
    ],
    synth: { bpm: 171, rootMidi: 53, scale: 'minor', style: 'electronic', chords: [0, 5, 3, 4], seed: 211 },
  },
  {
    id: 'en-c1',
    title: 'Time',
    artistId: 'hans-zimmer',
    albumTitle: 'Inception (Original Motion Picture Soundtrack)',
    songCategory: 'cinema',
    duration: 275,
    genre: 'Cinema Song · Score',
    mood: 'focus',
    year: 2010,
    plays: '540M',
    trendingRank: 2,
    coverImage: ART.cinemaTwilight,
    lyrics: [
      { time: 0, text: '[Cinema Score — Strings & Piano Theme]' },
      { time: 28, text: '[Crescendo — Full Orchestra Movement]' },
    ],
    synth: { bpm: 76, rootMidi: 57, scale: 'minor', style: 'orchestral', chords: [0, 5, 3, 4], seed: 239 },
  },

  // KOREAN
  {
    id: 'ko-a1',
    title: 'Dynamite',
    artistId: 'bts',
    albumTitle: 'BE (Album)',
    songCategory: 'album',
    duration: 199,
    genre: 'Album Song · Disco Pop',
    mood: 'party',
    year: 2020,
    plays: '1.9B',
    trendingRank: 1,
    isNewRelease: true,
    coverImage: ART.heroStage,
    lyrics: [
      { time: 0, text: 'Cos I am in the stars tonight' },
      { time: 15, text: 'Shining through the city with a little funk and soul' },
    ],
    synth: { bpm: 114, rootMidi: 60, scale: 'major', style: 'electronic', chords: [0, 4, 5, 3], seed: 241 },
  },
  {
    id: 'ko-a2',
    title: 'Ditto',
    artistId: 'newjeans',
    albumTitle: 'OMG (Single Album)',
    songCategory: 'album',
    duration: 185,
    genre: 'Album Song · K-Pop R&B',
    mood: 'chill',
    year: 2022,
    plays: '620M',
    trendingRank: 2,
    coverImage: ART.goldenHorizon,
    lyrics: [
      { time: 0, text: 'Stay in the middle like you a little', translation: 'Soft nostalgic winter R&B chorus' },
    ],
    synth: { bpm: 132, rootMidi: 59, scale: 'dorian', style: 'melody', chords: [0, 3, 4, 5], seed: 257 },
  },
];

const artistMap = new Map<string, Artist>(ARTISTS.map((a) => [a.id, a]));

export const ALBUMS: Album[] = TRACK_SEEDS.map((s) => {
  const artist = artistMap.get(s.artistId)!;
  return {
    id: `alb-${s.id}`,
    title: s.albumTitle,
    artistId: s.artistId,
    language: artist.language,
    year: s.year,
    type: s.songCategory === 'cinema' ? 'Soundtrack' : 'Album',
    coverImage: s.coverImage,
    palette: [artist.palette[0], artist.palette[2]],
    genre: s.genre,
  };
});

export const TRACKS: Track[] = TRACK_SEEDS.map((s) => {
  const artist = artistMap.get(s.artistId)!;
  return {
    id: s.id,
    title: s.title,
    artistId: s.artistId,
    artistName: artist.name,
    albumId: `alb-${s.id}`,
    albumTitle: s.albumTitle,
    language: artist.language,
    duration: s.duration,
    genre: s.genre,
    mood: s.mood,
    year: s.year,
    plays: s.plays,
    trendingRank: s.trendingRank,
    isNewRelease: s.isNewRelease,
    songCategory: s.songCategory,
    formatLabel: s.songCategory === 'cinema' ? 'Cinema Song · Lossless' : 'Album Song · Lossless',
    coverImage: s.coverImage,
    palette: [artist.palette[0], artist.palette[1]],
    lyrics: s.lyrics,
    synth: s.synth,
  };
});

export const RADIO_STATIONS: RadioStation[] = [
  { id: 'rad-tm-1', title: 'Tamil Cinema Classics FM', subtitle: 'Evergreen Kollywood soundtracks 24/7', language: 'tamil', mood: 'romance', listeners: '18.4K listening', coverImage: ART.monsoonNights, palette: ['#065f46', '#1e1b4b'], seedArtistId: 'ar-rahman' },
  { id: 'rad-te-1', title: 'Telugu Cinema Beats FM', subtitle: 'Chart-topping Tollywood movie hits', language: 'telugu', mood: 'party', listeners: '19.8K listening', coverImage: ART.heroStage, palette: ['#7c2d12', '#1e1b4b'], seedArtistId: 'dsp' },
  { id: 'rad-hi-1', title: 'Bollywood Soundtrack Radio', subtitle: 'Iconic Hindi cinema ballads & albums', language: 'hindi', mood: 'romance', listeners: '34.6K listening', coverImage: ART.monsoonNights, palette: ['#312e81', '#090b10'], seedArtistId: 'arijit-singh' },
  { id: 'rad-ml-1', title: 'Malayalam Cinema Waves', subtitle: 'Timeless Mollywood soundtracks', language: 'malayalam', mood: 'chill', listeners: '7.6K listening', coverImage: ART.studioPulse, palette: ['#064e3b', '#0f172a'], seedArtistId: 'sushin-shyam' },
  { id: 'rad-kn-1', title: 'Kannada Film & Album FM', subtitle: 'Sandalwood classics & folk rock albums', language: 'kannada', mood: 'roadtrip', listeners: '6.9K listening', coverImage: ART.goldenHorizon, palette: ['#b45309', '#064e3b'], seedArtistId: 'ajaneesh-loknath' },
  { id: 'rad-pb-1', title: 'Punjabi Album Hits FM', subtitle: '24/7 Punjabi pop & hip-hop albums', language: 'punjabi', mood: 'party', listeners: '22.3K listening', coverImage: ART.midnightWaves, palette: ['#4c1d95', '#090b10'], seedArtistId: 'diljit' },
  { id: 'rad-en-1', title: 'Global Albums & Scores FM', subtitle: 'International albums & film soundtracks', language: 'english', mood: 'focus', listeners: '42.8K listening', coverImage: ART.midnightWaves, palette: ['#312e81', '#0f172a'], seedArtistId: 'the-weeknd' },
  { id: 'rad-ko-1', title: 'K-Pop Albums Radio', subtitle: 'Official Seoul album hits & OSTs', language: 'korean', mood: 'party', listeners: '31.5K listening', coverImage: ART.heroStage, palette: ['#5b21b6', '#0f172a'], seedArtistId: 'bts' },
];

export const CONNECT_DEVICES: ConnectDevice[] = [
  { id: 'dev-browser', name: 'This Web Player', type: 'browser', location: 'Active session', spec: '24-bit / 44.1 kHz Lossless' },
  { id: 'dev-macbook', name: 'Studio Laptop', type: 'laptop', location: 'On your Wi-Fi', spec: 'AirPlay 2 · Lossless' },
  { id: 'dev-tv', name: 'Living Room Smart TV', type: 'tv', location: 'Chromecast Built-in', spec: 'Dolby Stereo · 24-bit' },
  { id: 'dev-speaker', name: 'Moni Bluetooth Monitor', type: 'speaker', location: 'Nearby Bluetooth', spec: 'LDAC · 320 kbps High-Res' },
  { id: 'dev-watch', name: 'Wrist Smartwatch', type: 'watch', location: 'Paired controller', spec: 'Remote playback sync' },
];

export const SAMPLE_JAM_FRIENDS: JamParticipant[] = [
  { id: 'f-1', name: 'Priya N.', initials: 'PN', accent: '#10b981' },
  { id: 'f-2', name: 'Karthik R.', initials: 'KR', accent: '#8b5cf6' },
  { id: 'f-3', name: 'Ananya S.', initials: 'AS', accent: '#f59e0b' },
];

export function getLanguageMeta(id: LanguageId): LanguageOption {
  return LANGUAGES.find((l) => l.id === id) || LANGUAGES[0];
}
