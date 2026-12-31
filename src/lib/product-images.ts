const GALLERY: { match: RegExp; src: string }[] = [
  { match: /basmati|rice|grain|atta|flour/i, src: "/images/product-rice.jpg" },
  { match: /dal|lentil|toor|moong|chana/i, src: "/images/lentils.jpg" },
  { match: /chili|chilli|pepper|turmeric|masala|spice|sugar|suger/i, src: "/images/chili.jpg" },
  { match: /cardamom|cinnamon|clove/i, src: "/images/cardamom.jpg" },
  { match: /paneer|dairy|ghee|yogurt/i, src: "/images/paneer.jpg" },
  { match: /pickle|mango|peanut|snack|murukku/i, src: "/images/pickle.jpg" },
  { match: /chai|tea|drink/i, src: "/images/chai.jpg" },
];

const STORED_PHOTO = /^\/api\/v1\/catalogue\/images\/[^/]+$/;

function shopImageUrl(imageUrl: string, size: "thumb" | "full") {
  const path = size === "thumb" && STORED_PHOTO.test(imageUrl) ? `${imageUrl}/thumb` : imageUrl;
  if (path.startsWith("/api/v1/")) {
    return `/api/backend/${path.slice("/api/".length)}`;
  }
  return path;
}

export function productPhoto(
  name: string,
  imageUrl?: string | null,
  category?: string | null,
  size: "thumb" | "full" = "thumb",
) {
  if (imageUrl) {
    return shopImageUrl(imageUrl, size);
  }
  const haystack = `${name} ${category ?? ""}`;
  return GALLERY.find((item) => item.match.test(haystack))?.src ?? "/images/spices.jpg";
}

export function categoryPhoto(name: string) {
  return productPhoto(name, null, name);
}
