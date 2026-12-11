const keywords = [
	"b",
	"i",
	"c",
	"s",
	"u",
	"sub",
	"sup",
	"[0-9a-f]{6}",
	"[0-9a-f]{3}",
];
const stripFormatRegex = new RegExp(`\\[/?(${keywords.join("|")}).*?\\]`, "gi");
export const stripFormat = (s: string) =>
	s.replace(stripFormatRegex, "").trim() || s;
