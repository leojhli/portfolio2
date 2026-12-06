/**
 * Photographs for Quickview's joiner (see Joiner.tsx). Each name refers to
 * the 640 px and 1280 px WebP pair in public/photos. `ratio` is width over
 * height. `at` places the print in the composition and `small` in the
 * narrow-screen one, both in percent of the collage's width: left, top and
 * width. `grid` is how many snapshots across and down make up the print.
 */
export type JoinerPhoto = {
  name: string
  caption: string
  alt: string
  ratio: number
  grid: [cols: number, rows: number]
  at: [x: number, y: number, w: number]
  small: [x: number, y: number, w: number]
}

export const joinerPhotos: JoinerPhoto[] = [
  {
    name: "city",
    caption: "City at night",
    alt: "A city skyline at night, a footbridge lit in rainbow colours above the rail yards.",
    ratio: 1180 / 1572,
    grid: [3, 4],
    at: [0, 4, 32],
    small: [0, 0, 52],
  },
  {
    name: "hallway",
    caption: "Yellow hallway",
    alt: "Leo standing in a narrow yellow hallway under a lantern, looking out of an arched window.",
    ratio: 1179 / 1453,
    grid: [3, 4],
    at: [49, 0, 30],
    small: [2, 64, 50],
  },
  {
    name: "fairground",
    caption: "Fairground",
    alt: "Leo in a pink hoodie and headphones at a fairground at night, rides glowing behind him.",
    ratio: 720 / 960,
    grid: [3, 4],
    at: [26, 12, 28],
    small: [46, 8, 54],
  },
  {
    name: "school",
    caption: "After school",
    alt: "Leo and a friend in maroon school shirts walking across a parking lot in the evening.",
    ratio: 816 / 612,
    grid: [4, 3],
    at: [64, 22, 36],
    small: [40, 92, 60],
  },
]
