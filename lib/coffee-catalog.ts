type CoffeeProduct = { url: string; imageUrl?: string; preferImage?: boolean; seller?: string; displayName?: string };

// Exact edition matches only. Product photos are sourced from the same product page.
// No pricing or availability is inferred from these references.
const entries = [
  {
    "roaster": "Araku",
    "name": "Selection",
    "url": "https://www.arakucoffee.in/products/selection",
    "imageUrl": "https://www.arakucoffee.in/cdn/shop/files/Selection_new.png?v=1780927264&width=560"
  },
  {
    "roaster": "Blue Tokai",
    "name": "Attikan Estate",
    "url": "https://bluetokaicoffee.com/products/attikan-estate",
    "imageUrl": "https://bluetokaicoffee.com/cdn/shop/files/Attikan-estate-Front.jpg?v=1734956514&width=560"
  },
  {
    "roaster": "Blue Tokai",
    "name": "Kolli Berri Estate",
    "url": "https://bluetokaicoffee.com/products/kolli-berri-estate"
  },
  {
    "roaster": "Blue Tokai",
    "name": "Diwali Blend",
    "url": "https://bluetokaicoffee.com/products/diwali-blend"
  },
  {
    "roaster": "Devan's",
    "name": "Arabica Peaberry",
    "url": "https://www.devans.in/products/peaberry-coffee",
    "imageUrl": "https://www.devans.in/cdn/shop/files/IMG20240410115129_1_600x.jpg?v=1736165164&width=560"
  },
  {
    "roaster": "Devan's",
    "name": "Mysore Nuggets Extra Bold",
    "displayName": "Arabica Plantation AAA — Mysore Nuggets Extra Bold",
    "url": "https://www.devans.in/products/arabica-plantation-coffee",
    "imageUrl": "https://www.devans.in/cdn/shop/files/IMG20240410120157_1_600x.jpg?v=1736165243&width=560"
  },
  {
    "roaster": "Devan's",
    "name": "Lodhi Blend",
    "url": "https://www.devans.in/products/lodhi-blend-coffee"
  },
  {
    "roaster": "Devan's",
    "name": "Special Blend",
    "url": "https://www.devans.in/products/special-blend-coffee"
  },
  {
    "roaster": "Hunkal Estate",
    "name": "Aranya Gold",
    "url": "https://www.hunkalestatecoffee.com/products/aranya-gold-coffee-beans",
    "imageUrl": "https://www.hunkalestatecoffee.com/cdn/shop/files/Aranya_Gold_Roasted_Beans_500gms_front_7de3a028-1ed7-4157-bf4e-1fb4690651ae_1200x1200.png?v=1755073924&width=560"
  },
  {
    "roaster": "Hunkal Estate",
    "name": "Tiger Reserve",
    "url": "https://www.hunkalestatecoffee.com/products/tiger-reserve-coffee-beans",
    "imageUrl": "https://www.hunkalestatecoffee.com/cdn/shop/files/Tiger_Reserve_Roasted_Beans_500gms_front_1200x1200.png?v=1754977277&width=560"
  },
  {
    "roaster": "Tulum Coffee",
    "name": "Baarbara Honey",
    "url": "https://www.tulum.coffee/products/baarbara",
    "imageUrl": "https://www.tulum.coffee/cdn/shop/files/Tan.webp?v=1749978742&width=560"
  },
  {
    "roaster": "Tulum Coffee",
    "name": "Thogarihunkal Chocolatey",
    "url": "https://www.tulum.coffee/products/thogarihunkal-medium-roasted-coffee"
  },
  {
    "roaster": "Fraction 9",
    "name": "Breakfast Roast",
    "url": "https://www.fraction9coffee.com/products/breakfast-roast-coffee-powder",
    "imageUrl": "https://cdn.shopify.com/s/files/1/0310/5678/9644/files/breakfast.png?v=1716226671&width=560",
    "preferImage": true
  },
  {
    "roaster": "Mercara Gold Estate",
    "name": "Plantation Liberica",
    "url": "https://mercaragoldestate.com/product/mercara-gold-estate-plantation-liberica/"
  },
  {
    "roaster": "Roastery Coffee House",
    "name": "Baarbara Estate HSD",
    "url": "https://roasterycoffee.co.in/product/baarbara-estate/"
  },
  {
    "roaster": "Origin Vietnam",
    "name": "Magic Blend",
    "url": "https://namanmarket.com/products/origin-magic-blend-whole-beans-240g38",
    "seller": "Nam An Market"
  },
  {
    "roaster": "Provisions Marou × Building Coffee",
    "name": "Vietnam Origin Blend",
    "url": "https://maisonmarou.com/products/vietnam-origin-blend-coffee-building-coffee"
  },
  {
    "roaster": "Trung Nguyên",
    "name": "Creative 8",
    "url": "https://www.cremashop.eu/en/products/trung-nguyen/creative-8",
    "seller": "Crema"
  }
] satisfies Array<CoffeeProduct & { roaster: string; name: string }>;

export function coffeeIdentity(bean: { roaster: string; name: string }) {
  return JSON.stringify([bean.roaster, bean.name].map(value => value.normalize("NFKC").trim().replace(/[‘’]/g, "'").replace(/\s+/g, " ").toLowerCase()));
}

const catalog = new Map<string, CoffeeProduct>(entries.map(({ roaster, name, ...product }) => [coffeeIdentity({ roaster, name }), product]));

export function coffeeProduct(bean: { roaster: string; name: string }): CoffeeProduct | undefined {
  return catalog.get(coffeeIdentity(bean));
}

export function coffeeDisplayName(bean: { roaster: string; name: string }): string {
  return coffeeProduct(bean)?.displayName ?? bean.name;
}
