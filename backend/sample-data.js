// The sample catalogue. It is only written into an empty database.
export default {
  "categories": [
    {
      "id": 1,
      "name": "Artisan Crafts",
      "slug": "artisan-crafts",
      "description": "Handcrafted pottery, leather goods, and intricate metalwork forged by master artisans.",
      "image": "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=800&q=80"
    },
    {
      "id": 2,
      "name": "Botanical & Wellness",
      "slug": "botanical-wellness",
      "description": "Pure essential oils, traditional herbal apothecary, and soothing organic soaps.",
      "image": "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80"
    },
    {
      "id": 3,
      "name": "Organic Pantry",
      "slug": "organic-pantry",
      "description": "Heritage spices, wild mountain honey, and small-batch cold-pressed oils.",
      "image": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80"
    },
    {
      "id": 4,
      "name": "Books & Wisdom",
      "slug": "books-wisdom",
      "description": "Handbound journals, classical poetry, calligraphy tools, and philosophy prints.",
      "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80"
    },
    {
      "id": 5,
      "name": "Feasts & Gastronomy",
      "slug": "feasts-gastronomy",
      "description": "Traditional cookware, hammered brass teapots, and communal feast essentials.",
      "image": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80"
    }
  ],
  "shops": [
    {
      "id": 1,
      "name": "Sylhet Agarwood & Dehn Al-Oud Distillers",
      "slug": "sylhet-agarwood-oud",
      "description": "Traditional forest distillation of authentic wild Agarwood attar rooted in ancient Barlekha recipes.",
      "banner": "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=1200&q=80",
      "logo": "https://images.unsplash.com/photo-1535585209827-a15fcdbc4c2d?auto=format&fit=crop&w=200&q=80",
      "location": "Barlekha, Moulvibazar, Sylhet",
      "owner_name": "Al-Hajj Nazrul Islam"
    },
    {
      "id": 2,
      "name": "Dhamrai Brass & Bell-Metal Guild",
      "slug": "dhamrai-brass-guild",
      "description": "Centuries-old lost-wax bell metal casting and hand-hammered heirloom brass dining vessels.",
      "banner": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=1200&q=80",
      "logo": "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=200&q=80",
      "location": "Dhamrai Artisan Quarter, Dhaka",
      "owner_name": "Sukanta Banik"
    },
    {
      "id": 3,
      "name": "Bijoypur Terracotta & Ceramic Studio",
      "slug": "bijoypur-terracotta",
      "description": "Sculptural and tableware red pottery hand-thrown using mineral-rich Lalmai mountain clay.",
      "banner": "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1200&q=80",
      "logo": "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=200&q=80",
      "location": "Bijoypur Hills, Comilla",
      "owner_name": "Narayan Pal"
    },
    {
      "id": 4,
      "name": "Sundarbans Wild Honey & Forest Botanicals",
      "slug": "sundarbans-wild-honey",
      "description": "Unpasteurized monofloral Khalisha and Bain blossom honey gathered deep within mangrove reserves.",
      "banner": null,
      "logo": "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=200&q=80",
      "location": "Sundarbans Biosphere & Mongla",
      "owner_name": "Mizanur Rahman (Mawali)"
    },
    {
      "id": 5,
      "name": "Sonargaon Jamdani & Rajshahi Silk Guild",
      "slug": "sonargaon-jamdani-silk",
      "description": "Preserving 200-count heritage Jamdani geometric weaves and pure mulberry Rajshahi silk.",
      "banner": "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=1200&q=80",
      "logo": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=200&q=80",
      "location": "Sonargaon Weavers Colony & Rajshahi",
      "owner_name": "Begum Shahana Akter"
    }
  ],
  "products": [
    {
      "id": 1,
      "name": "Pure Sylhet Dehn Al-Oud Kalakassi (12ml)",
      "description": "Aged 12 years with wild Barlekha agarwood heartwood. Deep, warm resinous luxury aroma that lingers for days.",
      "image": "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80",
      "category_id": 2,
      "shop_id": 1,
      "tags": "Fragrance, Luxury, Attar, Sylhet",
      "is_featured": 1,
      "batch_code": "SYL-2026-0081",
      "origin": "Barlekha, Moulvibazar, Sylhet",
      "materials": "100% Pure Wild Agarwood Dehn Al-Oud",
      "price_taka": 7800,
      "old_price_taka": 10200,
      "stock": 14
    },
    {
      "id": 2,
      "name": "Hand-Hammered Dhamrai Bell-Metal (Kasha) Teapot",
      "description": "Pure bell-metal (কাঁসা) cast using ancient lost-wax technique. Built to retain heat and enrich every brew.",
      "image": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
      "category_id": 5,
      "shop_id": 2,
      "tags": "Kasha, Brass, Tableware, Dhamrai",
      "is_featured": 1,
      "batch_code": "DHM-2026-0014",
      "origin": "Dhamrai Metal Heritage Guild, Dhaka",
      "materials": "Bell Metal (78% Copper, 22% Tin), Lost-Wax Cast",
      "price_taka": 11400,
      "old_price_taka": 13800,
      "stock": 6
    },
    {
      "id": 3,
      "name": "Bijoypur Terracotta Hand-Thrown Serving Platter",
      "description": "Sculpted from natural Lalmai red mountain clay with food-safe botanical white glaze. Ideal for feasts.",
      "image": "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80",
      "category_id": 1,
      "shop_id": 3,
      "tags": "Ceramics, Terracotta, Comilla",
      "is_featured": 1,
      "batch_code": "BJP-2026-0033",
      "origin": "Bijoypur Red Clay Kilns, Comilla",
      "materials": "High-Fired Lalmai Red Clay, Natural Mineral Slip",
      "price_taka": 3840,
      "old_price_taka": 5040,
      "stock": 18
    },
    {
      "id": 4,
      "name": "Sundarbans Wild Khalisha Flower Raw Honey (500g)",
      "description": "Harvested by certified Mawalis at dawn deep within mangrove reserves. Rich, thick, aromatic and unfiltered.",
      "image": null,
      "category_id": 3,
      "shop_id": 4,
      "tags": "Honey, Sundarbans, Raw, Organic",
      "is_featured": 1,
      "batch_code": "SBN-2026-0062",
      "origin": "Sundarbans Mangrove Reserve, Khulna",
      "materials": "100% Raw Unpasteurized Wild Khalisha Nectar",
      "price_taka": 2640,
      "old_price_taka": 3360,
      "stock": 40
    },
    {
      "id": 5,
      "name": "Hand-Spun Tangail Fine Khadi & Indigo Scarf",
      "description": "Woven on wooden pit-looms using hand-spun desi cotton and fermented true botanical indigo vat dyes.",
      "image": "https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80",
      "category_id": 4,
      "shop_id": 5,
      "tags": "Handloom, Indigo, Tangail, Textile",
      "is_featured": 1,
      "batch_code": "TGL-2026-0009",
      "origin": "Tangail Handloom Weavers Colony",
      "materials": "100% Hand-Spun Desi Cotton, Natural Fermented Indigo",
      "price_taka": 4560,
      "old_price_taka": 5760,
      "stock": 12
    },
    {
      "id": 6,
      "name": "Pure Mustard Seed & Kalonji Cold-Pressed Ghani Oil (250ml)",
      "description": "Stone-crushed at ambient room temperature in traditional wooden Ghani presses. Intensely aromatic.",
      "image": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
      "category_id": 3,
      "shop_id": 4,
      "tags": "Ghani, Mustard, Pantry, Organic",
      "is_featured": 0,
      "batch_code": "NTR-2026-0019",
      "origin": "Natore Wooden Ghani Guild",
      "materials": "100% Cold-Pressed Black Mustard & Black Cumin Seeds",
      "price_taka": 1680,
      "old_price_taka": 2160,
      "stock": 35
    },
    {
      "id": 7,
      "name": "Natural Turmeric & Sandalwood Herbal Bath Bar",
      "description": "Cold-cured with organic hill tracts turmeric, wild sandalwood oil, and virgin coconut butter.",
      "image": null,
      "category_id": 2,
      "shop_id": 1,
      "tags": "Soap, Herbal, Turmeric, Wellness",
      "is_featured": 0,
      "batch_code": "CHT-2026-0028",
      "origin": "Chittagong Hill Tracts Botanical Atelier",
      "materials": "Hill Tracts Wild Turmeric, Red Sandalwood, Coconut Oil",
      "price_taka": 1200,
      "old_price_taka": 1680,
      "stock": 60
    },
    {
      "id": 8,
      "name": "Traditional Carved Jashore Date-Palm Wood Spice Mortar",
      "description": "Sculpted from aged reclaimed date-palm and tamarind heartwood with rich deep contrast grain.",
      "image": "https://images.unsplash.com/photo-1565193566173-7a0ee3dbe261?auto=format&fit=crop&w=800&q=80",
      "category_id": 1,
      "shop_id": 3,
      "tags": "Woodcraft, Kitchen, Handcarved, Jashore",
      "is_featured": 0,
      "batch_code": "JSR-2026-0045",
      "origin": "Jashore Woodcarvers Guild",
      "materials": "Salvaged Tamarind & Date-Palm Heartwood",
      "price_taka": 3360,
      "old_price_taka": 4320,
      "stock": 9
    },
    {
      "id": 9,
      "name": "Handmade Golden Jute & Leather Archival Journal",
      "description": "240 deckle-edge cotton rag pages bound in golden unbleached jute cloth and vegetable-tanned leather.",
      "image": "https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?auto=format&fit=crop&w=800&q=80",
      "category_id": 4,
      "shop_id": 5,
      "tags": "Jute, Journal, Leather, Stationery",
      "is_featured": 0,
      "batch_code": "DHK-2026-0077",
      "origin": "Dhaka Guild Paper Bindery",
      "materials": "Natural Golden Jute Fiber, Cotton Rag Archival Paper",
      "price_taka": 3000,
      "old_price_taka": 3840,
      "stock": 22
    },
    {
      "id": 10,
      "name": "Clay Hearth Terracotta Tea Tumblers (Matir Bhar - Set of 4)",
      "description": "Double-walled hand-thrown clay tumblers that impart authentic earthen aroma to every cup of Cha.",
      "image": "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80",
      "category_id": 5,
      "shop_id": 3,
      "tags": "Tea, Cha, Terracotta, Matir Bhar",
      "is_featured": 0,
      "batch_code": "RYB-2026-0088",
      "origin": "Rayerbazar Potter’s Quarter, Dhaka",
      "materials": "Unglazed Natural River Silt Terracotta Clay",
      "price_taka": 2160,
      "old_price_taka": 2880,
      "stock": 30
    }
  ],
  "courses": [
    {
      "id": 1,
      "title": "The Heritage of Sylhet Agarwood & Dehn Al-Oud Perfumery",
      "instructor": "Al-Hajj Nazrul Islam (Master Distiller)",
      "duration": "6 Weeks (Online + Live Scent Labs)",
      "level": "All Levels",
      "image": "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80",
      "category": "Botanical Wisdom",
      "description": "Learn ancient hydro-distillation, agarwood tree aging, top-heart-base resin blending, and formulate bespoke attars.",
      "price_taka": 9000,
      "seats": 30,
      "syllabus": "Trees, resin and wild harvesting\nSoaking and hydro-distillation\nAgeing and storing oil\nBlending top, heart and base\nYour own attar"
    },
    {
      "id": 2,
      "title": "Artisan Business Mastery: Taking Bangladesh Craft Global",
      "instructor": "Shahana Akter & Tarek Banik",
      "duration": "8 Weeks",
      "level": "Intermediate",
      "image": "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
      "category": "Entrepreneurship",
      "description": "Export logistics, international brand storytelling, packaging with wax seals, and scaling without losing handmade authenticity.",
      "price_taka": 11400,
      "seats": 40,
      "syllabus": "Pricing handmade work\nPhotos and stories that sell\nPacking for long routes\nPapers for export\nFinding shops abroad\nYour plan for a year"
    },
    {
      "id": 3,
      "title": "Dhamrai Lost-Wax Metal Casting & Bell-Metal Metallurgy",
      "instructor": "Sukanta Banik (Master Sculptor)",
      "duration": "4 Weeks",
      "level": "Beginner to Intermediate",
      "image": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
      "category": "Traditional Craft",
      "description": "Master beeswax sculpting, clay mold casing, molten bell-metal pouring, and traditional hand-chasing techniques.",
      "price_taka": 7200,
      "seats": 16,
      "syllabus": "Wax models\nClay moulds and drying\nPouring bell metal\nFiling, chasing and polish"
    },
    {
      "id": 4,
      "title": "Bengali Culinary Heritage: Ancient Spices & Coastal Feasts",
      "instructor": "Chef Harun & Guest Gastronomes",
      "duration": "5 Weeks",
      "level": "All Levels",
      "image": "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
      "category": "Gastronomy",
      "description": "Unlock authentic Shorshe, Panch Phoron, wild sundarbans honey pairings, slow earthenware cooking, and host seasonal Nabanna banquets.",
      "price_taka": 6000,
      "seats": 24,
      "syllabus": "Panch phoron and tempering\nShorshe and river fish\nCooking in clay\nHoney and pitha\nA Nabanna menu"
    }
  ],
  "events": [
    {
      "id": 1,
      "title": "Nabanna Autumn Harvest Feast & Acoustic Courtyard Oud",
      "description": "A 5-course heritage dinner curated by culinary archivists, paired with live acoustic sitar and oud in an open courtyard.",
      "location": "Nashwa Andalusian Courtyard, Gulshan, Dhaka",
      "image": "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
      "category": "Feast & Music",
      "capacity": 60,
      "starts_at": "2027-11-14T13:00:00.000Z",
      "price_taka": 4200
    },
    {
      "id": 2,
      "title": "Dhamrai Bell-Metal & Sonargaon Jamdani Grand Souk",
      "description": "Meet 40+ master guild artisans, witness live lost-wax casting and handloom spinning, and enjoy clay-cup Cha.",
      "location": "Historic Heritage Pavilion, Dhaka",
      "image": "https://images.unsplash.com/photo-1512290900672-1f416e9196d4?auto=format&fit=crop&w=800&q=80",
      "category": "Community Souk",
      "capacity": 250,
      "starts_at": "2027-02-05T11:00:00.000Z",
      "price_taka": 0
    },
    {
      "id": 3,
      "title": "Sylhet Agarwood Scent Blending Masterclass",
      "description": "An intimate hands-on workshop where attendees distill floral notes, blend Barlekha aged oud, and bottle 15ml bespoke attar.",
      "location": "The Botanical Glasshouse, Dhaka",
      "image": "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?auto=format&fit=crop&w=800&q=80",
      "category": "Workshop",
      "capacity": 25,
      "starts_at": "2027-02-21T08:00:00.000Z",
      "price_taka": 6000
    },
    {
      "id": 4,
      "title": "Clay Hearth Baking & Sundarbans Raw Honey Tasting",
      "description": "Learn slow clay tandoor baking using heritage heirloom flours and taste raw Khalisha blossom honey straight from the honeycomb.",
      "location": "Heritage Farmhouse Kitchen, Savar, Dhaka",
      "image": "https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80",
      "category": "Culinary Craft",
      "capacity": 30,
      "starts_at": "2027-01-09T04:00:00.000Z",
      "price_taka": 3600
    }
  ]
}
