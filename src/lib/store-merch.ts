import type { Category, Product } from "@/lib/api";

const BRANDS = [
  "Aashirvaad",
  "India Gate",
  "Haldiram",
  "Haldirams",
  "Everest",
  "Fortune",
  "Nestle",
  "Nestlé",
  "Amul",
  "Tata",
  "MDH",
  "Catch",
  "Daawat",
  "Kohinoor",
  "Lijjat",
  "MTR",
  "Britannia",
  "Parle",
  "Pillsbury",
  "Saffola",
  "Sundrop",
  "Organic Tattva",
  "24 Mantra",
];

export function isComboCategory(category: Pick<Category, "name" | "slug">) {
  return /combo/i.test(`${category.name} ${category.slug}`);
}

export function brandsInCatalogue(products: Array<Product | string>) {
  const found = new Set<string>();
  for (const product of products) {
    const haystack = (typeof product === "string" ? product : product.name).toLowerCase();
    for (const brand of BRANDS) {
      if (haystack.includes(brand.toLowerCase())) {
        found.add(brand.replace("Nestlé", "Nestle").replace("Haldirams", "Haldiram"));
      }
    }
  }
  return [...found];
}
