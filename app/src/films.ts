export type Category = 'Animasyon' | 'Belgesel' | 'Klasik';

export type Film = {
  id: string;
  title: string;
  category: Category;
  year: number;
  minutes: number;
  license: string;
  about: string;
  sources: string[];
  /** En geniş sürümün genişliği; HD ve 4K süzgeçleri bunu kullanır. */
  width: number;
};

export type Quality = { label: string; url: string; width: number; size: number };

// archive.org'daki en geniş mp4 sürümü (1 Ocak 2027'de okundu).
const WIDTHS: Record<string, number> = {
  sintel: 2048, steel: 1920, charge: 3840, sprite: 1920, spring: 1920, coffee: 1280, wing: 1920,
  agent: 1920, glass: 1920, llama1: 1920, llama2: 1920, llama3: 1920, bunny: 1920, cosmos: 1920,
  elephants: 640, sita: 1920, rip: 1920, steal: 640, camera: 640, nanook: 640, moon: 640,
  voyage: 640, train: 640, gertie: 640, caligari: 320, badluck: 1440, nosferatu: 640,
  blossoms: 512, laugh: 853, faust: 768, earth: 725,
};

function film(
  id: string, title: string, category: Category, year: number, minutes: number,
  license: string, about: string, sources: string[],
): Film {
  return { id, title, category, year, minutes, license, about, sources, width: WIDTHS[id] ?? 0 };
}

// Klasiklerde yalnızca başlıca yaratıcıları 1956'da ya da daha önce ölmüş filmler var.
export const FILMS: Film[] = [
  film("sintel", "Sintel", 'Animasyon', 2010, 15, "CC BY",
    "Genç bir kadın, kaybettiği yavru ejderhayı bulmak için uzun bir yolculuğa çıkar.",
    ["Sintel"]),
  film("steel", "Tears of Steel", 'Animasyon', 2012, 12, "CC BY",
    "Amsterdam'da bir grup bilim insanı, robotlardan kurtulmak için geçmişi canlandırır.",
    ["tearsofsteelblendervfxopenmovie800p", "Tears-of-Steel"]),
  film("charge", "Charge", 'Animasyon', 2022, 4, "CC BY",
    "Enerjinin kıymetli olduğu bir gelecekte yaşlı bir adam pil peşine düşer.",
    ["charge-blender-open-movie-1608p", "charge_202601"]),
  film("sprite", "Sprite Fright", 'Animasyon', 2021, 10, "CC BY",
    "Ormana giden bir grup genç, sevimli görünen ama tehlikeli yaratıklarla karşılaşır.",
    ["sprite-fright", "sprite-fright-2021"]),
  film("spring", "Spring", 'Animasyon', 2019, 8, "CC BY",
    "Bir çoban kız ve köpeği, baharı getirmek için eski ruhlarla yüzleşir.",
    ["springopenmovie"]),
  film("coffee", "Coffee Run", 'Animasyon', 2020, 3, "CC BY",
    "Kahvenin gazıyla koşan bir kadın, anılarının içinden geçer.",
    ["coffee-run"]),
  film("wing", "Wing It!", 'Animasyon', 2023, 4, "CC BY",
    "Bir kedi ile bir köpek, derme çatma bir uzay aracını uçurmaya çalışır.",
    ["wing_it", "wing-it"]),
  film("agent", "Agent 327", 'Animasyon', 2017, 4, "CC BY-ND",
    "Hollandalı gizli ajan, bir berber dükkânında pusuya düşer.",
    ["agent327operationbarbershop"]),
  film("glass", "Glass Half", 'Animasyon', 2015, 3, "CC BY",
    "İki kişi bir sergide sanatın ne olduğu üzerine kavgaya tutuşur.",
    ["GlassHalf1080p"]),
  film("llama1", "Caminandes: Lama Draması", 'Animasyon', 2013, 2, "CC BY",
    "İnatçı bir lama yolun karşısına geçmeye çalışır.",
    ["Caminandes1LlamaDrama"]),
  film("llama2", "Caminandes: Büyük İkilem", 'Animasyon', 2013, 2, "CC BY",
    "Lama Koro ile çitin arkasındaki lezzetli otlar.",
    ["Caminandes2GranDillama"]),
  film("llama3", "Caminandes: Llamigos", 'Animasyon', 2016, 3, "CC BY",
    "Koro, bir penguenle yemiş kavgasına tutuşur.",
    ["CaminandesLlamigos"]),
  film("bunny", "Big Buck Bunny", 'Animasyon', 2008, 10, "CC BY",
    "İri ve sakin bir tavşan, kendisine sataşan üç kemirgenden hesap sorar.",
    ["BigBuckBunnyFULLHD60FPS", "BigBuckBunny_124", "BigBuckBunny_328"]),
  film("cosmos", "Cosmos Laundromat", 'Animasyon', 2015, 12, "CC BY",
    "Issız bir adadaki mutsuz bir koyun, tuhaf bir satıcıyla tanışır.",
    ["CosmosLaundromatFirstCycle"]),
  film("elephants", "Elephants Dream", 'Animasyon', 2006, 11, "CC BY",
    "İki adam, dev ve garip bir makinenin içinde dolaşır.",
    ["ElephantsDream"]),
  film("sita", "Sita Sings the Blues", 'Animasyon', 2008, 82, "CC0",
    "Ramayana destanı, caz şarkıları eşliğinde Sita'nın gözünden anlatılır.",
    ["Sita_Sings_the_Blues"]),
  film("rip", "RiP: A Remix Manifesto", 'Belgesel', 2008, 86, "CC BY-NC",
    "Remiks kültürü ve telif hakları üzerine bir belgesel.",
    ["rip_a_remix_manifesto"]),
  film("steal", "Steal This Film", 'Belgesel', 2006, 32, "Serbest dağıtım",
    "Dosya paylaşımı tartışmasını paylaşanların tarafından anlatan belgesel.",
    ["StealThisFilmPart1"]),
  film("camera", "Kameralı Adam", 'Belgesel', 1929, 65, "Kamu malı",
    "Dziga Vertov, bir şehrin gününü sinemanın bütün hünerleriyle kaydeder.",
    ["ElHombreConLaCamara", "ChelovekskinoapparatomManWithAMovieCamera"]),
  film("nanook", "Kuzeyli Nanook", 'Belgesel', 1922, 78, "Kamu malı",
    "Kuzey Kutbu'nda bir İnuit ailesinin yaşam mücadelesi.",
    ["NanookOfTheNorth-HD"]),
  film("moon", "Ay'a Seyahat", 'Klasik', 1902, 11, "Kamu malı",
    "Georges Méliès'nin gökbilimcileri Ay'a gönderdiği sinema klasiği.",
    ["ATripToTheMoon20Fps"]),
  film("voyage", "İmkânsız Yolculuk", 'Klasik', 1904, 20, "Kamu malı",
    "Méliès'nin kâşifleri bu kez Güneş'e doğru yola çıkar.",
    ["the-impossible-voyage-1904-directed-by-georges-melies", "The_Impossible_Voyage"]),
  film("train", "Büyük Tren Soygunu", 'Klasik', 1903, 12, "Kamu malı",
    "Western sinemasının öncülerinden: haydutlar bir treni soyar.",
    ["0053_Great_Train_Robbery_The"]),
  film("gertie", "Dinozor Gertie", 'Klasik', 1914, 14, "Kamu malı",
    "Winsor McCay'in çizdiği, sahibini dinleyen sevimli dinozor.",
    ["GertieTheDinosaur"]),
  film("caligari", "Dr. Caligari'nin Muayenehanesi", 'Klasik', 1920, 72, "Kamu malı",
    "Bir panayır göstericisi ve uyurgezeri üzerine Alman dışavurumcu klasiği.",
    ["thecabinetofdrcaligari"]),
  film("badluck", "Yedi Yıl Uğursuzluk", 'Klasik', 1921, 62, "Kamu malı",
    "Max Linder kırılan bir aynanın ardından talihsizlikten talihsizliğe koşar.",
    ["seven-years-bad-luck-1921-tmdb97995", "silent-seven-years-bad-luck"]),
  film("nosferatu", "Nosferatu", 'Klasik', 1922, 84, "Kamu malı",
    "F. W. Murnau'nun vampir hikâyesi; sessiz korku sinemasının temel taşlarından.",
    ["Nosferatu1922VHS"]),
  film("blossoms", "Kırık Çiçekler", 'Klasik', 1919, 89, "Kamu malı",
    "D. W. Griffith'ten Londra'nın yoksul mahallesinde hüzünlü bir hikâye.",
    ["Broken.Blossoms"]),
  film("laugh", "Son Adam", 'Klasik', 1924, 88, "Kamu malı",
    "Görevinden alınan yaşlı bir otel kapıcısının dünyası yıkılır.",
    ["the-last-laugh-restored-720p-hd"]),
  film("faust", "Faust", 'Klasik', 1926, 106, "Kamu malı",
    "Murnau'nun şeytanla anlaşan bilge efsanesi uyarlaması.",
    ["Faust1926_201706", "Faust1926_201808"]),
  film("earth", "Toprak", 'Klasik', 1930, 78, "Kamu malı",
    "Dovzhenko'nun bir Ukrayna köyünü anlatan şiirsel filmi.",
    ["earth_1930", "1930-earth"]),
];

