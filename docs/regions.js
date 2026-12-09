(() => {
  const VIETNAM_LOCATIONS = [
    { "name": "Hà Nội", "lat": 21.0285, "lon": 105.8542, "region": 1, "isIsland": false },
    { "name": "TP. Hồ Chí Minh", "lat": 10.7769, "lon": 106.7009, "region": 1, "isIsland": false },
    { "name": "Hải Phòng", "lat": 20.8449, "lon": 106.6881, "region": 1, "isIsland": false },
    { "name": "Đà Nẵng", "lat": 16.0544, "lon": 108.2022, "region": 1, "isIsland": false },
    { "name": "Quảng Ninh", "lat": 20.9599, "lon": 107.0425, "region": 1, "isIsland": false },
    { "name": "Hải Dương", "lat": 20.9373, "lon": 106.3146, "region": 1, "isIsland": false },
    { "name": "Hưng Yên", "lat": 20.6464, "lon": 106.0511, "region": 1, "isIsland": false },
    { "name": "Vĩnh Phúc", "lat": 21.3089, "lon": 105.6049, "region": 1, "isIsland": false },
    { "name": "Bắc Ninh", "lat": 21.1861, "lon": 106.0763, "region": 1, "isIsland": false },
    { "name": "Bình Dương", "lat": 10.9804, "lon": 106.6519, "region": 1, "isIsland": false },
    { "name": "Đồng Nai", "lat": 10.9574, "lon": 106.8427, "region": 1, "isIsland": false },
    { "name": "Long An", "lat": 10.5330, "lon": 106.4167, "region": 1, "isIsland": false },
    { "name": "Tây Ninh", "lat": 11.3100, "lon": 106.0983, "region": 1, "isIsland": false },
    { "name": "Bến Tre", "lat": 10.2434, "lon": 106.3756, "region": 1, "isIsland": false },
    { "name": "Đồng Tháp", "lat": 10.4603, "lon": 105.6328, "region": 1, "isIsland": false },
    { "name": "Kiên Giang", "lat": 10.0125, "lon": 105.0809, "region": 1, "isIsland": false },

    { "name": "Hà Giang", "lat": 22.8233, "lon": 104.9836, "region": 2, "isIsland": false },
    { "name": "Cao Bằng", "lat": 22.6657, "lon": 106.2579, "region": 2, "isIsland": false },
    { "name": "Lào Cai", "lat": 22.4856, "lon": 103.9707, "region": 2, "isIsland": false },
    { "name": "Lai Châu", "lat": 22.3964, "lon": 103.4582, "region": 2, "isIsland": false },
    { "name": "Điện Biên", "lat": 21.3860, "lon": 103.0230, "region": 2, "isIsland": false },
    { "name": "Tuyên Quang", "lat": 21.8236, "lon": 105.2142, "region": 2, "isIsland": false },
    { "name": "Yên Bái", "lat": 21.7168, "lon": 104.8986, "region": 2, "isIsland": false },
    { "name": "Thái Nguyên", "lat": 21.5942, "lon": 105.8482, "region": 2, "isIsland": false },
    { "name": "Bắc Kạn", "lat": 22.1470, "lon": 105.8348, "region": 2, "isIsland": false },
    { "name": "Bắc Giang", "lat": 21.2731, "lon": 106.1946, "region": 2, "isIsland": false },
    { "name": "Lạng Sơn", "lat": 21.8537, "lon": 106.7615, "region": 2, "isIsland": false },
    { "name": "Phú Thọ", "lat": 21.3227, "lon": 105.4020, "region": 2, "isIsland": false },
    { "name": "Hòa Bình", "lat": 20.8133, "lon": 105.3383, "region": 2, "isIsland": false },
    { "name": "Sơn La", "lat": 21.3256, "lon": 103.9188, "region": 2, "isIsland": false },
    { "name": "Thái Bình", "lat": 20.4463, "lon": 106.3366, "region": 2, "isIsland": false },
    { "name": "Nam Định", "lat": 20.4388, "lon": 106.1621, "region": 2, "isIsland": false },
    { "name": "Hà Nam", "lat": 20.5453, "lon": 105.9122, "region": 2, "isIsland": false },
    { "name": "Ninh Bình", "lat": 20.2506, "lon": 105.9745, "region": 2, "isIsland": false },
    { "name": "Thanh Hóa", "lat": 19.8067, "lon": 105.7852, "region": 2, "isIsland": false },
    { "name": "Nghệ An", "lat": 18.6796, "lon": 105.6813, "region": 2, "isIsland": false },
    { "name": "Hà Tĩnh", "lat": 18.3428, "lon": 105.9057, "region": 2, "isIsland": false },
    { "name": "Quảng Bình", "lat": 17.4689, "lon": 106.6223, "region": 2, "isIsland": false },
    { "name": "Quảng Trị", "lat": 16.8163, "lon": 107.1003, "region": 2, "isIsland": false },
    { "name": "Thừa Thiên Huế", "lat": 16.4637, "lon": 107.5909, "region": 2, "isIsland": false },
    { "name": "Quảng Nam", "lat": 15.5736, "lon": 108.4740, "region": 2, "isIsland": false },
    { "name": "Quảng Ngãi", "lat": 15.1214, "lon": 108.8044, "region": 2, "isIsland": false },
    { "name": "Bình Định", "lat": 13.7820, "lon": 109.2197, "region": 2, "isIsland": false },
    { "name": "Phú Yên", "lat": 13.0955, "lon": 109.2929, "region": 2, "isIsland": false },
    { "name": "Khánh Hòa", "lat": 12.2388, "lon": 109.1967, "region": 2, "isIsland": false },
    { "name": "Ninh Thuận", "lat": 11.5643, "lon": 108.9886, "region": 2, "isIsland": false },
    { "name": "Bình Thuận", "lat": 10.9289, "lon": 108.1021, "region": 2, "isIsland": false },
    { "name": "Kon Tum", "lat": 14.3545, "lon": 108.0076, "region": 2, "isIsland": false },
    { "name": "Gia Lai", "lat": 13.9833, "lon": 108.0000, "region": 2, "isIsland": false },
    { "name": "Đắk Lắk", "lat": 12.6667, "lon": 108.0500, "region": 2, "isIsland": false },
    { "name": "Đắk Nông", "lat": 12.0042, "lon": 107.6907, "region": 2, "isIsland": false },
    { "name": "Lâm Đồng", "lat": 11.9404, "lon": 108.4583, "region": 2, "isIsland": false },
    { "name": "Bình Phước", "lat": 11.5350, "lon": 106.8906, "region": 2, "isIsland": false },
    { "name": "Bà Rịa - Vũng Tàu", "lat": 10.3460, "lon": 107.0843, "region": 2, "isIsland": false },
    { "name": "Tiền Giang", "lat": 10.3600, "lon": 106.3600, "region": 2, "isIsland": false },
    { "name": "An Giang", "lat": 10.3864, "lon": 105.4352, "region": 2, "isIsland": false },
    { "name": "Vĩnh Long", "lat": 10.2537, "lon": 105.9722, "region": 2, "isIsland": false },
    { "name": "Cần Thơ", "lat": 10.0452, "lon": 105.7469, "region": 2, "isIsland": false },
    { "name": "Sóc Trăng", "lat": 9.6025, "lon": 105.9739, "region": 2, "isIsland": false },
    { "name": "Bạc Liêu", "lat": 9.2941, "lon": 105.7278, "region": 2, "isIsland": false },
    { "name": "Hậu Giang", "lat": 9.7845, "lon": 105.4701, "region": 2, "isIsland": false },
    { "name": "Trà Vinh", "lat": 9.9347, "lon": 106.3453, "region": 2, "isIsland": false },
    { "name": "Cà Mau", "lat": 9.1768, "lon": 105.1524, "region": 2, "isIsland": false },

    { "name": "Phú Quốc", "lat": 10.2899, "lon": 103.9840, "region": 2, "isIsland": true },
    { "name": "Côn Đảo", "lat": 8.6833, "lon": 106.6000, "region": 2, "isIsland": true },
    { "name": "Cát Bà", "lat": 20.7270, "lon": 107.0480, "region": 2, "isIsland": true },
    { "name": "Lý Sơn", "lat": 15.3820, "lon": 109.1180, "region": 2, "isIsland": true },
    { "name": "Cô Tô", "lat": 20.9850, "lon": 107.7650, "region": 2, "isIsland": true },
    { "name": "Phú Quý", "lat": 10.5250, "lon": 108.9400, "region": 2, "isIsland": true },
    { "name": "Bạch Long Vĩ", "lat": 20.1333, "lon": 107.7333, "region": 2, "isIsland": true }
  ];

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function resolveLocation(lat, lon) {
    if (lat < 7.5 || lat > 23.8 || lon < 101.8 || lon > 115.5) {
      return {
        outOfRange: true,
        name: "Ngoài Việt Nam",
        region: 1,
        distanceKm: null,
        isIsland: false
      };
    }

    let nearestIsland = null;
    let nearestIslandDist = Infinity;
    let nearestMainland = null;
    let nearestMainlandDist = Infinity;

    for (const loc of VIETNAM_LOCATIONS) {
      const dist = haversineKm(lat, lon, loc.lat, loc.lon);
      if (loc.isIsland) {
        if (dist < nearestIslandDist) {
          nearestIslandDist = dist;
          nearestIsland = loc;
        }
      } else if (dist < nearestMainlandDist) {
        nearestMainlandDist = dist;
        nearestMainland = loc;
      }
    }

    if (nearestIsland && nearestIslandDist <= 28) {
      return {
        name: nearestIsland.name,
        region: 2,
        distanceKm: nearestIslandDist,
        isIsland: true,
        outOfRange: false
      };
    }

    return {
      name: nearestMainland.name,
      region: nearestMainland.region,
      distanceKm: nearestMainlandDist,
      isIsland: false,
      outOfRange: false
    };
  }

  window.VietnamRegions = {
    locations: VIETNAM_LOCATIONS,
    haversineKm,
    resolveLocation
  };
})();
