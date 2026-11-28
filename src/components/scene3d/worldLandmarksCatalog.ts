import type { LandmarkId } from './globeLandmarks';

export interface WorldLandmarkItem {
  id: string;
  lat: number;
  lon: number;
  city: string;
  country: string;
  name: string;
  landmarkId: LandmarkId;
}

export const WORLD_LANDMARKS_CATALOG: WorldLandmarkItem[] = [
  // Vietnam & Southeast Asia (14)
  { id: 'vn-fansipan', lat: 22.4, lon: 103.5, city: 'SA PA', country: 'Vietnam', name: 'Mount Fansipan · Hoang Lien Son', landmarkId: 'mount-fuji' },
  { id: 'vn-halong', lat: 20.8, lon: 108.75, city: 'QUANG NINH', country: 'Vietnam', name: 'Ha Long Bay Limestone Karsts', landmarkId: 'ha-long-karst' },
  { id: 'vn-nha-trang', lat: 12.25, lon: 109.35, city: 'NHA TRANG', country: 'Vietnam', name: 'Tram Huong Coastal Beacon', landmarkId: 'lighthouse' },
  { id: 'vn-phu-quoc', lat: 9.6, lon: 103.6, city: 'PHU QUOC', country: 'Vietnam', name: 'One Pillar Lotus Pavilion', landmarkId: 'one-pillar' },
  { id: 'kh-angkor', lat: 13.41, lon: 103.86, city: 'SIEM REAP', country: 'Cambodia', name: 'Angkor Wat Temple Complex', landmarkId: 'angkor-wat' },
  { id: 'la-patuxai', lat: 17.97, lon: 102.61, city: 'VIENTIANE', country: 'Laos', name: 'Patuxai Victory Monument', landmarkId: 'triumph-arch' },
  { id: 'mm-shwedagon', lat: 16.8, lon: 96.15, city: 'YANGON', country: 'Myanmar', name: 'Shwedagon Golden Pagoda', landmarkId: 'pagoda-multi' },
  { id: 'th-grand-palace', lat: 13.75, lon: 100.49, city: 'BANGKOK', country: 'Thailand', name: 'Grand Palace Royal Compound', landmarkId: 'turtle-tower' },
  { id: 'th-chiang-mai', lat: 18.8, lon: 98.92, city: 'CHIANG MAI', country: 'Thailand', name: 'Wat Phra That Doi Suthep', landmarkId: 'pagoda-multi' },
  { id: 'my-petronas', lat: 3.16, lon: 101.71, city: 'KUALA LUMPUR', country: 'Malaysia', name: 'Petronas Twin Towers', landmarkId: 'petronas-towers' },
  { id: 'sg-marina-bay', lat: 1.28, lon: 103.86, city: 'SINGAPORE', country: 'Singapore', name: 'Marina Bay Sands', landmarkId: 'marina-bay' },
  { id: 'id-borobudur', lat: -7.61, lon: 110.2, city: 'YOGYAKARTA', country: 'Indonesia', name: 'Borobudur Great Stupa', landmarkId: 'mayan-pyramid' },
  { id: 'id-bali', lat: -8.62, lon: 115.09, city: 'BALI', country: 'Indonesia', name: 'Tanah Lot Sea Temple', landmarkId: 'torii-gate' },
  { id: 'ph-manila', lat: 14.59, lon: 120.97, city: 'MANILA', country: 'Philippines', name: 'Historic Intramuros Citadel', landmarkId: 'cathedral-spires' },

  // East Asia (12)
  { id: 'cn-great-wall', lat: 40.43, lon: 116.57, city: 'BEIJING', country: 'China', name: 'Great Wall of China', landmarkId: 'great-wall' },
  { id: 'cn-shanghai', lat: 31.24, lon: 121.5, city: 'SHANGHAI', country: 'China', name: 'Oriental Pearl Tower', landmarkId: 'space-needle' },
  { id: 'hk-victoria', lat: 22.28, lon: 114.17, city: 'HONG KONG', country: 'China', name: 'Victoria Harbour Skyline', landmarkId: 'landmark-81' },
  { id: 'cn-guilin', lat: 25.27, lon: 110.29, city: 'GUILIN', country: 'China', name: 'Guilin Karst Peaks', landmarkId: 'ha-long-karst' },
  { id: 'cn-xian', lat: 34.22, lon: 108.96, city: "XI'AN", country: 'China', name: 'Giant Wild Goose Pagoda', landmarkId: 'pagoda-multi' },
  { id: 'cn-chengdu', lat: 30.67, lon: 104.06, city: 'CHENGDU', country: 'China', name: 'Dujiangyan Historic Pavilion', landmarkId: 'one-pillar' },
  { id: 'tw-taipei101', lat: 25.03, lon: 121.56, city: 'TAIPEI', country: 'Taiwan', name: 'Taipei 101 Skyscraper', landmarkId: 'taipei-101' },
  { id: 'jp-kyoto', lat: 34.8, lon: 135.2, city: 'KYOTO', country: 'Japan', name: 'Fushimi Inari Vermilion Torii', landmarkId: 'torii-gate' },
  { id: 'jp-sapporo', lat: 43.06, lon: 141.35, city: 'SAPPORO', country: 'Japan', name: 'Sapporo TV Tower', landmarkId: 'tokyo-tower' },
  { id: 'jp-okinawa', lat: 26.21, lon: 127.68, city: 'OKINAWA', country: 'Japan', name: 'Shuri Royal Castle', landmarkId: 'great-wall' },
  { id: 'kr-jeju', lat: 33.46, lon: 126.94, city: 'JEJU', country: 'South Korea', name: 'Jeju Island Lighthouse', landmarkId: 'lighthouse' },
  { id: 'mn-ulaanbaatar', lat: 47.81, lon: 107.53, city: 'ULAANBAATAR', country: 'Mongolia', name: 'Genghis Khan Memorial Complex', landmarkId: 'triumph-arch' },

  // South & Central Asia (9)
  { id: 'in-taj-mahal', lat: 27.17, lon: 78.04, city: 'AGRA', country: 'India', name: 'Taj Mahal Mausoleum', landmarkId: 'taj-mahal' },
  { id: 'in-mumbai', lat: 18.92, lon: 72.83, city: 'MUMBAI', country: 'India', name: 'Gateway of India', landmarkId: 'triumph-arch' },
  { id: 'in-chennai', lat: 12.62, lon: 80.19, city: 'TAMIL NADU', country: 'India', name: 'Shore Temple Mahabalipuram', landmarkId: 'angkor-wat' },
  { id: 'lk-sigiriya', lat: 7.95, lon: 80.76, city: 'DAMBULLA', country: 'Sri Lanka', name: 'Sigiriya Lion Rock Citadel', landmarkId: 'uluru-rock' },
  { id: 'np-everest', lat: 27.99, lon: 86.92, city: 'HIMALAYAS', country: 'Nepal', name: 'Mount Everest Summit', landmarkId: 'mount-fuji' },
  { id: 'cn-lhasa', lat: 29.65, lon: 91.12, city: 'LHASA', country: 'Tibet', name: 'Potala Palace', landmarkId: 'great-wall' },
  { id: 'uz-samarkand', lat: 39.65, lon: 66.97, city: 'SAMARKAND', country: 'Uzbekistan', name: 'Registan Square Ensemble', landmarkId: 'taj-mahal' },
  { id: 'kz-astana', lat: 51.13, lon: 71.43, city: 'ASTANA', country: 'Kazakhstan', name: 'Baiterek Monument', landmarkId: 'namsan-tower' },
  { id: 'pk-lahore', lat: 31.58, lon: 74.31, city: 'LAHORE', country: 'Pakistan', name: 'Alamgiri Gate · Lahore Fort', landmarkId: 'triumph-arch' },

  // Middle East (8)
  { id: 'ae-burj', lat: 25.2, lon: 55.27, city: 'DUBAI', country: 'UAE', name: 'Burj Khalifa Spire', landmarkId: 'burj-khalifa' },
  { id: 'om-muscat', lat: 23.61, lon: 58.59, city: 'MUSCAT', country: 'Oman', name: 'Al Jalali Harbor Fortress', landmarkId: 'great-wall' },
  { id: 'jo-petra', lat: 30.33, lon: 35.44, city: "MA'AN", country: 'Jordan', name: 'Rose-Red City of Petra', landmarkId: 'uluru-rock' },
  { id: 'tr-istanbul', lat: 41.01, lon: 28.98, city: 'ISTANBUL', country: 'Turkey', name: 'Hagia Sophia Grand Dome', landmarkId: 'hagia-sophia' },
  { id: 'tr-cappadocia', lat: 38.64, lon: 34.83, city: 'CAPPADOCIA', country: 'Turkey', name: 'Cappadocia Rock Formations', landmarkId: 'ha-long-karst' },
  { id: 'ir-isfahan', lat: 32.66, lon: 51.68, city: 'ISFAHAN', country: 'Iran', name: 'Naqsh-e Jahan Square', landmarkId: 'taj-mahal' },
  { id: 'sa-riyadh', lat: 24.71, lon: 46.67, city: 'RIYADH', country: 'Saudi Arabia', name: 'Kingdom Centre Tower', landmarkId: 'petronas-towers' },
  { id: 'iq-babylon', lat: 32.54, lon: 44.42, city: 'BABIL', country: 'Iraq', name: 'Ancient Ishtar Gate', landmarkId: 'triumph-arch' },

  // Europe (18)
  { id: 'gb-london', lat: 51.51, lon: -0.13, city: 'LONDON', country: 'UK', name: 'Elizabeth Tower · Big Ben', landmarkId: 'big-ben' },
  { id: 'gb-edinburgh', lat: 55.95, lon: -3.2, city: 'EDINBURGH', country: 'Scotland', name: 'Edinburgh Castle Rock', landmarkId: 'great-wall' },
  { id: 'ie-dublin', lat: 53.01, lon: -6.33, city: 'WICKLOW', country: 'Ireland', name: 'Ancient Celtic Stone Circle', landmarkId: 'stonehenge' },
  { id: 'es-barcelona', lat: 41.4, lon: 2.17, city: 'BARCELONA', country: 'Spain', name: 'Sagrada Familia Basilica', landmarkId: 'cathedral-spires' },
  { id: 'pt-lisbon', lat: 38.69, lon: -9.21, city: 'LISBON', country: 'Portugal', name: 'Belém Tower Beacon', landmarkId: 'lighthouse' },
  { id: 'nl-amsterdam', lat: 52.35, lon: 4.9, city: 'KINDERDIJK', country: 'Netherlands', name: 'Historic Dutch Windmills', landmarkId: 'windmill' },
  { id: 'ch-cern', lat: 46.2, lon: 6.14, city: 'GENEVA', country: 'Switzerland', name: 'CERN Globe & Particle Ring', landmarkId: 'cern-ring' },
  { id: 'de-berlin', lat: 52.52, lon: 13.38, city: 'BERLIN', country: 'Germany', name: 'Brandenburg Gate', landmarkId: 'triumph-arch' },
  { id: 'de-bavaria', lat: 47.56, lon: 10.75, city: 'BAVARIA', country: 'Germany', name: 'Neuschwanstein Castle', landmarkId: 'cathedral-spires' },
  { id: 'it-rome', lat: 41.89, lon: 12.49, city: 'ROME', country: 'Italy', name: 'Roman Colosseum Amphitheatre', landmarkId: 'colosseum' },
  { id: 'gr-athens', lat: 37.97, lon: 23.73, city: 'ATHENS', country: 'Greece', name: 'Parthenon · Acropolis', landmarkId: 'parthenon' },
  { id: 'pl-warsaw', lat: 52.23, lon: 21.01, city: 'WARSAW', country: 'Poland', name: 'Palace of Culture Tower', landmarkId: 'landmark-81' },
  { id: 'hu-budapest', lat: 47.51, lon: 19.05, city: 'BUDAPEST', country: 'Hungary', name: 'Hungarian Parliament Building', landmarkId: 'parthenon' },
  { id: 'ru-moscow', lat: 55.75, lon: 37.62, city: 'MOSCOW', country: 'Russia', name: "St. Basil's Cathedral", landmarkId: 'st-basil' },
  { id: 'ru-st-petersburg', lat: 59.94, lon: 30.31, city: 'ST. PETERSBURG', country: 'Russia', name: 'Hermitage General Staff Arch', landmarkId: 'triumph-arch' },
  { id: 'no-oslo', lat: 59.91, lon: 10.75, city: 'OSLO', country: 'Norway', name: 'Oslo Opera House', landmarkId: 'sydney-opera' },
  { id: 'is-reykjavik', lat: 64.14, lon: -21.93, city: 'REYKJAVIK', country: 'Iceland', name: 'Hallgrímskirkja Church', landmarkId: 'cathedral-spires' },
  { id: 'ru-vladivostok', lat: 43.11, lon: 131.88, city: 'VLADIVOSTOK', country: 'Russia', name: 'Golden Horn Cable Bridge', landmarkId: 'golden-gate' },

  // Africa (9)
  { id: 'eg-luxor', lat: 25.72, lon: 32.66, city: 'LUXOR', country: 'Egypt', name: 'Karnak Temple Colonnade', landmarkId: 'parthenon' },
  { id: 'ma-marrakech', lat: 31.62, lon: -7.99, city: 'MARRAKECH', country: 'Morocco', name: 'Koutoubia Minaret Tower', landmarkId: 'lighthouse' },
  { id: 'et-lalibela', lat: 12.03, lon: 39.04, city: 'LALIBELA', country: 'Ethiopia', name: 'Rock-Hewn Churches of Lalibela', landmarkId: 'mayan-pyramid' },
  { id: 'tz-kilimanjaro', lat: -3.07, lon: 37.35, city: 'KILIMANJARO', country: 'Tanzania', name: 'Mount Kilimanjaro Summit', landmarkId: 'mount-fuji' },
  { id: 'zm-victoria-falls', lat: -17.92, lon: 25.86, city: 'LIVINGSTONE', country: 'Zambia', name: 'Victoria Falls Gorge', landmarkId: 'ha-long-karst' },
  { id: 'sn-dakar', lat: 14.72, lon: -17.49, city: 'DAKAR', country: 'Senegal', name: 'African Renaissance Monument', landmarkId: 'christ-redeemer' },
  { id: 'za-capetown', lat: -33.96, lon: 18.41, city: 'CAPE TOWN', country: 'South Africa', name: 'Table Mountain & Cape of Good Hope', landmarkId: 'uluru-rock' },
  { id: 'mg-baobab', lat: -20.25, lon: 44.42, city: 'MORONDAVA', country: 'Madagascar', name: 'Avenue of the Baobabs', landmarkId: 'one-pillar' },
  { id: 'gh-accra', lat: 5.55, lon: -0.19, city: 'ACCRA', country: 'Ghana', name: 'Black Star Independence Arch', landmarkId: 'triumph-arch' },

  // North & Central America (10)
  { id: 'ca-toronto', lat: 43.64, lon: -79.39, city: 'TORONTO', country: 'Canada', name: 'CN Tower Spire', landmarkId: 'space-needle' },
  { id: 'ca-quebec', lat: 46.81, lon: -71.21, city: 'QUEBEC CITY', country: 'Canada', name: 'Château Frontenac', landmarkId: 'cathedral-spires' },
  { id: 'ca-banff', lat: 51.18, lon: -115.57, city: 'ALBERTA', country: 'Canada', name: 'Canadian Rockies · Banff Peak', landmarkId: 'mount-fuji' },
  { id: 'us-seattle', lat: 47.62, lon: -122.35, city: 'SEATTLE', country: 'USA', name: 'Space Needle Observation Deck', landmarkId: 'space-needle' },
  { id: 'us-dc', lat: 38.89, lon: -77.05, city: 'WASHINGTON D.C.', country: 'USA', name: 'Lincoln Memorial Sanctuary', landmarkId: 'parthenon' },
  { id: 'us-st-louis', lat: 38.62, lon: -90.18, city: 'ST. LOUIS', country: 'USA', name: 'Gateway Arch Memorial', landmarkId: 'arch-bridge' },
  { id: 'us-grand-canyon', lat: 36.1, lon: -112.11, city: 'ARIZONA', country: 'USA', name: 'Grand Canyon Red Rock Butte', landmarkId: 'uluru-rock' },
  { id: 'us-hawaii', lat: 19.82, lon: -155.47, city: 'HAWAII', country: 'USA', name: 'Mauna Kea Astronomical Observatory', landmarkId: 'observatory-dome' },
  { id: 'mx-chichen', lat: 20.68, lon: -88.57, city: 'YUCATÁN', country: 'Mexico', name: 'Chichen Itza Pyramid', landmarkId: 'mayan-pyramid' },
  { id: 'pa-panama', lat: 9.08, lon: -79.68, city: 'PANAMA CITY', country: 'Panama', name: 'Bridge of the Americas', landmarkId: 'golden-bridge' },

  // South America (5)
  { id: 'pe-machu', lat: -13.16, lon: -72.54, city: 'CUSCO', country: 'Peru', name: 'Machu Picchu Inca Citadel', landmarkId: 'mayan-pyramid' },
  { id: 'cl-atacama', lat: -23.02, lon: -67.75, city: 'ATACAMA', country: 'Chile', name: 'ALMA Radio Observatory', landmarkId: 'observatory-dome' },
  { id: 'cl-easter', lat: -27.12, lon: -109.28, city: 'EASTER ISLAND', country: 'Chile', name: 'Ancient Moai Monoliths', landmarkId: 'moai-statue' },
  { id: 'ar-buenos-aires', lat: -34.6, lon: -58.38, city: 'BUENOS AIRES', country: 'Argentina', name: 'Obelisco de Buenos Aires', landmarkId: 'landmark-81' },
  { id: 'co-bogota', lat: 4.6, lon: -74.08, city: 'BOGOTÁ', country: 'Colombia', name: 'Monserrate Sanctuary', landmarkId: 'cathedral-spires' },

  // Oceania & Polar (3)
  { id: 'au-uluru', lat: -25.34, lon: 131.04, city: 'ALICE SPRINGS', country: 'Australia', name: 'Uluru Sandstone Monolith', landmarkId: 'uluru-rock' },
  { id: 'nz-auckland', lat: -36.85, lon: 174.76, city: 'AUCKLAND', country: 'New Zealand', name: 'Auckland Sky Tower', landmarkId: 'namsan-tower' },
  { id: 'no-svalbard', lat: 78.24, lon: 15.49, city: 'SVALBARD', country: 'Arctic Circle', name: 'Svalbard Global Seed Vault', landmarkId: 'observatory-dome' },
];