export const filmKey = (f: Film) => 'film:' + f.id;
export const filmByKey = (key: string) => FILMS.find((f) => filmKey(f) === key);
export const cover = (f: Film) => 'https://archive.org/services/img/' + f.sources[0];
export const details = (f: Film) => f.year + ' · ' + f.minutes + ' dk · ' + f.license;

function labelFor(width: number, height: number) {
  if (width >= 3800) return '4K';
  if (width >= 2000) return '2K';
  if (width >= 1900) return '1080p';
  if (width >= 1200) return '720p';
  return height + 'p';
}

/** Filmin oynatılabilir sürümleri, büyükten küçüğe. Hiçbirine ulaşılamazsa boş liste. */
export async function qualities(f: Film): Promise<Quality[]> {
  const found: Quality[] = [];
  for (const source of f.sources) {
    try {
      const response = await fetch('https://archive.org/metadata/' + source);
      const meta = await response.json();
      for (const file of meta.files ?? []) {
        const name: string = file.name;
        const width = Number(file.width ?? 0);
        const height = Number(file.height ?? 0);
        if (!name.endsWith('.mp4') || !width) continue;
        const label = labelFor(width, height);
        // Aynı çözünürlükten tek seçenek yeter.
        if (found.some((item) => item.label === label)) continue;
        const path = name.split('/').map(encodeURIComponent).join('/');
        found.push({
          label,
          url: 'https://archive.org/download/' + source + '/' + path,
          width,
          size: Number(file.size ?? 0),
        });
      }
    } catch (error) {
      console.warn('kalite listesi alınamadı: ' + source, error);
    }
  }
  return found.sort((a, b) => b.width - a.width);
}
