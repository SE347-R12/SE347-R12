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
  { id: 'vn-fansipan', lat: 22.4, lon: 103.5, city: 'SA PA', country: 'Việt Nam', name: 'Đỉnh Fansipan · Hoàng Liên Sơn', landmarkId: 'mount-fuji' },
  { id: 'vn-halong', lat: 20.8, lon: 108.75, city: 'QUẢNG NINH', country: 'Việt Nam', name: 'Kỳ quan Vịnh Hạ Long', landmarkId: 'ha-long-karst' },
  { id: 'vn-nha-trang', lat: 12.25, lon: 109.35, city: 'NHA TRANG', country: 'Việt Nam', name: 'Tháp Trầm Hương · Khánh Hòa', landmarkId: 'lighthouse' },
  { id: 'vn-phu-quoc', lat: 9.6, lon: 103.6, city: 'PHÚ QUỐC', country: 'Việt Nam', name: 'Hải đăng Đảo Ngọc Phú Quốc', landmarkId: 'one-pillar' },
  { id: 'kh-angkor', lat: 13.41, lon: 103.86, city: 'SIEM REAP', country: 'Campuchia', name: 'Quần thể Đền Angkor Wat', landmarkId: 'angkor-wat' },
  { id: 'la-patuxai', lat: 17.97, lon: 102.61, city: 'VIÊNG CHĂN', country: 'Lào', name: 'Khải Hoàn Môn Patuxai', landmarkId: 'triumph-arch' },
  { id: 'mm-shwedagon', lat: 16.8, lon: 96.15, city: 'YANGON', country: 'Myanmar', name: 'Chùa Vàng Shwedagon', landmarkId: 'pagoda-multi' },
  { id: 'th-grand-palace', lat: 13.75, lon: 100.49, city: 'BANGKOK', country: 'Thái Lan', name: 'Hoàng Cung Grand Palace', landmarkId: 'turtle-tower' },
  { id: 'th-chiang-mai', lat: 18.8, lon: 98.92, city: 'CHIANG MAI', country: 'Thái Lan', name: 'Chùa Cổ Doi Suthep', landmarkId: 'pagoda-multi' },
  { id: 'my-petronas', lat: 3.16, lon: 101.71, city: 'KUALA LUMPUR', country: 'Malaysia', name: 'Tháp Đôi Petronas', landmarkId: 'petronas-towers' },
  { id: 'sg-marina-bay', lat: 1.28, lon: 103.86, city: 'SINGAPORE', country: 'Singapore', name: 'Tổ hợp Marina Bay Sands', landmarkId: 'marina-bay' },
  { id: 'id-borobudur', lat: -7.61, lon: 110.2, city: 'YOGYAKARTA', country: 'Indonesia', name: 'Đại Bảo Tháp Borobudur', landmarkId: 'mayan-pyramid' },
  { id: 'id-bali', lat: -8.62, lon: 115.09, city: 'BALI', country: 'Indonesia', name: 'Đền Biển Tanah Lot', landmarkId: 'torii-gate' },
  { id: 'ph-manila', lat: 14.59, lon: 120.97, city: 'MANILA', country: 'Philippines', name: 'Thành Cổ Intramuros', landmarkId: 'cathedral-spires' },

  // East Asia (12)
  { id: 'cn-great-wall', lat: 40.43, lon: 116.57, city: 'BẮC KINH', country: 'Trung Quốc', name: 'Vạn Lý Trường Thành', landmarkId: 'great-wall' },
  { id: 'cn-shanghai', lat: 31.24, lon: 121.5, city: 'THƯỢNG HẢI', country: 'Trung Quốc', name: 'Tháp Minh Châu Phương Đông', landmarkId: 'space-needle' },
  { id: 'hk-victoria', lat: 22.28, lon: 114.17, city: 'HỒNG KÔNG', country: 'Trung Quốc', name: 'Tháp Cảng Victoria', landmarkId: 'landmark-81' },
  { id: 'cn-guilin', lat: 25.27, lon: 110.29, city: 'QUẾ LÂM', country: 'Trung Quốc', name: 'Núi Đá Vôi Quế Lâm', landmarkId: 'ha-long-karst' },
  { id: 'cn-xian', lat: 34.22, lon: 108.96, city: 'TÂY AN', country: 'Trung Quốc', name: 'Tháp Đại Nhạn Tây An', landmarkId: 'pagoda-multi' },
  { id: 'cn-chengdu', lat: 30.67, lon: 104.06, city: 'THÀNH ĐÔ', country: 'Trung Quốc', name: 'Cố Đô Đô Giang Yển', landmarkId: 'one-pillar' },
  { id: 'tw-taipei101', lat: 25.03, lon: 121.56, city: 'ĐÀI BẮC', country: 'Đài Loan', name: 'Tháp Chọc Trời Taipei 101', landmarkId: 'taipei-101' },
  { id: 'jp-kyoto', lat: 34.8, lon: 135.2, city: 'KYOTO', country: 'Nhật Bản', name: 'Cổng Torii Đỏ Kyoto', landmarkId: 'torii-gate' },
  { id: 'jp-sapporo', lat: 43.06, lon: 141.35, city: 'SAPPORO', country: 'Nhật Bản', name: 'Tháp Truyền Hình Sapporo', landmarkId: 'tokyo-tower' },
  { id: 'jp-okinawa', lat: 26.21, lon: 127.68, city: 'OKINAWA', country: 'Nhật Bản', name: 'Thành Cổ Shuri Okinawa', landmarkId: 'great-wall' },
  { id: 'kr-jeju', lat: 33.46, lon: 126.94, city: 'JEJU', country: 'Hàn Quốc', name: 'Hải Đăng Đảo Jeju', landmarkId: 'lighthouse' },
  { id: 'mn-ulaanbaatar', lat: 47.81, lon: 107.53, city: 'ULAANBAATAR', country: 'Mông Cổ', name: 'Tượng Đài Thành Cát Tư Hãn', landmarkId: 'triumph-arch' },

  // South & Central Asia (9)
  { id: 'in-taj-mahal', lat: 27.17, lon: 78.04, city: 'AGRA', country: 'Ấn Độ', name: 'Đền Taj Mahal Cẩm Thạch', landmarkId: 'taj-mahal' },
  { id: 'in-mumbai', lat: 18.92, lon: 72.83, city: 'MUMBAI', country: 'Ấn Độ', name: 'Cổng Ấn Độ Mumbai', landmarkId: 'triumph-arch' },
  { id: 'in-chennai', lat: 12.62, lon: 80.19, city: 'TAMIL NADU', country: 'Ấn Độ', name: 'Đền Đá Mahabalipuram', landmarkId: 'angkor-wat' },
  { id: 'lk-sigiriya', lat: 7.95, lon: 80.76, city: 'DAMBULLA', country: 'Sri Lanka', name: 'Pháo Đài Đá Sư Tử Sigiriya', landmarkId: 'uluru-rock' },
  { id: 'np-everest', lat: 27.99, lon: 86.92, city: 'HIMALAYA', country: 'Nepal', name: 'Đỉnh Núi Everest', landmarkId: 'mount-fuji' },
  { id: 'cn-lhasa', lat: 29.65, lon: 91.12, city: 'LHASA', country: 'Tây Tạng', name: 'Cung Điện Potala', landmarkId: 'great-wall' },
  { id: 'uz-samarkand', lat: 39.65, lon: 66.97, city: 'SAMARKAND', country: 'Uzbekistan', name: 'Quảng Trường Cổ Registan', landmarkId: 'taj-mahal' },
  { id: 'kz-astana', lat: 51.13, lon: 71.43, city: 'ASTANA', country: 'Kazakhstan', name: 'Tháp Baiterek', landmarkId: 'namsan-tower' },
  { id: 'pk-lahore', lat: 31.58, lon: 74.31, city: 'LAHORE', country: 'Pakistan', name: 'Pháo Đài Cổ Lahore', landmarkId: 'triumph-arch' },

  // Middle East (8)
  { id: 'ae-burj', lat: 25.2, lon: 55.27, city: 'DUBAI', country: 'UAE', name: 'Tháp Burj Khalifa', landmarkId: 'burj-khalifa' },
  { id: 'om-muscat', lat: 23.61, lon: 58.59, city: 'MUSCAT', country: 'Oman', name: 'Pháo Đài Biển Al Jalali', landmarkId: 'great-wall' },
  { id: 'jo-petra', lat: 30.33, lon: 35.44, city: "MA'AN", country: 'Jordan', name: 'Thành Phố Đá Đỏ Petra', landmarkId: 'uluru-rock' },
  { id: 'tr-istanbul', lat: 41.01, lon: 28.98, city: 'ISTANBUL', country: 'Thổ Nhĩ Kỳ', name: 'Thánh Đường Hagia Sophia', landmarkId: 'hagia-sophia' },
  { id: 'tr-cappadocia', lat: 38.64, lon: 34.83, city: 'CAPPADOCIA', country: 'Thổ Nhĩ Kỳ', name: 'Thung Lũng Đá Cappadocia', landmarkId: 'ha-long-karst' },
  { id: 'ir-isfahan', lat: 32.66, lon: 51.68, city: 'ISFAHAN', country: 'Iran', name: 'Quảng Trường Naqsh-e Jahan', landmarkId: 'taj-mahal' },
  { id: 'sa-riyadh', lat: 24.71, lon: 46.67, city: 'RIYADH', country: 'Ả Rập Xê Út', name: 'Tháp Kingdom Centre', landmarkId: 'petronas-towers' },
  { id: 'iq-babylon', lat: 32.54, lon: 44.42, city: 'BABIL', country: 'Iraq', name: 'Cổng Cổ Ishtar Babylon', landmarkId: 'triumph-arch' },

  // Europe (18)
  { id: 'gb-london', lat: 51.51, lon: -0.13, city: 'LONDON', country: 'Anh', name: 'Tháp Đồng Hồ Big Ben', landmarkId: 'big-ben' },
  { id: 'gb-edinburgh', lat: 55.95, lon: -3.2, city: 'EDINBURGH', country: 'Scotland', name: 'Lâu Đài Đá Edinburgh', landmarkId: 'great-wall' },
  { id: 'ie-dublin', lat: 53.01, lon: -6.33, city: 'WICKLOW', country: 'Ireland', name: 'Vòng Đá Cổ Celtic', landmarkId: 'stonehenge' },
  { id: 'es-barcelona', lat: 41.4, lon: 2.17, city: 'BARCELONA', country: 'Tây Ban Nha', name: 'Vương Cung Thánh Đường Sagrada Família', landmarkId: 'cathedral-spires' },
  { id: 'pt-lisbon', lat: 38.69, lon: -9.21, city: 'LISBON', country: 'Bồ Đào Nha', name: 'Tháp Hải Đăng Belém', landmarkId: 'lighthouse' },
  { id: 'nl-amsterdam', lat: 52.35, lon: 4.9, city: 'KINDERDIJK', country: 'Hà Lan', name: 'Cối Xay Gió Cổ Hà Lan', landmarkId: 'windmill' },
  { id: 'ch-cern', lat: 46.2, lon: 6.14, city: 'GENEVA', country: 'Thụy Sĩ', name: 'Vòm & Vòng Máy Gia Tốc CERN', landmarkId: 'cern-ring' },
  { id: 'de-berlin', lat: 52.52, lon: 13.38, city: 'BERLIN', country: 'Đức', name: 'Cổng Thành Brandenburg', landmarkId: 'triumph-arch' },
  { id: 'de-bavaria', lat: 47.56, lon: 10.75, city: 'BAVARIA', country: 'Đức', name: 'Lâu Đài Neuschwanstein', landmarkId: 'cathedral-spires' },
  { id: 'it-rome', lat: 41.89, lon: 12.49, city: 'ROME', country: 'Ý', name: 'Đấu Trường La Mã Colosseum', landmarkId: 'colosseum' },
  { id: 'gr-athens', lat: 37.97, lon: 23.73, city: 'ATHENS', country: 'Hy Lạp', name: 'Đền Parthenon Acropolis', landmarkId: 'parthenon' },
  { id: 'pl-warsaw', lat: 52.23, lon: 21.01, city: 'WARSAW', country: 'Ba Lan', name: 'Tháp Cung Văn Hóa Warsaw', landmarkId: 'landmark-81' },
  { id: 'hu-budapest', lat: 47.51, lon: 19.05, city: 'BUDAPEST', country: 'Hungary', name: 'Tòa Quốc Hội Bên Sông Danube', landmarkId: 'parthenon' },
  { id: 'ru-moscow', lat: 55.75, lon: 37.62, city: 'MOSCOW', country: 'Nga', name: 'Nhà Thờ Thánh Basil', landmarkId: 'st-basil' },
  { id: 'ru-st-petersburg', lat: 59.94, lon: 30.31, city: 'ST. PETERSBURG', country: 'Nga', name: 'Khải Hoàn Môn Hermitage', landmarkId: 'triumph-arch' },
  { id: 'no-oslo', lat: 59.91, lon: 10.75, city: 'OSLO', country: 'Na Uy', name: 'Nhà Hát Nhạc Kịch Oslo', landmarkId: 'sydney-opera' },
  { id: 'is-reykjavik', lat: 64.14, lon: -21.93, city: 'REYKJAVIK', country: 'Iceland', name: 'Nhà Thờ Bắc Cực Hallgrímskirkja', landmarkId: 'cathedral-spires' },
  { id: 'ru-vladivostok', lat: 43.11, lon: 131.88, city: 'VLADIVOSTOK', country: 'Nga', name: 'Cầu Dây Văng Vịnh Vàng', landmarkId: 'golden-gate' },

  // Africa (9)
  { id: 'eg-luxor', lat: 25.72, lon: 32.66, city: 'LUXOR', country: 'Ai Cập', name: 'Quần Thể Đền Karnak', landmarkId: 'parthenon' },
  { id: 'ma-marrakech', lat: 31.62, lon: -7.99, city: 'MARRAKECH', country: 'Ma-rốc', name: 'Tháp Cổ Koutoubia', landmarkId: 'lighthouse' },
  { id: 'et-lalibela', lat: 12.03, lon: 39.04, city: 'LALIBELA', country: 'Ethiopia', name: 'Nhà Thờ Đục Đá Lalibela', landmarkId: 'mayan-pyramid' },
  { id: 'tz-kilimanjaro', lat: -3.07, lon: 37.35, city: 'KILIMANJARO', country: 'Tanzania', name: 'Đỉnh Núi Tuyết Kilimanjaro', landmarkId: 'mount-fuji' },
  { id: 'zm-victoria-falls', lat: -17.92, lon: 25.86, city: 'LIVINGSTONE', country: 'Zambia', name: 'Thác Hùng Vĩ Victoria', landmarkId: 'ha-long-karst' },
  { id: 'sn-dakar', lat: 14.72, lon: -17.49, city: 'DAKAR', country: 'Senegal', name: 'Tượng Đài Phục Hưng Châu Phi', landmarkId: 'christ-redeemer' },
  { id: 'za-capetown', lat: -33.96, lon: 18.41, city: 'CAPE TOWN', country: 'Nam Phi', name: 'Núi Bàn & Mũi Hảo Vọng', landmarkId: 'uluru-rock' },
  { id: 'mg-baobab', lat: -20.25, lon: 44.42, city: 'MORONDAVA', country: 'Madagascar', name: 'Đại Lộ Cây Baobab Cổ Thụ', landmarkId: 'one-pillar' },
  { id: 'gh-accra', lat: 5.55, lon: -0.19, city: 'ACCRA', country: 'Ghana', name: 'Khải Hoàn Môn Sao Đen', landmarkId: 'triumph-arch' },

  // North & Central America (10)
  { id: 'ca-toronto', lat: 43.64, lon: -79.39, city: 'TORONTO', country: 'Canada', name: 'Tháp Viễn Thông CN Tower', landmarkId: 'space-needle' },
  { id: 'ca-quebec', lat: 46.81, lon: -71.21, city: 'QUEBEC', country: 'Canada', name: 'Lâu Đài Cổ Frontenac', landmarkId: 'cathedral-spires' },
  { id: 'ca-banff', lat: 51.18, lon: -115.57, city: 'ALBERTA', country: 'Canada', name: 'Đỉnh Tuyết Núi Đá Banff', landmarkId: 'mount-fuji' },
  { id: 'us-seattle', lat: 47.62, lon: -122.35, city: 'SEATTLE', country: 'Hoa Kỳ', name: 'Tháp Đĩa Bay Space Needle', landmarkId: 'space-needle' },
  { id: 'us-dc', lat: 38.89, lon: -77.05, city: 'WASHINGTON D.C.', country: 'Hoa Kỳ', name: 'Đài Tưởng Niệm Lincoln', landmarkId: 'parthenon' },
  { id: 'us-st-louis', lat: 38.62, lon: -90.18, city: 'ST. LOUIS', country: 'Hoa Kỳ', name: 'Cổng Vòm Gateway Arch', landmarkId: 'arch-bridge' },
  { id: 'us-grand-canyon', lat: 36.1, lon: -112.11, city: 'ARIZONA', country: 'Hoa Kỳ', name: 'Hẻm Núi Grand Canyon', landmarkId: 'uluru-rock' },
  { id: 'us-hawaii', lat: 19.82, lon: -155.47, city: 'HAWAII', country: 'Hoa Kỳ', name: 'Đài Thiên Văn Mauna Kea', landmarkId: 'observatory-dome' },
  { id: 'mx-chichen', lat: 20.68, lon: -88.57, city: 'YUCATÁN', country: 'Mexico', name: 'Kim Tự Tháp Cổ Chichen Itza', landmarkId: 'mayan-pyramid' },
  { id: 'pa-panama', lat: 9.08, lon: -79.68, city: 'PANAMA CITY', country: 'Panama', name: 'Cầu Đô Đốc Kênh Đào Panama', landmarkId: 'golden-bridge' },

  // South America (5)
  { id: 'pe-machu', lat: -13.16, lon: -72.54, city: 'CUSCO', country: 'Peru', name: 'Thành Cổ Inca Machu Picchu', landmarkId: 'mayan-pyramid' },
  { id: 'cl-atacama', lat: -23.02, lon: -67.75, city: 'ATACAMA', country: 'Chile', name: 'Đài Vô Tuyến Vũ Trụ ALMA', landmarkId: 'observatory-dome' },
  { id: 'cl-easter', lat: -27.12, lon: -109.28, city: 'ĐẢO PHỤC SINH', country: 'Chile', name: 'Tượng Đá Cổ Moai', landmarkId: 'moai-statue' },
  { id: 'ar-buenos-aires', lat: -34.6, lon: -58.38, city: 'BUENOS AIRES', country: 'Argentina', name: 'Tháp Obelisco Độc Lập', landmarkId: 'landmark-81' },
  { id: 'co-bogota', lat: 4.6, lon: -74.08, city: 'BOGOTÁ', country: 'Colombia', name: 'Thánh Đường Đỉnh Monserrate', landmarkId: 'cathedral-spires' },

  // Oceania & Polar (3)
  { id: 'au-uluru', lat: -25.34, lon: 131.04, city: 'ALICE SPRINGS', country: 'Úc', name: 'Khối Sa Thạch Đỏ Uluru', landmarkId: 'uluru-rock' },
  { id: 'nz-auckland', lat: -36.85, lon: 174.76, city: 'AUCKLAND', country: 'New Zealand', name: 'Tháp Trời Sky Tower', landmarkId: 'namsan-tower' },
  { id: 'no-svalbard', lat: 78.24, lon: 15.49, city: 'SVALBARD', country: 'Bắc Cực', name: 'Hầm Hạt Giống Toàn Cầu Svalbard', landmarkId: 'observatory-dome' },
];
