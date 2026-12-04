// Placeholder 16x16 hero sprite. Replace with <img src="assets/hero.png"> when real art exists.
const palette = { ".": null, "k": "#000000", "s": "#ffcd75", "r": "#b13e53", "b": "#41a6f6", "w": "#f4f4f4" };
const rows = [
  "................",
  ".....kkkkkk.....",
  "....krrrrrrk....",
  "...krrrrrrrrk...",
  "...kkssssssk....",
  "...ksskssksk....",
  "...kssssssssk...",
  "....kssskssk....",
  ".....kssssk.....",
  "....kbbbbbbk....",
  "...kbbwbbwbbk...",
  "...ksbbbbbbsk...",
  "....kbbbbbbk....",
  "....kbbkkbbk....",
  "....kkk..kkk....",
  "................",
];

const ctx = document.getElementById("sprite").getContext("2d");
rows.forEach((row, y) => [...row].forEach((c, x) => {
  if (!palette[c]) return;
  ctx.fillStyle = palette[c];
  ctx.fillRect(x, y, 1, 1);
}));
